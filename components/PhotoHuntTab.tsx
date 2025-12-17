import React, { useState } from 'react';
import { analyzeUploadedImage } from '../services/geminiService';

export const PhotoHuntTab: React.FC = () => {
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImagePreview(URL.createObjectURL(file));
      setAnalyzing(true);
      setResult(null);

      try {
        const text = await analyzeUploadedImage(file);
        setResult(text);
      } catch (err) {
        console.error(err);
        setResult("Non sono riuscito a capire cosa sia.");
      } finally {
        setAnalyzing(false);
      }
    }
  };

  return (
    <div className="max-w-2xl mx-auto text-center space-y-6">
      <h2 className="text-3xl font-bold text-blue-600">Caccia Fotografica! 📸</h2>
      <p className="text-gray-600 text-lg">Carica una foto e io ti dirò come si scrive!</p>
      
      <div className="bg-white p-8 rounded-2xl shadow-lg border-2 border-dashed border-blue-300 hover:border-blue-500 transition-colors cursor-pointer relative">
        <input 
          type="file" 
          accept="image/*"
          onChange={handleFileChange}
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
        />
        {!imagePreview ? (
            <div className="space-y-2">
                <span className="text-6xl">🖼️</span>
                <p className="text-blue-500 font-bold">Tocca qui per caricare</p>
            </div>
        ) : (
            <img src={imagePreview} alt="Preview" className="max-h-64 mx-auto rounded-lg shadow-md" />
        )}
      </div>

      {analyzing && (
        <div className="text-xl font-bold text-orange-500 animate-pulse">
            Sto guardando bene... 🧐
        </div>
      )}

      {result && (
        <div className="bg-green-100 p-6 rounded-2xl border border-green-400">
            <p className="text-gray-600 mb-2">Vedo un...</p>
            <h1 className="text-5xl font-black text-green-700 tracking-wider uppercase">{result}</h1>
        </div>
      )}
    </div>
  );
};
