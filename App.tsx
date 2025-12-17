import React, { useState } from 'react';
import { GameTab } from './components/GameTab';
import { ChatTab } from './components/ChatTab';
import { PhotoHuntTab } from './components/PhotoHuntTab';
import { RewardsTab } from './components/RewardsTab';
import { AppTab } from './types';

function App() {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.GAME);
  const [showCopyFeedback, setShowCopyFeedback] = useState(false);

  const shareText = 'Sto imparando nuove parole con il Professor Gufo! Vieni a giocare anche tu!';

  const handleShare = async () => {
    const shareData = {
      title: 'Parole Magiche ✨',
      text: shareText,
      url: window.location.href,
    };

    // Try native share (Mobile)
    if (navigator.share) {
      try {
        await navigator.share(shareData);
      } catch (err) {
        console.debug('Share dismissed');
      }
    } else {
      // Fallback to clipboard (Desktop)
      try {
        await navigator.clipboard.writeText(window.location.href);
        setShowCopyFeedback(true);
        setTimeout(() => setShowCopyFeedback(false), 2000);
      } catch (err) {
        alert("Impossibile copiare il link. Copia l'URL manualmente dal browser.");
      }
    }
  };

  const handleWhatsappShare = () => {
    const text = encodeURIComponent(shareText);
    const url = encodeURIComponent(window.location.href);
    // Opens WhatsApp Web on desktop or WhatsApp App on mobile
    window.open(`https://wa.me/?text=${text}%20${url}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-blue-50 text-gray-800 font-sans pb-20 md:pb-0">
      <header className="bg-white shadow-sm p-4 sticky top-0 z-10">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <h1 className="text-xl md:text-3xl font-black text-blue-600 tracking-tight">
            Parole<span className="text-yellow-500">Magiche</span> ✨
          </h1>
          
          <div className="flex gap-2">
            {/* WhatsApp Specific Button */}
            <button 
                onClick={handleWhatsappShare}
                className="bg-green-500 hover:bg-green-600 text-white p-2 md:px-4 md:py-2 rounded-full font-bold flex items-center gap-2 transition active:scale-95 shadow-sm"
                title="Condividi su WhatsApp"
            >
                <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.008-.57-.008-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z"/>
                </svg>
                <span className="hidden sm:inline">WhatsApp</span>
            </button>

            {/* Generic Share Button */}
            <button 
                onClick={handleShare}
                className="bg-blue-100 hover:bg-blue-200 text-blue-600 p-2 md:px-4 md:py-2 rounded-full font-bold flex items-center gap-2 transition active:scale-95 shadow-sm"
                title="Altre opzioni di condivisione"
            >
                <span className="text-xl">📤</span>
                <span className="hidden sm:inline">Altro</span>
            </button>
          </div>
        </div>
      </header>

      {/* Copy Feedback Toast */}
      {showCopyFeedback && (
        <div className="fixed top-24 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-6 py-3 rounded-full shadow-xl z-50 animate-bounce flex items-center gap-2 font-bold">
            <span>✅</span> Link Copiato!
        </div>
      )}

      <main className="max-w-5xl mx-auto p-4 mt-4">
        {activeTab === AppTab.GAME && <GameTab />}
        {activeTab === AppTab.CHAT && <ChatTab />}
        {activeTab === AppTab.PHOTO_HUNT && <PhotoHuntTab />}
        {activeTab === AppTab.REWARDS && <RewardsTab />}
      </main>

      {/* Mobile-friendly bottom nav / Desktop top-ish nav */}
      <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-2 shadow-lg md:static md:shadow-none md:border-t-0 md:bg-transparent md:mt-8 md:flex md:justify-center md:gap-4 z-20">
         <div className="flex justify-around md:bg-white md:p-2 md:rounded-full md:shadow-lg md:px-6">
            <NavButton 
                active={activeTab === AppTab.GAME} 
                onClick={() => setActiveTab(AppTab.GAME)} 
                icon="🎮" 
                label="Gioco" 
            />
            <NavButton 
                active={activeTab === AppTab.PHOTO_HUNT} 
                onClick={() => setActiveTab(AppTab.PHOTO_HUNT)} 
                icon="📸" 
                label="Foto" 
            />
            <NavButton 
                active={activeTab === AppTab.CHAT} 
                onClick={() => setActiveTab(AppTab.CHAT)} 
                icon="🦉" 
                label="Gufo" 
            />
            <NavButton 
                active={activeTab === AppTab.REWARDS} 
                onClick={() => setActiveTab(AppTab.REWARDS)} 
                icon="🎁" 
                label="Premi" 
            />
         </div>
      </nav>
    </div>
  );
}

const NavButton: React.FC<{active: boolean, onClick: () => void, icon: string, label: string}> = ({ active, onClick, icon, label }) => (
    <button 
        onClick={onClick}
        className={`flex flex-col md:flex-row items-center gap-1 md:gap-2 px-4 py-2 rounded-xl transition ${
            active ? 'bg-blue-100 text-blue-600 font-bold' : 'text-gray-500 hover:bg-gray-100'
        }`}
    >
        <span className="text-2xl">{icon}</span>
        <span className="text-xs md:text-base">{label}</span>
    </button>
);

export default App;