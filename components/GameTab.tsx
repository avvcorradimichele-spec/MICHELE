import React, { useState, useEffect, useRef } from 'react';
import { generateWordChallenge, generateWordImage, speakText, getFunFact } from '../services/geminiService';
import { WordChallenge } from '../types';

// Manual PCM decoding for Gemini TTS (24kHz, 1 channel, 16-bit PCM)
const pcmToAudioBuffer = (data: Uint8Array, ctx: AudioContext): AudioBuffer => {
  const pcm16 = new Int16Array(data.buffer);
  const frameCount = pcm16.length;
  // Gemini TTS usually uses 24000 sample rate
  const buffer = ctx.createBuffer(1, frameCount, 24000); 
  const channelData = buffer.getChannelData(0);
  
  for (let i = 0; i < frameCount; i++) {
    // Convert int16 to float [-1.0, 1.0]
    channelData[i] = pcm16[i] / 32768.0;
  }
  return buffer;
};

// Simple synthesizer for game sounds
const playGameSound = (ctx: AudioContext, type: 'correct' | 'win') => {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain);
  gain.connect(ctx.destination);

  const now = ctx.currentTime;

  if (type === 'correct') {
    // Pleasant "Ding"
    osc.type = 'sine';
    osc.frequency.setValueAtTime(523.25, now); // C5
    osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.1); // C6
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
    osc.start(now);
    osc.stop(now + 0.4);
  } else if (type === 'win') {
    // Victory fanfare
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(523.25, now); // C
    osc.frequency.setValueAtTime(659.25, now + 0.15); // E
    osc.frequency.setValueAtTime(783.99, now + 0.3); // G
    osc.frequency.setValueAtTime(1046.50, now + 0.45); // High C
    
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.6);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 1.5);
    
    osc.start(now);
    osc.stop(now + 1.5);
  }
};

export const GameTab: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [challenge, setChallenge] = useState<WordChallenge | null>(null);
  const [placedLetters, setPlacedLetters] = useState<(string | null)[]>([]);
  const [availableLetters, setAvailableLetters] = useState<{ id: string, char: string }[]>([]);
  const [feedback, setFeedback] = useState<(boolean | null)[]>([]); 
  const [success, setSuccess] = useState(false);
  const [funFact, setFunFact] = useState<{fact: string, source?: string} | null>(null);
  const [audioPlaying, setAudioPlaying] = useState(false);
  
  // New state to track if the user asked for the solution
  const [revealed, setRevealed] = useState(false);

  const [score, setScore] = useState(0);
  const [stars, setStars] = useState(0);

  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    startNewGame();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const initAudio = () => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    // Always attempt to resume, as browsers may suspend it
    if (audioCtxRef.current.state === 'suspended') {
      audioCtxRef.current.resume().catch(e => console.error("Audio resume failed", e));
    }
    return audioCtxRef.current;
  };

  const playAudio = async (text: string) => {
    if (!text || audioPlaying) return;
    
    const ctx = initAudio();
    setAudioPlaying(true);

    try {
        // Fetch audio bytes (Uint8Array PCM)
        const pcmData = await speakText(text);
        
        if (pcmData && ctx) {
            // Manual decoding since API returns raw PCM without headers
            const audioBuffer = pcmToAudioBuffer(pcmData, ctx);
            
            const source = ctx.createBufferSource();
            source.buffer = audioBuffer;
            source.connect(ctx.destination);
            
            source.onended = () => setAudioPlaying(false);
            source.start();
        } else {
            setAudioPlaying(false);
        }
    } catch (e) {
        console.error("Errore riproduzione audio", e);
        setAudioPlaying(false);
    }
  };

  const startNewGame = async () => {
    setLoading(true);
    setImageLoading(false);
    setSuccess(false);
    setRevealed(false);
    setFunFact(null);
    setChallenge(null);

    try {
      // 1. Load Text Content (Fast)
      const data = await generateWordChallenge();
      
      // Update State immediately so user can play
      setChallenge(data);
      setPlacedLetters(new Array(data.word.length).fill(null));
      setFeedback(new Array(data.word.length).fill(null));
      setAvailableLetters(data.scrambled.map((char, i) => ({ id: `${char}-${i}`, char })));
      
      setLoading(false); 
      
      // Play DESCRIPTION immediately (NOT the word)
      playAudio(data.description || data.definition);

      // 2. Load Image in Background (Slow)
      setImageLoading(true);
      generateWordImage(data.word, "1K").then((imgUrl) => {
        if (imgUrl) {
           setChallenge(prev => prev ? { ...prev, imageUrl: imgUrl } : null);
        }
        setImageLoading(false);
      }).catch(err => {
          console.error("Background image load error", err);
          setImageLoading(false);
      });

    } catch (error) {
      console.error(error);
      alert("Qualcosa è andato storto. Riprova!");
      setLoading(false);
    }
  };

  const handleReveal = () => {
    if (!challenge) return;
    setRevealed(true);
    playAudio(challenge.word);
  };

  const handleLetterClick = (letterObj: { id: string, char: string }) => {
    const firstEmptyIndex = placedLetters.indexOf(null);
    if (firstEmptyIndex === -1) return;

    const newPlaced = [...placedLetters];
    newPlaced[firstEmptyIndex] = letterObj.char;
    setPlacedLetters(newPlaced);

    setAvailableLetters(prev => prev.filter(l => l.id !== letterObj.id));

    validateSlot(firstEmptyIndex, letterObj.char, challenge?.word || "");
  };

  const handleSlotClick = (index: number) => {
    const char = placedLetters[index];
    if (!char) return;

    setAvailableLetters(prev => [...prev, { id: `${char}-${Date.now()}`, char }]);

    const newPlaced = [...placedLetters];
    newPlaced[index] = null;
    setPlacedLetters(newPlaced);
    
    const newFeedback = [...feedback];
    newFeedback[index] = null;
    setFeedback(newFeedback);
  };

  const validateSlot = (index: number, char: string, targetWord: string) => {
    const newFeedback = [...feedback];
    const isCorrect = targetWord[index] === char;
    newFeedback[index] = isCorrect;
    setFeedback(newFeedback);

    const ctx = initAudio();

    if (isCorrect) {
      playGameSound(ctx, 'correct');
    }

    const currentWord = [...placedLetters];
    currentWord[index] = char; 
    
    if (currentWord.join('') === targetWord) {
        handleWin(ctx);
    }
  };

  const handleWin = (ctx: AudioContext) => {
    setSuccess(true);
    // Give less points if they used the solution button
    setScore(prev => prev + (revealed ? 5 : 10));
    setStars(prev => prev + 1);
    
    playGameSound(ctx, 'win');
    setTimeout(() => {
        playAudio("Bravissimo! Hai indovinato. Ottimo lavoro!");
    }, 500);
  };

  const loadFunFact = async () => {
    if (!challenge) return;
    // Don't use global loading, just local if needed, but here simple async is fine
    const fact = await getFunFact(challenge.word);
    setFunFact(fact);
  }

  if (loading && !challenge) {
    return (
      <div className="flex flex-col items-center justify-center h-full space-y-4 min-h-[50vh]">
        <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-500"></div>
        <p className="text-xl text-blue-600 font-bold">Il Professor Gufo sta preparando l'indovinello...</p>
      </div>
    );
  }

  if (!challenge) return null;

  return (
    <div className="flex flex-col items-center w-full max-w-4xl mx-auto p-4 space-y-6">
      
      {/* Score HUD */}
      <div className="w-full flex justify-between items-center bg-white p-3 rounded-full shadow-md border-2 border-blue-100 px-6">
        <div className="flex items-center gap-2">
            <span className="text-3xl">⭐</span>
            <span className="text-2xl font-black text-yellow-500">{stars}</span>
        </div>
        <div className="flex items-center gap-2">
            <span className="text-xl text-blue-400 font-bold uppercase tracking-widest">Punti</span>
            <span className="text-2xl font-black text-blue-600">{score}</span>
        </div>
      </div>

      {/* Header / Definition */}
      <div className="text-center bg-white p-6 rounded-2xl shadow-lg w-full relative overflow-hidden">
        {success && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center z-10">
                <div className="text-6xl animate-ping opacity-20">⭐</div>
            </div>
        )}
        
        {/* The Box for the Image */}
        <div className="w-64 h-64 mx-auto mb-4 bg-gray-50 rounded-2xl shadow-inner flex items-center justify-center overflow-hidden border-4 border-white">
            {challenge.imageUrl ? (
                <img 
                    src={challenge.imageUrl} 
                    alt={challenge.word} 
                    className="w-full h-full object-contain animate-fade-in" 
                />
            ) : (
                <div className="flex flex-col items-center text-gray-300 animate-pulse transition-opacity">
                    <span className="text-4xl mb-2">🎨</span>
                    <span>{imageLoading ? "Sto colorando..." : "In arrivo..."}</span>
                </div>
            )}
        </div>

        {/* Show definition or Revealed Word */}
        <div className="mb-4 min-h-[3rem]">
            {revealed ? (
                 <h2 className="text-4xl font-black text-blue-600 tracking-widest animate-bounce">{challenge.word}</h2>
            ) : (
                 <h2 className="text-2xl font-bold text-gray-700">{challenge.definition}</h2>
            )}
        </div>
        
        <div className="flex justify-center gap-4">
            <button 
                onClick={() => playAudio(challenge.description || challenge.definition)} 
                disabled={audioPlaying}
                className="bg-green-400 hover:bg-green-500 text-white font-bold rounded-full py-2 px-6 shadow-md transition flex items-center gap-2 active:transform active:scale-95 disabled:opacity-50"
            >
                🔊 Riascolta Indovinello
            </button>
            
            {!success && (
                <button 
                    onClick={handleReveal} 
                    disabled={audioPlaying || revealed}
                    className="bg-yellow-400 hover:bg-yellow-500 text-white font-bold rounded-full py-2 px-6 shadow-md transition flex items-center gap-2 active:transform active:scale-95 disabled:opacity-50"
                >
                    💡 Soluzione
                </button>
            )}
        </div>
      </div>

      {/* Drop Zones */}
      <div className="flex flex-wrap justify-center gap-2 md:gap-4 my-8">
        {placedLetters.map((char, idx) => {
            let borderColor = "border-gray-300";
            let bgColor = "bg-white";
            
            if (feedback[idx] === true) {
                borderColor = "border-green-500";
                bgColor = "bg-green-50";
            } else if (feedback[idx] === false) {
                borderColor = "border-red-500";
                bgColor = "bg-red-50";
            }

            return (
                <div 
                    key={idx}
                    onClick={() => handleSlotClick(idx)}
                    className={`w-14 h-14 md:w-20 md:h-20 border-4 ${borderColor} ${bgColor} rounded-xl flex items-center justify-center text-3xl md:text-5xl font-bold text-blue-600 cursor-pointer shadow-sm transition-all transform ${feedback[idx] === true ? 'scale-105' : ''}`}
                >
                    {char}
                </div>
            )
        })}
      </div>

      {/* Available Letters */}
      {!success && (
        <div className="flex flex-wrap justify-center gap-3 bg-blue-100 p-6 rounded-2xl w-full border-2 border-blue-200">
            {availableLetters.map((l) => (
            <button
                key={l.id}
                onClick={() => handleLetterClick(l)}
                className="w-12 h-12 md:w-16 md:h-16 bg-white hover:bg-blue-50 border-b-4 border-blue-300 rounded-lg text-2xl md:text-4xl font-bold text-blue-500 shadow-md active:border-b-0 active:translate-y-1 transition-all"
            >
                {l.char}
            </button>
            ))}
        </div>
      )}

      {/* Success State */}
      {success && (
        <div className="text-center space-y-4 animate-bounce">
            <h3 className="text-4xl font-bold text-green-500">Hai Vinto! 🎉</h3>
            <p className="text-xl text-yellow-500 font-bold">+{revealed ? 5 : 10} Punti! +1 ⭐</p>
            <div className="flex justify-center gap-4">
                <button 
                    onClick={startNewGame}
                    className="bg-green-500 hover:bg-green-600 text-white font-bold py-3 px-8 rounded-full shadow-lg text-xl"
                >
                    Prossima Parola ➡️
                </button>
                <button 
                    onClick={loadFunFact}
                    className="bg-purple-500 hover:bg-purple-600 text-white font-bold py-3 px-8 rounded-full shadow-lg text-xl"
                >
                    🔍 Curiosità
                </button>
            </div>
        </div>
      )}

      {/* Fun Fact Section */}
      {funFact && (
          <div className="bg-purple-100 p-4 rounded-xl border border-purple-300 w-full text-center">
              <p className="text-lg text-purple-900 font-medium">"{funFact.fact}"</p>
              {funFact.source && <p className="text-xs text-purple-600 mt-2">Fonte: {funFact.source}</p>}
          </div>
      )}

    </div>
  );
};