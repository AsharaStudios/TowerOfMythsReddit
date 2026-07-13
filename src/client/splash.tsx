import { navigateTo, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useState, useCallback, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useGameState } from './hooks/useGameState';

import './index.css';

export const Splash = () => {
  const { save, marketPost, loading, username, buyMarketItem, cancelMarketItem } = useGameState();

  if (loading) {
     return (
       <div className="flex flex-col justify-center items-center min-h-screen bg-slate-950 text-slate-100">
         <div className="animate-spin text-4xl mb-4">⌛</div>
         <p className="text-slate-400 font-bold tracking-widest text-sm">CARGANDO...</p>
       </div>
     );
  }

  // Si es un post de mercado, mostramos la vista del mercado en línea
  if (marketPost) {
    const isSold = marketPost.status === 'sold';
    const isCancelled = marketPost.status === 'cancelled';
    const isUnavailable = isSold || isCancelled;
    
    return (
      <div className="flex relative flex-col justify-center items-center min-h-screen gap-6 bg-slate-950 text-slate-100 px-6 overflow-hidden">
        <div className={`absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] pointer-events-none ${isUnavailable ? 'bg-slate-700/10' : 'bg-emerald-600/10'}`}></div>
        <div className={`absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] pointer-events-none ${isUnavailable ? 'bg-slate-700/10' : 'bg-teal-600/10'}`}></div>

        <div className="text-6xl animate-bounce mb-2">{isUnavailable ? '📦' : '🛒'}</div>
        
        <div className="flex flex-col items-center text-center z-10 max-w-md w-full bg-slate-900/80 border border-slate-800 p-6 rounded-2xl shadow-xl relative overflow-hidden">
          {isUnavailable && (
            <div className="absolute inset-0 bg-slate-950/70 backdrop-blur-sm z-20 flex flex-col items-center justify-center">
              <span className="text-4xl mb-2">❌</span>
              <h2 className="text-3xl font-black text-rose-500 tracking-widest drop-shadow-md">
                {isCancelled ? 'CANCELADO' : 'VENDIDO'}
              </h2>
              <p className="text-slate-300 text-xs mt-2 font-bold uppercase">Este ítem ya no está disponible</p>
            </div>
          )}

          <p className="text-xs font-bold text-emerald-400 uppercase tracking-widest mb-2">Ítem en Venta por {marketPost.seller}</p>
          <h1 className={`text-2xl sm:text-3xl font-black mb-4 ${
            marketPost.item.rarity === 'common' ? 'text-slate-300' :
            marketPost.item.rarity === 'uncommon' ? 'text-green-400' :
            marketPost.item.rarity === 'rare' ? 'text-blue-400' :
            marketPost.item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]'
          }`}>
            {marketPost.item.name}
          </h1>
          
          <div className="flex gap-4 justify-center mb-6 w-full">
            <div className="flex flex-col items-center bg-slate-950/50 p-3 rounded-xl border border-slate-800 w-full">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Nivel</span>
              <span className="text-lg font-mono font-bold text-white">{marketPost.item.itemLevel}</span>
            </div>
            <div className="flex flex-col items-center bg-slate-950/50 p-3 rounded-xl border border-slate-800 w-full">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Precio</span>
              <span className="text-lg font-black text-amber-400">{marketPost.price.toLocaleString()} 🪙</span>
            </div>
          </div>

          <div className="flex flex-col w-full gap-3">
             {username === marketPost.seller ? (
                  <button 
                    onClick={() => cancelMarketItem()} 
                    disabled={loading}
                    className="w-full bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-extrabold text-sm py-3 rounded-xl transition-all shadow-md active:scale-95"
                  >
                    Cancelar Venta
                  </button>
              ) : (
                <div className="flex flex-col gap-2 w-full">
                  <div className="flex items-center justify-between px-2 text-xs font-bold">
                    <span className="text-slate-400">Tu Oro:</span>
                    <span className={save?.gold >= marketPost.price ? 'text-amber-400' : 'text-rose-400'}>
                      {save?.gold?.toLocaleString() || 0} 🪙
                    </span>
                  </div>
                  <button 
                    onClick={() => buyMarketItem()} 
                    disabled={save?.gold < marketPost.price}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 disabled:bg-slate-700 disabled:text-slate-400 disabled:cursor-not-allowed text-slate-950 font-extrabold text-sm py-3 rounded-xl transition-all shadow-md active:scale-95 shadow-emerald-500/20"
                  >
                    Comprar Ítem
                  </button>
                </div>
             )}
             
             <button
                className="w-full mt-2 bg-transparent border border-slate-700 text-slate-300 font-bold text-xs py-3 rounded-xl hover:bg-slate-800 transition-colors z-30 relative"
                onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
             >
                Abrir Juego Completo
             </button>
          </div>
        </div>
      </div>
    );
  }

  // Vista Splash por defecto (Juego Principal)
  return (
    <div className="flex relative flex-col justify-center items-center min-h-screen gap-6 bg-slate-950 text-slate-100 px-6 overflow-hidden">
      {/* Background decorations: Ambient aura glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-purple-600/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-blue-600/10 blur-[120px] pointer-events-none"></div>

      {/* Decorative mini tower design */}
      <div className="flex flex-col items-center gap-1.5 z-10 animate-bounce" style={{ animationDuration: '4s' }}>
        <div className="text-5xl">🏰</div>
      </div>

      {/* Header and Title */}
      <div className="flex flex-col items-center gap-2 text-center z-10">
        <h1 className="text-4xl sm:text-5xl font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-400 to-amber-300 drop-shadow-[0_2px_10px_rgba(168,85,247,0.3)]">
          TOWER OF MYTHS
        </h1>
        <p className="text-xs sm:text-sm text-slate-400 font-semibold tracking-wide max-w-sm mt-1 leading-relaxed">
          Embárcate en un combate idle infinito. Entrena a tu Aldeano, consagra a tu Caballero Sagrado y domina el Báculo del Mago.
        </p>
      </div>

      {/* Hero preview row */}
      <div className="flex items-center justify-center gap-3 my-2 z-10">
        <div className="flex flex-col items-center gap-1 rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 text-xs font-bold text-emerald-400 shadow-sm">
          <span className="text-xl">🌾</span>
          <span>Aldeano</span>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 text-xs font-bold text-amber-400 shadow-sm">
          <span className="text-xl">🛡️</span>
          <span>Caballero</span>
        </div>
        <div className="flex flex-col items-center gap-1 rounded-xl bg-slate-900/60 border border-slate-800/80 px-4 py-2 text-xs font-bold text-cyan-400 shadow-sm">
          <span className="text-xl">🔮</span>
          <span>Mago</span>
        </div>
      </div>

      {/* Interactive CTA */}
      <div className="flex items-center justify-center mt-4 z-10">
        <button
          className="group relative flex items-center justify-center bg-purple-600 text-white font-bold text-sm tracking-wider w-auto h-12 rounded-xl cursor-pointer transition-all px-8 border border-purple-400/20 hover:bg-purple-500 hover:shadow-[0_0_20px_rgba(168,85,247,0.4)]"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          <span>EMPEZAR COMBATE</span>
          <span className="ml-2 group-hover:translate-x-1 transition-transform">&rarr;</span>
        </button>
      </div>

      {/* Footer Branding */}
      <footer className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-3 text-[10px] font-medium text-slate-600 z-10">
        <button
          className="cursor-pointer hover:text-slate-400 transition-colors"
          onClick={() => navigateTo('https://developers.reddit.com/docs')}
        >
          Docs
        </button>
        <span className="text-slate-850">|</span>
        <button
          className="cursor-pointer hover:text-slate-400 transition-colors"
          onClick={() => navigateTo('https://reddit.com/r/Devvit')}
        >
          r/Devvit
        </button>
        <span className="text-slate-850">|</span>
        <button
          className="cursor-pointer hover:text-slate-400 transition-colors"
          onClick={() => navigateTo('https://discord.gg/devvit')}
        >
          Discord
        </button>
      </footer>
    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
