import React, { useState } from 'react';
import { generateRewardVideo } from '../services/geminiService';

export const RewardsTab: React.FC = () => {
  const [generating, setGenerating] = useState(false);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [topic, setTopic] = useState("fuochi d'artificio");

  const handleGenerate = async () => {
    // Veo Key Selection Logic
    if (window.aistudio && window.aistudio.hasSelectedApiKey) {
        const hasKey = await window.aistudio.hasSelectedApiKey();
        if (!hasKey) {
            await window.aistudio.openSelectKey();
            // Assuming success after dialog close as per instruction
        }
    }
    
    setGenerating(true);
    setVideoUrl(null);
    try {
      const uri = await generateRewardVideo(topic);
      if (uri) {
        // Append API key to fetch securely as per instructions
        const fetchUrl = `${uri}&key=${process.env.API_KEY}`;
        // Fetch to get blob or src directly? 
        // The instructions say: fetch(`${downloadLink}&key=${process.env.API_KEY}`);
        // Usually we set this as video src, but let's fetch blob for safety if needed, 
        // or just use the signed URL if the response allows. 
        // For Veo in browser, usually we need to fetch the blob.
        
        const res = await fetch(fetchUrl);
        const blob = await res.blob();
        setVideoUrl(URL.createObjectURL(blob));
      }
    } catch (e) {
      console.error(e);
      alert("Errore video (assicurati di aver selezionato una chiave API a pagamento per Veo)");
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="max-w-3xl mx-auto text-center space-y-8">
      <h2 className="text-3xl font-bold text-purple-600">Premio Video 🎬</h2>
      <p className="text-gray-600">Crea un video magico per festeggiare!</p>

      <div className="flex justify-center gap-4">
        {['Un gatto che balla', 'Fuochi d\'artificio', 'Un razzo spaziale'].map(t => (
            <button
                key={t}
                onClick={() => setTopic(t)}
                className={`px-4 py-2 rounded-full border ${topic === t ? 'bg-purple-500 text-white' : 'bg-white text-purple-500 border-purple-300'}`}
            >
                {t}
            </button>
        ))}
      </div>

      <div className="bg-white p-6 rounded-2xl shadow-lg min-h-[300px] flex items-center justify-center">
        {generating ? (
            <div className="space-y-4">
                <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-purple-500 mx-auto"></div>
                <p>Sto girando il film... (può richiedere un minuto)</p>
            </div>
        ) : videoUrl ? (
            <video src={videoUrl} controls autoPlay loop className="w-full rounded-xl shadow-md max-h-[400px]" />
        ) : (
            <button 
                onClick={handleGenerate}
                className="bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 text-white text-2xl font-bold py-4 px-10 rounded-full shadow-xl transform transition hover:scale-105"
            >
                🎥 Crea Video!
            </button>
        )}
      </div>
      
      <div className="text-sm text-gray-400 mt-4">
        Nota: La generazione video richiede una chiave API Google Cloud con fatturazione abilitata. 
        <br/>
        <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" rel="noreferrer" className="underline hover:text-purple-500">
            Info Billing
        </a>
      </div>
    </div>
  );
};
