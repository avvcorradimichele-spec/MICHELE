import { GoogleGenAI, Type, Modality } from "@google/genai";
import { WordChallenge } from "../types";

// Helper to get AI instance
const getAI = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

// 1. Generate Word Challenge (Switched to Flash for higher quota limits)
export const generateWordChallenge = async (): Promise<WordChallenge> => {
  const ai = getAI();
  // Modified prompt to ensure concrete nouns and ask for a descriptive sentence
  const prompt = `
    Genera una parola in italiano adatta a un bambino di prima elementare (6-7 anni).
    La parola DEVE essere un NOME CONCRETO di un OGGETTO o un ANIMALE che si può disegnare (es. GATTO, PALLA, SOLE, MELA, FIORE, LUPO, PERA, CASA, CANE).
    Evita parole astratte, verbi o aggettivi.
    La parola DEVE avere AL MASSIMO 6 lettere.
    
    Output richiesto:
    1. La parola.
    2. Una definizione brevissima (es. "Fellino domestico").
    3. Una DESCRIZIONE DISCORSIVA semplice e parlata per un bambino (es. "È un animale morbido che fa le fusa e ama bere il latte.").
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash", // Switched from Pro to Flash to fix Quota Error
    contents: prompt,
    config: {
      // thinkingConfig removed to save tokens and speed up response
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING, description: "La parola in maiuscolo (max 6 lettere, nome concreto)" },
          definition: { type: Type.STRING, description: "Definizione brevissima" },
          description: { type: Type.STRING, description: "Frase descrittiva semplice e discorsiva che spiega l'oggetto al bambino." },
        },
        required: ["word", "definition", "description"],
      },
    },
  });

  const jsonText = response.text || "{}";
  const data = JSON.parse(jsonText);
  const word = data.word.toUpperCase().trim();
  
  // Scramble letters
  const letters = word.split('');
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letters[i], letters[j]] = [letters[j], letters[i]];
  }

  return {
    word: word,
    definition: data.definition,
    description: data.description,
    scrambled: letters,
    syllables: [] 
  };
};

// 2. Generate Image (Already Flash, kept as is)
export const generateWordImage = async (word: string, size: "1K" | "2K" | "4K" = "1K"): Promise<string | undefined> => {
  const ai = getAI();
  try {
    // Using gemini-2.5-flash-image for standard generation
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-image",
      contents: {
        parts: [{ text: `Un disegno semplice e colorato per bambini di: ${word}. Stile cartoon vettoriale, soggetto singolo su sfondo bianco. Molto chiaro e riconoscibile.` }],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
        }
      }
    });

    for (const part of response.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        return `data:image/png;base64,${part.inlineData.data}`;
      }
    }
  } catch (e) {
    console.error("Image gen failed", e);
    return undefined;
  }
  return undefined;
};

// 3. Text to Speech (Already Flash, kept as is)
export const speakText = async (text: string): Promise<Uint8Array | null> => {
  const ai = getAI();
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: text }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Puck' }, 
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      const binaryString = atob(base64Audio);
      const len = binaryString.length;
      const bytes = new Uint8Array(len);
      for (let i = 0; i < len; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      return bytes;
    }
  } catch (e) {
    console.error("TTS Failed", e);
  }
  return null;
};

// 4. Search Grounding (Already Flash, kept as is)
export const getFunFact = async (word: string): Promise<{fact: string, source?: string}> => {
  const ai = getAI();
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash",
    contents: `Dimmi una curiosità divertente e breve (massimo 1 frase) su: ${word}. Adatta a bambini.`,
    config: {
      tools: [{ googleSearch: {} }],
    },
  });

  const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
  let source = "";
  if (chunks && chunks.length > 0) {
    // Extract first valid web source
    const webChunk = chunks.find((c: any) => c.web?.uri);
    if (webChunk) source = webChunk.web.title || webChunk.web.uri;
  }

  return {
    fact: response.text || "Nessuna curiosità trovata.",
    source
  };
};

// 5. Chat Bot (Switched to Flash)
export const sendChatMessage = async (history: {role: string, parts: {text: string}[]}[], message: string): Promise<string> => {
  const ai = getAI();
  const chat = ai.chats.create({
    model: "gemini-2.5-flash", // Switched from Pro to Flash
    history: history,
    config: {
      systemInstruction: "Sei il Professor Gufo, un saggio e simpatico assistente per bambini di prima elementare. Rispondi in modo semplice, incoraggiante e breve.",
    }
  });

  const result = await chat.sendMessage({ message });
  return result.text || "...";
};

// 6. Analyze Image (Switched to Flash)
export const analyzeUploadedImage = async (file: File): Promise<string> => {
  const ai = getAI();
  
  // Convert File to Base64
  const base64Data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => {
      const result = reader.result as string;
      resolve(result.split(',')[1]); 
    };
    reader.onerror = error => reject(error);
  });

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash", // Switched from Pro to Flash (Multimodal)
    contents: {
      parts: [
        { inlineData: { mimeType: file.type, data: base64Data } },
        { text: "Identifica l'oggetto principale in questa immagine. Rispondi SOLO con il nome dell'oggetto in italiano (una sola parola)." }
      ]
    }
  });

  return response.text?.trim() || "";
};


// 7. Video Generation (Veo)
export const generateRewardVideo = async (word: string): Promise<any> => {
  const ai = getAI();
  
  let operation = await ai.models.generateVideos({
    model: 'veo-3.1-fast-generate-preview',
    prompt: `Un video 3D carino e festoso di: ${word}. Stile cartone animato, colori vivaci.`,
    config: {
      numberOfVideos: 1,
      resolution: '720p',
      aspectRatio: '16:9'
    }
  });

  while (!operation.done) {
    await new Promise(resolve => setTimeout(resolve, 5000));
    operation = await ai.operations.getVideosOperation({operation: operation});
  }

  const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
  return downloadLink;
};