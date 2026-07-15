import { navigateTo, requestExpandedMode } from '@devvit/web/client';
import { StrictMode, useState, useCallback, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useGameState } from './hooks/useGameState';
import { getItemIconUrl } from '../shared/api';

import './index.css';

export const Splash = () => {
  const { save, marketPost, loading, username, buyMarketItem, cancelMarketItem } = useGameState();

  if (loading) {
     return (
       <div className="flex flex-col justify-center items-center min-h-screen bg-slate-950 text-slate-100">
         <img src="/UI/Icons/HourglassIcon.png" alt="Loading" className="animate-spin h-10 w-10 mb-4 drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
         <p className="text-slate-400 font-bold tracking-widest text-sm">LOADING...</p>
       </div>
     );
  }

  // Si es un post de mercado, mostramos la vista del mercado en línea
  if (marketPost) {
    const isSold = marketPost.status === 'sold';
    const isCancelled = marketPost.status === 'cancelled';
    const isUnavailable = isSold || isCancelled;
    const activeCharData = save ? save[save.activeChar || 'warrior'] : null;
    const equippedItem = activeCharData?.equipped?.[marketPost.item.slot];
    
    return (
      <div className="flex relative flex-col justify-center items-center h-[100vh] w-full bg-gradient-to-br from-[#3a2818] via-[#26180d] to-[#120b05] text-[#fcf6ea] font-sans antialiased overflow-hidden">
        <div className={`absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] pointer-events-none z-0 ${isUnavailable ? 'bg-slate-700/10' : 'bg-emerald-600/10'}`}></div>
        <div className={`absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full blur-[120px] pointer-events-none z-0 ${isUnavailable ? 'bg-slate-700/10' : 'bg-teal-600/10'}`}></div>
        
        {/* Corner Decorations */}
        <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -left-0.5 w-10 h-10 pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
        <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -right-0.5 w-10 h-10 scale-x-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
        <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -left-0.5 w-10 h-10 scale-y-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
        <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -right-0.5 w-10 h-10 scale-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />

        {isUnavailable && (
          <div className="absolute top-5 -left-12 w-48 -rotate-45 bg-rose-700 text-center py-1.5 text-[#fcf6ea] font-black tracking-widest shadow-2xl z-40 border-y-[3px] border-rose-900 text-sm drop-shadow-md">
            {isCancelled ? 'CANCELLED' : 'SOLD'}
          </div>
        )}

        <div className="w-full max-w-lg relative flex flex-col items-center justify-center p-3 gap-1 z-10 h-full">

          <div className="animate-bounce mb-2 z-30 mt-1">
            <img 
              src={getItemIconUrl(marketPost.item)} 
              alt={marketPost.item.name} 
              className={`h-16 w-auto drop-shadow-xl ${isUnavailable ? 'opacity-50 grayscale' : ''}`} 
              style={{ imageRendering: 'pixelated' }} 
            />
          </div>

          <p className="text-xs font-bold text-[#c2a87c] uppercase tracking-widest mb-1 z-30">Item Listed by {marketPost.seller}</p>
          <h1 className={`text-xl font-black mb-2 z-30 text-center leading-tight ${
            marketPost.item.rarity === 'common' ? 'text-slate-300' :
            marketPost.item.rarity === 'uncommon' ? 'text-green-400' :
            marketPost.item.rarity === 'rare' ? 'text-blue-400' :
            marketPost.item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400 drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]'
          }`}>
            {marketPost.item.name}
          </h1>
          
          {/* Item Stats */}
          <div className="w-full grid grid-cols-2 gap-1 mb-2 z-30 px-1">
             {marketPost.item.stats?.map((stat, i) => {
                let comparisonNode = null;
                const formatNum = (num: number) => Number(num.toFixed(2));
                // Only compare the fixed stat (i === 0)
                if (i === 0 && equippedItem && equippedItem.stats && equippedItem.stats[0] && equippedItem.stats[0].type === stat.type) {
                    const diff = stat.value - equippedItem.stats[0].value;
                    if (diff > 0) {
                        comparisonNode = <span className="text-emerald-400 text-[11px] ml-1">(+{formatNum(diff)})</span>;
                    } else if (diff < 0) {
                        comparisonNode = <span className="text-rose-400 text-[11px] ml-1">({formatNum(diff)})</span>;
                    } else {
                        comparisonNode = <span className="text-slate-400 text-[11px] ml-1">(=)</span>;
                    }
                } else if (i === 0 && !equippedItem) {
                    comparisonNode = <span className="text-emerald-400 text-[11px] ml-1">(+{formatNum(stat.value)})</span>;
                }

                return (
                  <div key={i} className="flex justify-between items-center bg-[#1a1714] border border-[#2c2015] px-2 py-1 rounded-sm shadow-inner">
                     <span className="text-[#b0966a] font-bold text-[11px] uppercase tracking-widest">{stat.type}</span>
                     <span className={`font-mono text-sm font-black flex items-center ${
                        stat.type === 'atk' ? 'text-rose-400' :
                        stat.type === 'def' ? 'text-blue-400' :
                        'text-emerald-400'
                     }`}>
                        +{formatNum(stat.value)}
                        {comparisonNode}
                     </span>
                  </div>
                );
             })}
          </div>

          <div className="flex gap-2 justify-center mb-3 w-full z-30">
            <div className="flex flex-col items-center bg-[#232323] p-3 border-[3px] border-[#3a3a3a] rounded-sm w-full shadow-inner">
              <span className="text-xs text-[#b0966a] uppercase font-bold tracking-widest">Level</span>
              <span className="text-xl font-mono font-bold text-[#fcf6ea]">{marketPost.item.itemLevel}</span>
            </div>
            <div className="flex flex-col items-center bg-[#232323] p-3 border-[3px] border-[#3a3a3a] rounded-sm w-full shadow-inner">
              <span className="text-xs text-[#b0966a] uppercase font-bold tracking-widest">Price</span>
              <span className="text-xl font-black text-amber-400 flex items-center gap-1.5 justify-center">{marketPost.price.toLocaleString()} <img src="/UI/GoldIcon.png" alt="Gold" className="h-6 w-auto" style={{ imageRendering: 'pixelated' }} /></span>
            </div>
          </div>

          <div className="flex flex-col w-full gap-2 z-30">
             {!isUnavailable && (
               <>
                 {username === marketPost.seller ? (
                      <button 
                        onClick={() => cancelMarketItem()} 
                        disabled={loading}
                        className="w-full bg-rose-700 hover:bg-rose-600 border-[3px] border-rose-900 disabled:opacity-50 text-[#fcf6ea] font-extrabold text-sm py-2.5 rounded-sm transition-all shadow-inner active:scale-95"
                      >
                        Cancel Listing
                      </button>
                  ) : (
                    <div className="flex flex-col gap-1 w-full">
                      <div className="flex items-center justify-between px-2 text-[11px] font-bold">
                        <span className="text-[#b0966a]">Your Gold:</span>
                        <span className={`flex items-center gap-1 ${save?.gold >= marketPost.price ? 'text-amber-400' : 'text-rose-400'}`}>
                          {save?.gold?.toLocaleString() || 0} <img src="/UI/GoldIcon.png" alt="Gold" className="h-3 w-auto" style={{ imageRendering: 'pixelated' }} />
                        </span>
                      </div>
                      <button 
                        onClick={() => buyMarketItem()} 
                        disabled={save?.gold < marketPost.price}
                        className="w-full bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] disabled:opacity-50 disabled:bg-[#3a3a3a] disabled:border-[#232323] disabled:text-[#888] disabled:cursor-not-allowed text-[#fcf6ea] font-extrabold text-sm py-2.5 rounded-sm transition-colors shadow-inner active:scale-95"
                      >
                        Buy Item
                      </button>
                    </div>
                 )}
               </>
             )}
             
             <button
                className="w-full mt-1 bg-transparent border-[3px] border-[#555a5c] text-[#fcf6ea] font-bold text-xs py-2 rounded-sm hover:bg-[#555a5c]/50 transition-colors relative"
                onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
             >
                Open Full Game
             </button>
          </div>
        </div>
      </div>
    );
  }

  // Default Splash View
  return (
    <div className="flex relative flex-col justify-center items-center h-[100vh] w-full bg-gradient-to-br from-[#3a2818] via-[#26180d] to-[#120b05] text-[#fcf6ea] font-sans antialiased overflow-hidden p-4">
      {/* Background decorations: Ambient aura glows */}
      <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] rounded-full bg-orange-600/10 blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-amber-600/10 blur-[120px] pointer-events-none z-0"></div>

      {/* Corner Decorations */}
      <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -left-0.5 w-10 h-10 pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
      <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -right-0.5 w-10 h-10 scale-x-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
      <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -left-0.5 w-10 h-10 scale-y-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
      <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -right-0.5 w-10 h-10 scale-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />

      {/* Logo */}
      <div className="flex flex-col items-center z-10 mb-8">
        <img src="/UI/300x300_original.png" alt="Tower of Myths" className="w-[200px] h-auto drop-shadow-2xl" style={{ imageRendering: 'pixelated' }} />
      </div>

      {/* Interactive CTA */}
      <div className="flex items-center justify-center mt-4 z-10 w-full max-w-[240px]">
        <button
          className="group relative flex items-center justify-center bg-[#b0966a] text-[#fcf6ea] font-black text-lg uppercase tracking-[0.2em] w-full h-14 rounded-sm cursor-pointer transition-all border-[4px] border-[#6b5534] hover:bg-[#c2a87c] active:scale-95 shadow-lg shadow-amber-900/20"
          onClick={(e) => requestExpandedMode(e.nativeEvent, 'game')}
        >
          <span>START</span>
        </button>
      </div>


    </div>
  );
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
