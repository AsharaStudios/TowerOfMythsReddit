import './index.css';
import './game.css';

import { StrictMode, useState, useCallback, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useGameState } from './hooks/useGameState';
import { IdleGame } from './components/IdleGame';
import { CLASS_SKILLS, getEffectiveStats, getSkillLevel, getSkillUpgradeCost, getItemIconUrl } from '../shared/api';

export const App = () => {
  const {
    loading,
    save,
    isModerator,
    offlineProgress,
    clearOfflineProgress,
    selectCharacter,
    defeatEnemy,
    setStage,
    unlockSkill,
    resetSave,
    cheatLevel4,
    giveModChest,
    adminWipeData,
    adminClearMarket,
    handlePlayerDefeated,
    sellItem,
    buyMarketItem,
    cancelMarketItem,
    loadMarketListings,
    marketPost,
    username,
    setSave,
    equipItem,
    unequipItem,
    forgeItems,
    claimMarketGold,
  } = useGameState();

  const [playerHpInfo, setPlayerHpInfo] = useState<{ current: number; max: number }>({
    current: 100,
    max: 100,
  });
  const [isPlayerRespawning, setIsPlayerRespawning] = useState<boolean>(false);
  const [isHeroModalOpen, setIsHeroModalOpen] = useState<boolean>(false);
  const [isInventoryModalOpen, setIsInventoryModalOpen] = useState<boolean>(false);
  const [isMarketModalOpen, setIsMarketModalOpen] = useState<boolean>(false);
  const [isBlacksmithModalOpen, setIsBlacksmithModalOpen] = useState<boolean>(false);
  const [isMapModalOpen, setIsMapModalOpen] = useState<boolean>(false);
  const [isModModalOpen, setIsModModalOpen] = useState<boolean>(false);
  const [confirmClearMarket, setConfirmClearMarket] = useState(false);
  const [confirmWipeData, setConfirmWipeData] = useState(false);
  const [forgeError, setForgeError] = useState<string | null>(null);
  const [blacksmithSelectedItems, setBlacksmithSelectedItems] = useState<string[]>([]);
  const [sellSelectedItem, setSellSelectedItem] = useState<import('../shared/api').EquipmentItem | null>(null);
  const [sellPriceInput, setSellPriceInput] = useState<string>('');
  const [forgedItemPopup, setForgedItemPopup] = useState<import('../shared/api').EquipmentItem | null>(null);
  const [itemDetailsPopup, setItemDetailsPopup] = useState<{ item: import('../shared/api').EquipmentItem, context: 'inventory' | 'equipment' | 'forge' } | null>(null);
  const [marketTab, setMarketTab] = useState<'vender' | 'comprar' | 'claim'>('vender');
  const [globalListings, setGlobalListings] = useState<(import('../shared/api').MarketPostData & { postId: string })[]>([]);
  const [marketFilterRarity, setMarketFilterRarity] = useState<string>('all');
  const [marketFilterLevel, setMarketFilterLevel] = useState<string>('all');
  const [marketFilterClass, setMarketFilterClass] = useState<string>('all');
  const [sellFilterRarity, setSellFilterRarity] = useState<string>('all');
  const [sellFilterLevel, setSellFilterLevel] = useState<string>('all');
  const [sellFilterClass, setSellFilterClass] = useState<string>('all');
  const [inventorySortBy, setInventorySortBy] = useState<'default' | 'rarity' | 'level'>('default');
  const [forgeSortBy, setForgeSortBy] = useState<'default' | 'rarity' | 'level'>('default');
  const [sellSortBy, setSellSortBy] = useState<'default' | 'rarity' | 'level'>('default');
  const [inventoryPage, setInventoryPage] = useState<number>(0);
  const [mobileHeroTab, setMobileHeroTab] = useState<'stats' | 'skills'>('stats');

  const [selectedClass, setSelectedClass] = useState<'warrior' | 'archer'>('warrior');
  const [idleFrame, setIdleFrame] = useState<number>(1);

  useEffect(() => {
    if (save && !save.hasChosenClass) {
      const interval = setInterval(() => {
        setIdleFrame(prev => prev >= 9 ? 1 : prev + 1);
      }, 100);
      return () => clearInterval(interval);
    }
  }, [save]);

  useEffect(() => {
    if (isMarketModalOpen && marketTab === 'comprar') {
      loadMarketListings().then(setGlobalListings);
    }
  }, [isMarketModalOpen, marketTab, loadMarketListings]);
  const [mobileInvTab, setMobileInvTab] = useState<'equipped' | 'backpack'>('equipped');
  const [triggerInstaKill, setTriggerInstaKill] = useState<number>(0);
  const activeChar = save.activeChar;
  const activeCharData = save[activeChar];

  const [dropCooldownStr, setDropCooldownStr] = useState<string>('');

  const rarityValue = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5 };
  const sortItems = (items: import('../shared/api').EquipmentItem[], sortType: 'default' | 'rarity' | 'level') => {
    if (sortType === 'default') return items;
    return [...items].sort((a, b) => {
      if (sortType === 'rarity') {
        const rA = rarityValue[a.rarity as keyof typeof rarityValue] || 0;
        const rB = rarityValue[b.rarity as keyof typeof rarityValue] || 0;
        if (rA !== rB) return rB - rA; // Descending rarity
        return b.itemLevel - a.itemLevel;
      }
      if (sortType === 'level') {
        if (a.itemLevel !== b.itemLevel) return b.itemLevel - a.itemLevel;
        const rA = rarityValue[a.rarity as keyof typeof rarityValue] || 0;
        const rB = rarityValue[b.rarity as keyof typeof rarityValue] || 0;
        return rB - rA;
      }
      return 0;
    });
  };
  const handleAutofillForge = useCallback(() => {
    if (!save || !save.inventory) return;
    const unlistedItems = save.inventory.filter(item => !item.isListed);
    const groups: Record<string, typeof unlistedItems> = {};
    for (const item of unlistedItems) {
      const key = `${item.rarity}-${item.itemLevel}`;
      if (!groups[key]) groups[key] = [];
      groups[key].push(item);
    }
    const validGroups = Object.values(groups).filter(g => g.length >= 6);
    if (validGroups.length === 0) {
      setForgeError("You don't have 6 identical items (same rarity and level) to forge.");
      setTimeout(() => setForgeError(null), 3000);
      return;
    }
    setForgeError(null);
    validGroups.sort((a, b) => {
      const rA = rarityValue[a[0].rarity as keyof typeof rarityValue] || 0;
      const rB = rarityValue[b[0].rarity as keyof typeof rarityValue] || 0;
      if (rA !== rB) return rA - rB;
      return a[0].itemLevel - b[0].itemLevel;
    });
    const selected = validGroups[0].slice(0, 6).map(i => i.id);
    setBlacksmithSelectedItems(selected);
  }, [save, setBlacksmithSelectedItems, rarityValue]);


  useEffect(() => {
    const updateCooldown = () => {
      if (!save || !save.nextDropRollTime) {
        setDropCooldownStr('');
        return;
      }
      const now = Date.now();
      const diff = save.nextDropRollTime - now;
      if (diff <= 0) {
        setDropCooldownStr('READY!');
      } else {
        const totalSeconds = Math.floor(diff / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        setDropCooldownStr(`${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`);
      }
    };
    
    updateCooldown();
    const interval = setInterval(updateCooldown, 1000);
    return () => clearInterval(interval);
  }, [save?.nextDropRollTime]);

  const getStageLabel = (stageVal: number) => {
    const major = Math.floor((stageVal - 1) / 10) + 1;
    const minor = ((stageVal - 1) % 10) + 1;
    return `${major}-${minor}`;
  };

  const handleEnemyDefeated = (goldGained: number) => {
    return defeatEnemy(goldGained);
  };

  const handleStageAdvanced = (newStage: number) => {
    setStage(newStage);
  };

  const handlePlayerDamaged = (currentHp: number, maxHp: number) => {
    setPlayerHpInfo({ current: currentHp, max: maxHp });
    if (currentHp <= 0) {
      setIsPlayerRespawning(true);
    }
  };

  const handlePlayerRespawn = () => {
    setIsPlayerRespawning(false);
    // Reset HP info on respawn
    const stats = save[save.activeChar];
    setPlayerHpInfo({ current: stats.maxHp, max: stats.maxHp });
  };

  const handlePromotion = (newClass: 'warrior' | 'archer') => {
    const updatedSave = {
      ...save,
      activeChar: newClass,
      hasChosenClass: true,
      nextDropRollTime: Date.now(),
    };
    setSave(updatedSave);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 text-white">
        <div className="h-16 w-16 animate-spin rounded-full border-4 border-purple-500 border-t-transparent shadow-lg shadow-purple-500/20"></div>
        <p className="mt-4 font-semibold text-purple-300 animate-pulse tracking-widest uppercase text-sm">
          Loading Adventure...
        </p>
      </div>
    );
  }

  if (save && !save.hasChosenClass) {
    return (
      <div className="class-selection-overlay">
        {/* Main Box matching the mockup structure */}
        <div className="class-selection-container">
          
          {/* Top Panel - Selection */}
          <div className="class-selection-panel">
            <h2 className="class-selection-title">SELECT CLASS</h2>
            
            <div className="class-selection-characters">
              {/* Warrior Option */}
              <div className={`class-char-wrapper ${selectedClass === 'warrior' ? 'active' : 'inactive'}`}>
                <img 
                  src={selectedClass === 'warrior' ? `/01. Character/02. Warrior/02. Idle/02. Warrior_idle_${idleFrame}.png` : `/01. Character/02. Warrior/02. Idle/02. Warrior_idle_1.png`} 
                  alt="Warrior" 
                  className="class-char-img"
                />
              </div>

              {/* Archer Option */}
              <div className={`class-char-wrapper ${selectedClass === 'archer' ? 'active' : 'inactive'}`}>
                <img 
                  src={selectedClass === 'archer' ? `/01. Character/01. Archer/02. Idle/01. archer_idle_${idleFrame}.png` : `/01. Character/01. Archer/02. Idle/01. archer_idle_1.png`} 
                  alt="Archer" 
                  className="class-char-img archer"
                />
              </div>
            </div>

            {/* Buttons */}
            <div className="class-buttons-container">
              <button 
                onClick={() => setSelectedClass('warrior')}
                className={`class-btn ${selectedClass === 'warrior' ? 'active' : 'inactive'}`}
              >
                WARRIOR
              </button>
              <button 
                onClick={() => setSelectedClass('archer')}
                className={`class-btn ${selectedClass === 'archer' ? 'active' : 'inactive'}`}
              >
                ARCHER
              </button>
            </div>
            
            <button 
              onClick={() => handlePromotion(selectedClass)}
              className="class-confirm-btn"
            >
              CONFIRM
            </button>
          </div>
        </div>
      </div>
    );
  }

  const charDetails = {
    warrior: {
      name: 'Warrior',
      colorClass: 'text-amber-400',
      bgColorClass: 'bg-amber-500/10 border-amber-500/20',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      desc: 'Melee specialist. Possesses high defense and powerful strikes.',
      weaponName: 'Combat Spear',
    },
    archer: {
      name: 'Archer',
      colorClass: 'text-cyan-400',
      bgColorClass: 'bg-cyan-500/10 border-cyan-500/20',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
      desc: 'Ranged specialist. Fast and lethal with her bow.',
      weaponName: 'Hunter Bow',
    },
  };

  const currentDetails = charDetails[activeChar];

  return (
    <div className="flex h-screen flex-col items-center bg-[#1a1c1d] text-[#2c1d11] font-sans antialiased overflow-hidden select-none">
      
      {/* Main Content Area */}
      <main className="mx-auto max-w-md w-full flex flex-col h-full relative z-10 min-h-0">
        
        {/* Main Book Container */}
        <div 
          className="w-full flex-1 shadow-2xl relative flex flex-col p-3 gap-1.5 min-h-0 bg-gradient-to-br from-[#3a2818] via-[#26180d] to-[#120b05] border-[2px] border-[#1a1109]"
        >
          {/* Corner Decorations */}
          <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -left-0.5 w-10 h-10 pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
          <img src="/UI/Corner.png" alt="corner" className="absolute -top-0.5 -right-0.5 w-10 h-10 scale-x-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
          <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -left-0.5 w-10 h-10 scale-y-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
          <img src="/UI/Corner.png" alt="corner" className="absolute -bottom-0.5 -right-0.5 w-10 h-10 scale-[-1] pointer-events-none drop-shadow-md z-20" style={{ imageRendering: 'pixelated' }} />
          
          {/* Top Bar */}
          <div className="flex justify-between items-center bg-[#dbccac] p-1.5 px-3 text-[#3e2723] font-sans border-[4px] border-[#7d653a] rounded-sm shadow-inner text-[16px] font-black tracking-wide">
            <div className="flex items-center gap-1">
              Stage {getStageLabel(save.stage)} {`(${(save.stageProgress || 0) + 1}/10)`}
              {isModerator && (
                <button onClick={() => setIsModModalOpen(true)} className="ml-1 text-[10px] bg-rose-700 text-white px-1.5 py-0.5 rounded-sm border border-rose-900 cursor-pointer shadow-sm">MOD</button>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <img src="/UI/Icons/ChestIcon.png" alt="Chest" className="h-6 w-auto drop-shadow-sm" style={{ imageRendering: 'pixelated' }} />
              <span>{dropCooldownStr || '00:00'}</span>
            </div>
            <div className="flex items-center gap-1.5">
              <img src="/UI/GoldIcon.png" alt="Gold" className="h-5 w-auto" style={{ imageRendering: 'pixelated' }} />
              <span>{save.gold.toLocaleString()}</span>
            </div>
          </div>

          {/* Phaser Game container */}
          <div 
            className="bg-[#1a1714] relative flex-shrink-0 aspect-video w-full flex items-center justify-center"
            style={{
              borderStyle: 'solid',
              borderWidth: '16px',
              borderColor: 'transparent',
              borderImageSource: "url('/UI/GoldFrame.png')",
              borderImageSlice: '16',
              borderImageRepeat: 'stretch',
              imageRendering: 'pixelated'
            }}
          >
            <IdleGame
              save={save}
              onEnemyDefeated={handleEnemyDefeated}
              onStageAdvanced={handleStageAdvanced}
              onPlayerDamaged={handlePlayerDamaged}
              onPlayerRespawn={handlePlayerRespawn}
              onPlayerDefeated={handlePlayerDefeated}
              triggerInstaKill={triggerInstaKill}
            />
          </div>

          {/* 5-Button Menu Horizontal */}
          <div className="flex items-center justify-between gap-1.5 mt-1 bg-[#232323] p-1 border-[3px] border-[#3a3a3a] rounded-sm">
            <button onClick={() => setIsHeroModalOpen(true)} className="flex flex-col items-center justify-center gap-1 py-2 px-1 bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] rounded-sm flex-1 transition-colors cursor-pointer shadow-inner active:scale-95">
              <img src="/UI/Icons/StatsIcon.png" alt="Stats" className="h-8 w-auto drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
              <span className="text-[15px] font-sans tracking-widest text-[#fcf6ea] drop-shadow-[0_2px_1px_rgba(0,0,0,0.8)] mt-1">STATS</span>
            </button>
            <button onClick={() => setIsInventoryModalOpen(true)} className="flex flex-col items-center justify-center gap-1 py-2 px-1 bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] rounded-sm flex-1 transition-colors cursor-pointer shadow-inner active:scale-95">
              <img src="/UI/Icons/EquipmentIcon.png" alt="Equip" className="h-8 w-auto drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
              <span className="text-[15px] font-sans tracking-widest text-[#fcf6ea] drop-shadow-[0_2px_1px_rgba(0,0,0,0.8)] mt-1">EQUIP</span>
            </button>
            <button onClick={() => { setIsMarketModalOpen(true); setSave(save); }} className="flex flex-col items-center justify-center gap-1 py-2 px-1 bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] rounded-sm flex-1 transition-colors cursor-pointer shadow-inner active:scale-95 relative">
              <img src="/UI/Icons/MarketIcon.png" alt="Market" className="h-8 w-auto drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
              <span className="text-[15px] font-sans tracking-widest text-[#fcf6ea] drop-shadow-[0_2px_1px_rgba(0,0,0,0.8)] mt-1">MARKET</span>
              {save.claimableSales && save.claimableSales.length > 0 && (
                <span className="absolute -top-2 -right-2 bg-rose-600 text-white text-xs font-black px-1.5 py-0.5 rounded-full border-2 border-rose-900 animate-pulse shadow-md">
                  {save.claimableSales.length}
                </span>
              )}
            </button>
            <button onClick={() => setIsBlacksmithModalOpen(true)} className="flex flex-col items-center justify-center gap-1 py-2 px-1 bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] rounded-sm flex-1 transition-colors cursor-pointer shadow-inner active:scale-95">
              <img src="/UI/Icons/ForgeIcon.png" alt="Forge" className="h-8 w-auto drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
              <span className="text-[15px] font-sans tracking-widest text-[#fcf6ea] drop-shadow-[0_2px_1px_rgba(0,0,0,0.8)] mt-1">FORGE</span>
            </button>
            <button onClick={() => setIsMapModalOpen(true)} className="flex flex-col items-center justify-center gap-1 py-2 px-1 bg-[#b0966a] hover:bg-[#c2a87c] border-[3px] border-[#6b5534] rounded-sm flex-1 transition-colors cursor-pointer shadow-inner active:scale-95">
              <img src="/UI/Icons/MapIcon.png" alt="Map" className="h-8 w-auto drop-shadow-md" style={{ imageRendering: 'pixelated' }} />
              <span className="text-[15px] font-sans tracking-widest text-[#fcf6ea] drop-shadow-[0_2px_1px_rgba(0,0,0,0.8)] mt-1">MAP</span>
            </button>
          </div>

          {/* Bottom Inventory Grid */}
          <div className="flex-1 mt-1 border-[4px] border-[#555a5c] bg-[#8a8a86] shadow-inner rounded-sm p-2 overflow-hidden flex flex-col min-h-0">
            <div className="flex justify-between items-center mb-1.5 px-1 pb-1 shrink-0">
              <h3 className="text-[#3b2d1e] font-sans text-[15px] font-black uppercase tracking-widest">BACKPACK ({save.inventory?.length || 0})</h3>
              <div className="flex gap-1 items-center">
                <button onClick={() => setInventorySortBy(prev => prev === 'default' ? 'rarity' : prev === 'rarity' ? 'level' : 'default')} className="bg-[#b0966a] border-2 border-[#6b5534] hover:brightness-110 text-[#3e2723] px-2 py-0.5 rounded-sm font-black text-[15px] cursor-pointer shadow-sm active:scale-95 mr-1 uppercase">Sort: {inventorySortBy === 'default' ? 'Recent' : inventorySortBy === 'rarity' ? 'Rarity' : 'Level'}</button>
                <button onClick={() => setInventoryPage(Math.max(0, inventoryPage - 1))} disabled={inventoryPage === 0} className="bg-[#b0966a] border-2 border-[#6b5534] hover:brightness-110 disabled:opacity-50 text-[#3e2723] px-2 py-0.5 rounded-sm font-black text-[15px] cursor-pointer shadow-sm active:scale-95">&larr;</button>
                <button onClick={() => setInventoryPage(inventoryPage + 1)} disabled={(inventoryPage + 1) * 36 >= (save.inventory?.length || 0)} className="bg-[#b0966a] border-2 border-[#6b5534] hover:brightness-110 disabled:opacity-50 text-[#3e2723] px-2 py-0.5 rounded-sm font-black text-[15px] cursor-pointer shadow-sm active:scale-95">&rarr;</button>
              </div>
            </div>
            
            <div className="grid grid-cols-6 gap-1 flex-1 content-start overflow-y-auto pr-1 custom-scrollbar min-h-0">
              {(() => {
                const ITEMS_PER_PAGE = 36;
                const sortedInventory = sortItems(save.inventory || [], inventorySortBy);
                const paginatedInventory = sortedInventory.slice(inventoryPage * ITEMS_PER_PAGE, (inventoryPage + 1) * ITEMS_PER_PAGE);
                
                const slots = [];
                for (let i = 0; i < ITEMS_PER_PAGE; i++) {
                  const item = paginatedInventory[i];
                  if (item) {
                     const slotMap: Record<string, string> = {
                        casco: '🪖', collar: '📿', guantes: '🧤', arma_principal: '🗡️', armadura: '👕',
                        arma_secundaria: '🛡️', anillo: '💍', brazalete: '💎', aretes: '📿', botas: '👟',
                     };
                     const rarityColors = { 
                        common: 'border-[#555a5c] bg-[#6e6d6b]', 
                        uncommon: 'border-[#387a38] bg-[#4b6a4b]',
                        rare: 'border-[#385b8c] bg-[#4b5d7a]',
                        epic: 'border-[#6c3b8c] bg-[#65487a]',
                        legendary: 'border-[#a87b32] bg-[#8a7249]',
                     };
                     
                     const isRestricted = item.classRestriction && item.classRestriction !== activeChar;
                     const isLocked = item.isListed;
                     const isDisabled = isRestricted || isLocked;
                     
                     const equippedItem = save[activeChar].equipped?.[item.slot];
                     const itemScore = (item.stats || []).reduce((acc, s) => acc + s.value, 0);
                     const equippedScore = equippedItem ? (equippedItem.stats || []).reduce((acc, s) => acc + s.value, 0) : 0;
                     const isImprovement = !isDisabled && itemScore > equippedScore;
                     const isDowngrade = !isDisabled && itemScore < equippedScore;
                     const isEqual = !isDisabled && itemScore === equippedScore && itemScore > 0;

                     slots.push(
                       <div 
                         key={item.id} 
                         onClick={() => setItemDetailsPopup({ item, context: 'inventory' })} 
                         className={`aspect-square border-[3px] cursor-pointer hover:brightness-125 relative flex items-center justify-center transition-all ${rarityColors[item.rarity]} ${isDisabled ? 'opacity-30' : ''}`}
                       >
                         <img src={getItemIconUrl(item)} alt={item.name} className="w-[80%] h-[80%] object-contain drop-shadow-md pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                         {isImprovement && <span className="absolute -top-1 -right-1 text-[15px] text-green-400 drop-shadow-[0_0_2px_#000] animate-bounce">⬆</span>}
                         {isDowngrade && <span className="absolute -top-1 -right-1 text-[15px] text-red-400 drop-shadow-[0_0_2px_#000]">⬇</span>}
                         {isEqual && <span className="absolute -top-1 -right-1 text-[15px] text-yellow-400 drop-shadow-[0_0_2px_#000]">=</span>}
                         {isLocked && <span className="absolute inset-0 flex items-center justify-center bg-black/50 text-white text-[15px]">🔒</span>}
                       </div>
                     );
                  } else {
                     slots.push(
                       <div key={`empty-${i}`} className="aspect-square border-[3px] border-[#555a5c] bg-[#6e6d6b] shadow-inner opacity-60"></div>
                     );
                  }
                }
                return slots;
              })()}
            </div>
          </div>

        </div>
      </main>

      {/* Modal Popup for Equipment */}
      {isInventoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsInventoryModalOpen(false)}></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            <button onClick={() => setIsInventoryModalOpen(false)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex flex-col items-center mb-3 border-b-2 border-[#1e1712] pb-2">
               <h2 className="text-sm font-black text-[#d6c7b3] tracking-widest uppercase font-mono">EQUIPMENT</h2>
               <span className="text-[10px] font-bold text-[#867666] tracking-widest">{activeChar.toUpperCase()}</span>
            </div>
            
            <div className="grid grid-cols-3 gap-2 w-full place-items-center">
               {(() => {
                 const slots: (import('../shared/api').EquipmentSlot | null)[] = [
                   'casco', 'collar', 'aretes', 
                   'arma_principal', 'armadura', 'arma_secundaria', 
                   'guantes', 'anillo', 'brazalete', 
                   null, 'botas', null
                 ];
                 const slotMap: Record<import('../shared/api').EquipmentSlot, string> = {
                   casco: '🪖', collar: '📿', guantes: '🧤', arma_principal: '🗡️', armadura: '👕',
                   arma_secundaria: '🛡️', anillo: '💍', brazalete: '💎', aretes: '📿', botas: '👟',
                 };
                 const rarityColors = { 
                    common: 'border-[#3f3f3f] bg-[#2a2a2a]', 
                    uncommon: 'border-[#387a38] bg-[#1a3d1a]',
                    rare: 'border-[#385b8c] bg-[#172740]',
                    epic: 'border-[#6c3b8c] bg-[#2d1740]',
                    legendary: 'border-[#a87b32] bg-[#4a3512]',
                 };
                 const equipped = save[activeChar].equipped || {};

                 return slots.map((slotKey, i) => {
                   if (!slotKey) return <div key={`empty-${i}`} className="w-16 h-16"></div>;
                   
                   const item = equipped[slotKey];
                   if (!item) {
                      return (
                         <div key={slotKey} className="aspect-square w-16 h-16 border-[2px] border-[#1e1712] bg-[#1a1714] shadow-inner flex flex-col items-center justify-center opacity-40">
                            <span className="text-2xl drop-shadow-md">{slotMap[slotKey]}</span>
                         </div>
                      );
                   }
                   return (
                      <div 
                         key={slotKey} 
                         onClick={() => setItemDetailsPopup({ item, context: 'equipment' })} 
                         className={`aspect-square w-16 h-16 border-[2px] cursor-pointer hover:brightness-125 relative flex items-center justify-center transition-all ${rarityColors[item.rarity]}`}
                      >
                         <img src={getItemIconUrl(item)} alt={item.name} className="w-[80%] h-[80%] object-contain drop-shadow-md pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                      </div>
                   );
                 });
               })()}
            </div>
          </div>
        </div>
      )}

      {/* Modal Popup for Map Navigation */}
      {isMapModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsMapModalOpen(false)}></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            <button onClick={() => setIsMapModalOpen(false)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex flex-col items-center mb-4 border-b-2 border-[#1e1712] pb-2">
               <h2 className="text-sm font-black text-[#d6c7b3] tracking-widest uppercase font-mono">MAP</h2>
               <span className="text-[10px] font-bold text-[#867666] tracking-widest">SELECT A STAGE</span>
            </div>
            
            <div className="grid grid-cols-5 gap-2 w-full place-items-center mb-2">
               {Array.from({ length: 10 }).map((_, i) => {
                 const stageNum = i + 1;
                 const isUnlocked = stageNum <= (save.maxStage || 1);
                 const isActive = stageNum === save.stage;
                 return (
                   <button
                     key={stageNum}
                     onClick={() => {
                        if (isUnlocked && !isActive) {
                           setStage(stageNum);
                           setIsMapModalOpen(false);
                        }
                     }}
                     disabled={!isUnlocked}
                     className={`aspect-square w-12 flex flex-col items-center justify-center rounded border-[2px] shadow-inner font-mono font-black transition-all ${
                        isActive ? 'border-amber-500 bg-amber-900/50 text-amber-300 scale-110 shadow-[0_0_10px_rgba(245,158,11,0.5)]' :
                        isUnlocked ? 'border-[#385b8c] bg-[#172740] text-blue-300 hover:brightness-125 cursor-pointer' :
                        'border-[#1e1712] bg-[#1a1714] text-[#867666] opacity-50 cursor-not-allowed'
                     }`}
                   >
                     {isUnlocked ? stageNum : '🔒'}
                   </button>
                 );
               })}
            </div>
            <div className="text-center mt-2 border-t border-[#1e1712] pt-2">
               <span className="text-[9px] text-[#867666] uppercase tracking-wider font-bold">
                 Max Progress: Stage {save.maxStage || 1}
               </span>
            </div>
          </div>
        </div>
      )}

      {/* Modal Popup for Hero Stats & Upgrades */}
      {isHeroModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsHeroModalOpen(false)}></div>
          <div className="relative w-full max-w-4xl rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200 h-auto max-h-[90vh]">
            <button onClick={() => setIsHeroModalOpen(false)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>

            <div className="flex flex-col flex-1 overflow-y-auto custom-scrollbar pr-1 min-h-0">
            {/* Active Hero stats card */}
            <div className="flex flex-col w-full min-h-0 flex-1">
                {/* Mobile Tabs */}
                <div className="flex md:hidden gap-1 md:gap-2 mb-2 w-full bg-slate-900/50 p-1 rounded-xl border border-slate-800 shrink-0">
                  <button onClick={() => setMobileHeroTab('stats')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileHeroTab === 'stats' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400'}`}>Stats</button>
                  <button onClick={() => setMobileHeroTab('skills')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileHeroTab === 'skills' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400'}`}>Skills</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-6 w-full flex-1 min-h-0">
                  {/* LEFT COLUMN: Stats and Info */}
                  <div className={`flex-col gap-2 md:gap-4 border border-slate-800 bg-slate-900/40 p-3 md:p-5 rounded-2xl shadow-inner ${mobileHeroTab === 'stats' ? 'flex' : 'hidden'} md:flex`}>
                    {/* Profile Header Removed */}



                {/* Level and XP Progress Section */}
                <div className="rounded-xl border border-slate-900/60 bg-slate-900/40 p-3.5 flex flex-col gap-3">
                  {/* Level Bar */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>Level Progress</span>
                      <span className="text-amber-400 font-mono">
                        {activeChar === 'aventurero' ? `${activeCharData.level} / 5 (Ascension)` : `${activeCharData.level} / 20`}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-950 rounded-full border border-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-amber-500 rounded-full transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (activeCharData.level / (activeChar === 'aventurero' ? 5 : 20)) * 100)}%`
                        }}
                      />
                    </div>
                  </div>

                  {/* XP Bar */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-[10px] text-slate-500 font-bold font-mono">
                      <span>Experience Points</span>
                      <span>
                        {activeCharData.xp || 0} / {Math.round(100 * Math.pow(1.3, activeCharData.level - 1))}
                      </span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-950 rounded-full border border-slate-900 overflow-hidden">
                      <div
                        className="h-full bg-purple-500 rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(
                            100,
                            ((activeCharData.xp || 0) / Math.round(100 * Math.pow(1.3, activeCharData.level - 1))) * 100
                          )}%`
                        }}
                      />
                    </div>
                  </div>
                </div>

                {/* Character Stat Summary (Read-Only) */}
                {(() => {
                  const effectiveStats = getEffectiveStats(activeCharData);
                  const hpBonus = effectiveStats.maxHp - activeCharData.maxHp;
                  const atkBonus = effectiveStats.atk - activeCharData.atk;
                  const defBonus = effectiveStats.def - activeCharData.def;
                  const speedBonus = Number((effectiveStats.attackSpeed - activeCharData.attackSpeed).toFixed(2));
                  return (
                    <div className="rounded-xl border border-slate-900 bg-slate-950 p-3 mt-1 grid grid-cols-2 gap-3 text-center">
                      <div className="bg-slate-900/40 p-2 rounded-lg border border-slate-800/50">
                        <div className="text-[23px] text-slate-500 font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                          <span className="text-2xl">❤️</span> HP
                        </div>
                        <div className="text-[26px] font-black text-slate-200 font-mono leading-none flex items-center justify-center flex-wrap gap-x-1">
                          <span>{effectiveStats.maxHp}</span>
                          {hpBonus > 0 && <span className="text-[23px] text-emerald-400 font-bold">+{hpBonus}</span>}
                        </div>
                      </div>
                      <div className="bg-slate-900/40 p-2 rounded-lg border border-slate-800/50">
                        <div className="text-[23px] text-slate-500 font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                          <span className="text-2xl">⚔️</span> ATK
                        </div>
                        <div className="text-[26px] font-black text-slate-200 font-mono leading-none flex items-center justify-center flex-wrap gap-x-1">
                          <span>{effectiveStats.atk}</span>
                          {atkBonus > 0 && <span className="text-[23px] text-emerald-400 font-bold">+{atkBonus}</span>}
                        </div>
                      </div>
                      <div className="bg-slate-900/40 p-2 rounded-lg border border-slate-800/50">
                        <div className="text-[23px] text-slate-500 font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                          <span className="text-2xl">🛡️</span> DEF
                        </div>
                        <div className="text-[26px] font-black text-slate-200 font-mono leading-none flex items-center justify-center flex-wrap gap-x-1">
                          <span>{effectiveStats.def}</span>
                          {defBonus > 0 && <span className="text-[23px] text-emerald-400 font-bold">+{defBonus}</span>}
                        </div>
                      </div>
                      <div className="bg-slate-900/40 p-2 rounded-lg border border-slate-800/50">
                        <div className="text-[23px] text-slate-500 font-bold uppercase tracking-wider mb-1 flex items-center justify-center gap-1">
                          <span className="text-2xl">⚡</span> SPD
                        </div>
                        <div className="text-[26px] font-black text-slate-200 font-mono leading-none flex items-center justify-center flex-wrap gap-x-1">
                          <span>{effectiveStats.attackSpeed}</span>
                          {speedBonus > 0 && <span className="text-[23px] text-emerald-400 font-bold">+{speedBonus}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })()}


                </div>

                {/* RIGHT COLUMN: Class Skills */}
                <div className={`flex-col gap-2 md:gap-4 border border-slate-800 bg-slate-900/40 p-3 md:p-5 rounded-2xl shadow-inner ${mobileHeroTab === 'skills' ? 'flex' : 'hidden'} md:flex`}>
                  {/* Class Skills Header Removed */}

                  <div className="grid gap-2 mb-2">
                    {(CLASS_SKILLS[activeChar] || []).map(skill => {
                      const currentLevel = getSkillLevel(activeCharData, skill.id);
                      const isMaxed = currentLevel >= skill.maxLevel;
                      const isUnlocked = activeCharData.level >= skill.unlockedAtLevel;
                      const upgradeCost = getSkillUpgradeCost(skill, currentLevel);
                      const canAfford = save.gold >= upgradeCost;

                      return (
                        <div key={skill.id} className="rounded-xl border border-slate-900 bg-slate-950/60 p-3 flex gap-3 relative overflow-hidden">
                          {!isUnlocked && (
                            <div className="absolute inset-0 bg-slate-950/80 backdrop-blur-[1px] z-10 flex items-center justify-center">
                              <div className="text-center">
                                <span className="text-3xl mb-1 block">🔒</span>
                                <span className="text-[20px] font-bold text-slate-400">Unlocks at level {skill.unlockedAtLevel}</span>
                              </div>
                            </div>
                          )}

                          <div className="flex-1 flex flex-col justify-center">
                            <div className="flex justify-between items-baseline mb-1">
                              <h4 className="text-2xl font-bold text-slate-200">{skill.name}</h4>
                              <span className="text-[20px] font-mono font-bold text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">Lv {currentLevel}/{skill.maxLevel}</span>
                            </div>
                            <p className="text-[20px] text-slate-400 leading-tight mb-2">{skill.description} <span className="text-emerald-400 ml-1 font-bold">{skill.perLevelEffect}</span></p>
                            <button
                              onClick={() => unlockSkill(activeChar, skill.id)}
                              disabled={!canAfford || isMaxed || !isUnlocked}
                              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-[20px] py-1.5 rounded-lg cursor-pointer disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 active:scale-98"
                            >
                              <span>{currentLevel === 0 ? 'Unlock' : isMaxed ? 'Max Level' : 'Upgrade'}</span>
                              {!isMaxed && <span className="font-mono font-extrabold border-l border-slate-950/20 pl-1.5 flex items-center gap-1"><img src="/UI/GoldIcon.png" alt="Gold" className="h-6 w-auto inline-block" style={{ imageRendering: 'pixelated' }} /> {upgradeCost.toLocaleString()}</span>}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </div>
      )}

      {/* Offline Progress Modal */}
      {offlineProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            {/* Modal Header */}
            <div className="relative flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 shadow-lg shadow-amber-500/20 mb-4">
                <img src="/UI/GoldIcon.png" alt="Gold" className="h-10 w-auto" style={{ imageRendering: 'pixelated' }} />
              </div>
              <h2 className="font-extrabold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-200 uppercase tracking-wider">
                Rewards!
              </h2>
              <p className="mt-1 text-xs text-slate-400 font-semibold uppercase tracking-widest">
                While you were away
              </p>
            </div>

            {/* Details Panel */}
            <div className="relative mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-4 backdrop-blur-md">
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Time away</span>
                <span className="text-xs sm:text-sm font-bold text-slate-200">
                  {formatOfflineTime(offlineProgress.seconds)}
                </span>
              </div>
              
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Gold generated</span>
                <span className="text-sm sm:text-lg font-black text-amber-400 flex items-center gap-1.5 drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]">
                  +{offlineProgress.gold?.toLocaleString() || 0} <img src="/UI/GoldIcon.png" alt="Gold" className="h-5 w-auto" style={{ imageRendering: 'pixelated' }} />
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Exp gained</span>
                <span className="text-sm sm:text-lg font-black text-purple-400 flex items-center gap-1.5 drop-shadow-[0_0_8px_rgba(168,85,247,0.3)]">
                  +{offlineProgress.xp?.toLocaleString() || 0} XP
                </span>
              </div>

              {!!offlineProgress.levels && offlineProgress.levels > 0 && (
                <div className="flex justify-between items-center py-2 border-b border-slate-900">
                  <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Level up</span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-400 flex items-center gap-1.5 animate-pulse">
                    +{offlineProgress.levels} Levels! ⬆️
                  </span>
                </div>
              )}

              {offlineProgress.items && offlineProgress.items.length > 0 && (
                <div className="flex justify-between items-start py-2 flex-col">
                  <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase mb-2">Chests obtained ({offlineProgress.items.length})</span>
                  <div className="flex gap-2 overflow-x-auto w-full pb-2 snap-x">
                    {offlineProgress.items.map((item, idx) => {
                       const rarityColors = { 
                        common: 'border-slate-700 bg-slate-900/80 text-slate-400', 
                        uncommon: 'border-green-500 bg-green-950/20 text-green-400',
                        rare: 'border-blue-500 bg-blue-950/20 text-blue-400',
                        epic: 'border-purple-500 bg-purple-950/20 text-purple-400',
                        legendary: 'border-amber-500 bg-amber-950/20 text-amber-400 shadow-md shadow-amber-500/10'
                      };
                      return (
                        <div key={idx} className={`shrink-0 flex items-center justify-center h-10 w-10 sm:h-12 sm:w-12 rounded-lg border text-xl sm:text-2xl snap-center ${rarityColors[item.rarity]}`} title={item.name}>
                          📦
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="relative mt-6 flex justify-center">
              <button
                onClick={clearOfflineProgress}
                className="w-full py-3 px-6 cursor-pointer rounded-xl font-bold text-sm tracking-wide bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 shadow-lg shadow-amber-500/20 active:scale-95 transition-all duration-200"
              >
                Claim
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Market Modal */}
      {isMarketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsMarketModalOpen(false)}></div>
          <div className="relative w-full max-w-5xl rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200 h-auto max-h-[90vh]">
            <button onClick={() => setIsMarketModalOpen(false)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex items-center gap-3 mb-4 shrink-0">
              <span className="text-3xl">⚖️</span>
              <div>
                <h2 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">
                  MARKET
                </h2>
                <div className="flex gap-2 mt-1">
                  <button 
                    onClick={() => setMarketTab('vender')}
                    className={`text-[16px] font-bold px-3 py-1 rounded-md transition-colors ${marketTab === 'vender' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                  >Sell</button>
                  <button 
                    onClick={() => setMarketTab('comprar')}
                    className={`text-[16px] font-bold px-3 py-1 rounded-md transition-colors ${marketTab === 'comprar' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                  >Buy</button>
                  <button 
                    onClick={() => setMarketTab('claim')}
                    className={`relative text-[16px] font-bold px-3 py-1 rounded-md transition-colors ${marketTab === 'claim' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                  >
                    Claim
                    {save.claimableSales && save.claimableSales.length > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-rose-500"></span>
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {marketTab === 'vender' && (
              <div className="flex flex-col h-full overflow-hidden">
                <p className="text-[16px] text-slate-400 mb-2 shrink-0">Select an item from your inventory to list for sale</p>
                
                <div className="flex flex-wrap gap-2 mb-3 shrink-0 bg-slate-900/50 p-2 rounded-xl border border-slate-800">
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={sellFilterRarity} 
                    onChange={(e) => setSellFilterRarity(e.target.value)}
                  >
                    <option value="all">All Rarities</option>
                    <option value="common">Common</option>
                    <option value="uncommon">Uncommon</option>
                    <option value="rare">Rare</option>
                    <option value="epic">Epic</option>
                    <option value="legendary">Legendary</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={sellFilterClass} 
                    onChange={(e) => setSellFilterClass(e.target.value)}
                  >
                    <option value="all">All Classes</option>
                    <option value="warrior">Warrior</option>
                    <option value="archer">Archer</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={sellFilterLevel} 
                    onChange={(e) => setSellFilterLevel(e.target.value)}
                  >
                    <option value="all">All Levels</option>
                    <option value="1">Level 1+</option>
                    <option value="5">Level 5+</option>
                    <option value="10">Level 10+</option>
                    <option value="15">Level 15+</option>
                    <option value="20">Level 20</option>
                  </select>
                  <button onClick={() => setSellSortBy(prev => prev === 'default' ? 'rarity' : prev === 'rarity' ? 'level' : 'default')} className="bg-[#b0966a] border-2 border-[#6b5534] hover:brightness-110 text-[#3e2723] px-3 py-1.5 rounded-sm font-black text-[16px] cursor-pointer shadow-sm active:scale-95 uppercase ml-auto">
                    Sort: {sellSortBy === 'default' ? 'Recent' : sellSortBy === 'rarity' ? 'Rarity' : 'Level'}
                  </button>
                </div>

                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 content-start">
                  {sortItems((save.inventory || []).filter(item => !item.isListed), sellSortBy)
                    .filter(item => sellFilterRarity === 'all' || item.rarity === sellFilterRarity)
                    .filter(item => sellFilterClass === 'all' || !item.classRestriction || item.classRestriction === sellFilterClass)
                    .filter(item => sellFilterLevel === 'all' || item.itemLevel >= parseInt(sellFilterLevel))
                    .map((item, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 h-max min-h-[120px]">
                      <div className="flex flex-col xl:flex-row justify-between items-start xl:items-center gap-1 xl:gap-2 shrink-0 overflow-hidden w-full">
                        <span className="text-[16px] font-bold text-slate-300 capitalize truncate w-full xl:w-auto" title={item.slot}>{item.slot.replace('_', ' ')}</span>
                        <span className="text-[16px] text-slate-500 font-mono shrink-0">Lv.{item.itemLevel}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <img src={getItemIconUrl(item)} alt={item.name} className="w-10 h-10 shrink-0 object-contain drop-shadow-md bg-slate-950 rounded-md border border-slate-800 p-1 pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                        <p className={`font-bold text-[16px] leading-tight flex-1 min-w-0 break-words ${
                          item.rarity === 'common' ? 'text-slate-400' :
                          item.rarity === 'uncommon' ? 'text-green-400' :
                          item.rarity === 'rare' ? 'text-blue-400' :
                          item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                        }`}>
                          {item.name}
                        </p>
                      </div>
                      <button 
                        onClick={() => setSellSelectedItem(item)}
                        className="mt-auto w-full py-2 rounded-lg bg-teal-600/20 text-teal-400 border border-teal-500/30 hover:bg-teal-600 hover:text-white transition-colors text-[16px] font-bold shrink-0"
                      >
                        Sell
                      </button>
                    </div>
                  ))}
                  {(save.inventory || []).filter(item => !item.isListed).length === 0 && (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      You have no items available to sell.
                    </div>
                  )}
                </div>
              </div>
            )}

            {marketTab === 'comprar' && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex flex-wrap gap-2 mb-3 shrink-0 bg-slate-900/50 p-2 rounded-xl border border-slate-800">
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterRarity} 
                    onChange={(e) => setMarketFilterRarity(e.target.value)}
                  >
                    <option value="all">All Rarities</option>
                    <option value="common">Common</option>
                    <option value="uncommon">Uncommon</option>
                    <option value="rare">Rare</option>
                    <option value="epic">Epic</option>
                    <option value="legendary">Legendary</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterClass} 
                    onChange={(e) => setMarketFilterClass(e.target.value)}
                  >
                    <option value="all">All Classes</option>
                    <option value="warrior">Warrior</option>
                    <option value="archer">Archer</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-[16px] font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterLevel} 
                    onChange={(e) => setMarketFilterLevel(e.target.value)}
                  >
                    <option value="all">All Levels</option>
                    <option value="1">Level 1+</option>
                    <option value="5">Level 5+</option>
                    <option value="10">Level 10+</option>
                    <option value="15">Level 15+</option>
                    <option value="20">Level 20</option>
                  </select>
                  <button 
                    onClick={() => {
                      setGlobalListings([]);
                      loadMarketListings().then(setGlobalListings);
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-[16px] font-bold px-3 py-2 rounded-lg transition-colors ml-auto"
                  >
                    Refresh
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 content-start">
                  {globalListings.length === 0 ? (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      Loading items or no items for sale...
                    </div>
                  ) : (
                    globalListings
                      .filter(l => marketFilterRarity === 'all' || l.item.rarity === marketFilterRarity)
                      .filter(l => marketFilterClass === 'all' || !l.item.classRestriction || l.item.classRestriction === marketFilterClass)
                      .filter(l => marketFilterLevel === 'all' || l.item.itemLevel >= parseInt(marketFilterLevel))
                      .map((listing, idx) => (
                      <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 h-max min-h-[120px]">
                        <div className="flex justify-between items-start mb-1 gap-2 shrink-0 overflow-hidden w-full">
                          <span className="text-[16px] text-teal-400 font-bold bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-500/20 truncate min-w-0" title={`@${listing.seller}`}>@{listing.seller}</span>
                          <span className="text-[16px] text-slate-500 font-mono shrink-0">Lv.{listing.item.itemLevel}</span>
                        </div>
                        <div className="flex items-center gap-2 mb-2 shrink-0">
                          <img src={getItemIconUrl(listing.item)} alt={listing.item.name} className="w-10 h-10 shrink-0 object-contain drop-shadow-md bg-slate-950 rounded-md border border-slate-800 p-1 pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                          <p className={`font-bold text-[16px] leading-tight flex-1 min-w-0 break-words ${
                          listing.item.rarity === 'common' ? 'text-slate-400' :
                          listing.item.rarity === 'uncommon' ? 'text-green-400' :
                          listing.item.rarity === 'rare' ? 'text-blue-400' :
                          listing.item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                        }`}>
                          {listing.item.name}
                        </p>
                        </div>
                        <div className="mt-auto flex flex-col gap-1.5">
                          <div className="text-center bg-slate-950/80 rounded-lg py-1 border border-amber-500/10 flex items-center justify-center gap-1">
                            <span className="text-[16px] font-black text-amber-400 font-mono">{listing.price.toLocaleString()}</span>
                            <img src="/UI/GoldIcon.png" alt="Gold" className="w-5 h-5 object-contain" style={{ imageRendering: 'pixelated' }} />
                          </div>
                          {listing.seller === username ? (
                            <button 
                              disabled={loading}
                              onClick={async () => {
                                const success = await cancelMarketItem(listing.postId);
                                if (success) {
                                  setGlobalListings(prev => prev.filter(l => l.postId !== listing.postId));
                                }
                              }}
                              className="w-full py-2 rounded-lg bg-rose-600/20 text-rose-400 border border-rose-500/30 hover:bg-rose-600 hover:text-white transition-colors text-[16px] font-bold disabled:opacity-50"
                            >
                              Cancel
                            </button>
                          ) : (
                            <button 
                              disabled={loading || save.gold < listing.price}
                              onClick={async () => {
                                const success = await buyMarketItem(listing.postId);
                                if (success) {
                                  setGlobalListings(prev => prev.filter(l => l.postId !== listing.postId));
                                } else {
                                  console.error("This item was already bought or you don't have enough gold.");
                                  loadMarketListings().then(setGlobalListings);
                                }
                              }}
                              className="w-full py-2 rounded-lg bg-teal-600 text-white font-bold hover:bg-teal-500 transition-colors text-[16px] shadow-md disabled:opacity-50 disabled:bg-slate-800 disabled:text-slate-500"
                            >
                              Buy
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                  {globalListings.length > 0 && globalListings.filter(l => 
                    (marketFilterRarity === 'all' || l.item.rarity === marketFilterRarity) &&
                    (marketFilterClass === 'all' || !l.item.classRestriction || l.item.classRestriction === marketFilterClass) &&
                    (marketFilterLevel === 'all' || l.item.itemLevel >= parseInt(marketFilterLevel))
                  ).length === 0 && (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      No items match the selected filters.
                    </div>
                  )}
                </div>
              </div>
            )}

            {marketTab === 'claim' && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col gap-4 text-center">
                  <h3 className="text-xl font-black text-amber-400">Claim Sold Items</h3>
                  {save.claimableSales && save.claimableSales.length > 0 ? (
                    <>
                      <p className="text-slate-300">You have {save.claimableSales.length} item(s) sold!</p>
                      <div className="max-h-60 overflow-y-auto custom-scrollbar flex flex-col gap-2">
                        {save.claimableSales.map((sale, i) => (
                          <div key={i} className="bg-slate-950/50 p-2 rounded-lg border border-slate-800 flex justify-between items-center">
                            <div className="flex items-center gap-2">
                              <span className={`font-bold text-[16px] ${
                                sale.rarity === 'common' ? 'text-slate-400' :
                                sale.rarity === 'uncommon' ? 'text-green-400' :
                                sale.rarity === 'rare' ? 'text-blue-400' :
                                sale.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                              }`}>{sale.itemName}</span>
                            </div>
                            <div className="flex items-center gap-1 font-mono text-amber-400 font-bold">
                              +{sale.price.toLocaleString()} <img src="/UI/GoldIcon.png" alt="Gold" className="w-4 h-4 object-contain" style={{ imageRendering: 'pixelated' }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="mt-4 pt-4 border-t border-slate-800">
                        <button
                          disabled={loading}
                          onClick={async () => {
                            const success = await claimMarketGold();
                            if (!success) {
                              console.error("Failed to claim gold.");
                            }
                          }}
                          className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-black text-lg py-3 rounded-xl transition-colors"
                        >
                          {loading ? 'Claiming...' : `Claim All Gold (${save.claimableSales.reduce((acc, s) => acc + s.price, 0).toLocaleString()})`}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="py-12 text-slate-500">
                      No items to claim. Wait for someone to buy your listed items!
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sell Item Popup */}
      {sellSelectedItem && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm"></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            <h3 className="text-lg font-black text-white text-center mb-1">List your item for sale</h3>
            <p className="text-center text-slate-400 text-xs mb-4">Enter price in gold</p>
            
            <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 mb-4 text-center">
              <p className={`font-bold text-base ${
                    sellSelectedItem.rarity === 'common' ? 'text-slate-400' :
                    sellSelectedItem.rarity === 'uncommon' ? 'text-green-400' :
                    sellSelectedItem.rarity === 'rare' ? 'text-blue-400' :
                    sellSelectedItem.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                  }`}>{sellSelectedItem.name}</p>
            </div>

            <div className="text-center mb-6">
               <div className="text-4xl font-black text-amber-400 tracking-wider flex items-center justify-center gap-2">
                 {sellPriceInput || '0'} <img src="/UI/GoldIcon.png" alt="Gold" className="h-8 w-auto" style={{ imageRendering: 'pixelated' }} />
               </div>
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-2 mb-6">
               {[1,2,3,4,5,6,7,8,9, 'C', 0, '⌫'].map(key => (
                 <button
                   key={key}
                   onClick={() => {
                     if (key === 'C') setSellPriceInput('');
                     else if (key === '⌫') setSellPriceInput(prev => prev.slice(0, -1));
                     else {
                       if (sellPriceInput.length < 8) setSellPriceInput(prev => prev + key);
                     }
                   }}
                   className="bg-slate-800 hover:bg-slate-700 text-white font-bold text-xl py-3 rounded-xl transition-colors active:scale-95"
                 >
                   {key}
                 </button>
               ))}
            </div>

            <div className="flex flex-col gap-2">
              <p className="text-[10px] text-rose-400 text-center uppercase tracking-widest mb-1">
                ⚠️ The item will be locked while listed.
              </p>
              <button 
                disabled={loading || !sellPriceInput || parseInt(sellPriceInput) <= 0}
                onClick={async () => {
                  const price = parseInt(sellPriceInput);
                  if (price > 0) {
                    await sellItem(sellSelectedItem.id, price);
                    setSellSelectedItem(null);
                    setSellPriceInput('');
                    setIsMarketModalOpen(false); // Close modal on success
                  }
                }}
                className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-black text-sm py-3 rounded-xl transition-all shadow-md active:scale-95"
              >
                {loading ? 'Listing...' : 'List Item'}
              </button>
              <button 
                onClick={() => {
                  setSellSelectedItem(null);
                  setSellPriceInput('');
                }}
                className="w-full bg-transparent border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-sm py-3 rounded-xl transition-colors mt-2"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blacksmith Modal */}
      {isBlacksmithModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 md:p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => {
                setIsBlacksmithModalOpen(false);
                setBlacksmithSelectedItems([]);
                setForgeError(null);
              }}></div>
          <div className="relative w-full max-w-4xl rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200 h-[80vh]">
            <button
              onClick={() => {
                setIsBlacksmithModalOpen(false);
                setBlacksmithSelectedItems([]);
                setForgeError(null);
              }}
              className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10"
            >✕</button>
            <div className="flex flex-col sm:flex-row sm:items-start md:items-center justify-between gap-4 mb-6 shrink-0">
              <div className="flex items-start md:items-center gap-3 flex-1">
                <span className="text-3xl shrink-0 mt-1 md:mt-0">⚒️</span>
                <div>
                  <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-400 leading-tight">
                    FORGE
                  </h2>
                  <p className="text-sm text-slate-400 mt-1">Combine 6 items of the same rarity and level to obtain a better one (Not listed on the market)</p>
                </div>
              </div>
              <div className="flex gap-2 shrink-0 self-start sm:self-auto">
                <button onClick={handleAutofillForge} className="bg-orange-600 border-2 border-orange-400 hover:brightness-110 text-[#fcf6ea] px-3 py-1.5 rounded-sm font-black text-sm cursor-pointer shadow-sm active:scale-95 uppercase">
                  Autofill
                </button>
                <button onClick={() => setForgeSortBy(prev => prev === 'default' ? 'rarity' : prev === 'rarity' ? 'level' : 'default')} className="bg-[#b0966a] border-2 border-[#6b5534] hover:brightness-110 text-[#3e2723] px-3 py-1.5 rounded-sm font-black text-sm cursor-pointer shadow-sm active:scale-95 uppercase">
                  Sort: {forgeSortBy === 'default' ? 'Recent' : forgeSortBy === 'rarity' ? 'Rarity' : 'Level'}
                </button>
              </div>
            </div>

            {forgeError && (
              <div className="bg-rose-900/40 border border-rose-500/50 text-rose-300 text-sm font-bold p-3 rounded-md mb-4 flex items-center justify-between shrink-0">
                <span>{forgeError}</span>
                <button onClick={() => setForgeError(null)} className="text-rose-400 hover:text-white">✕</button>
              </div>
            )}

            <div className="grid grid-cols-6 gap-1 flex-1 content-start overflow-y-auto pr-1 custom-scrollbar min-h-0">
              {sortItems((save.inventory || []).filter(item => !item.isListed), forgeSortBy).map((item) => {
                const isSelected = blacksmithSelectedItems.includes(item.id);
                
                let canSelect = true;
                if (!isSelected && blacksmithSelectedItems.length >= 6) canSelect = false;
                if (!isSelected && blacksmithSelectedItems.length > 0) {
                  const firstSelected = (save.inventory || []).find(i => i.id === blacksmithSelectedItems[0]);
                  if (firstSelected && (item.rarity !== firstSelected.rarity || item.itemLevel !== firstSelected.itemLevel)) {
                    canSelect = false;
                  }
                }

                const rarityColors: any = { 
                  common: 'border-[#3f3f3f] bg-[#2a2a2a]', 
                  uncommon: 'border-[#387a38] bg-[#1a3d1a]',
                  rare: 'border-[#385b8c] bg-[#172740]',
                  epic: 'border-[#6c3b8c] bg-[#2d1740]',
                  legendary: 'border-[#a87b32] bg-[#4a3512]',
                };
                
                const slotMap: Record<string, string> = {
                  casco: '🪖', collar: '📿', guantes: '🧤', arma_principal: '🗡️', armadura: '👕',
                  arma_secundaria: '🛡️', anillo: '💍', brazalete: '💎', aretes: '📿', botas: '👟',
                };
                
                const equippedItem = save[activeChar].equipped?.[item.slot];
                const itemScore = (item.stats || []).reduce((acc, s) => acc + s.value, 0);
                const equippedScore = equippedItem ? (equippedItem.stats || []).reduce((acc, s) => acc + s.value, 0) : 0;
                const isImprovement = itemScore > equippedScore;
                const isDowngrade = itemScore < equippedScore;
                const isEqual = itemScore === equippedScore && itemScore > 0;

                return (
                  <div
                    key={item.id}
                    onClick={() => setItemDetailsPopup({ item, context: 'forge' })}
                    className={`aspect-square border-[2px] cursor-pointer hover:brightness-125 relative flex items-center justify-center transition-all ${
                      isSelected ? 'border-orange-500 bg-orange-950/40 scale-105 shadow-[0_0_8px_rgba(249,115,22,0.6)] z-10' : 
                      (!canSelect ? 'opacity-30 border-[#1e1712] bg-[#1a1714] cursor-not-allowed' : `${rarityColors[item.rarity]}`)
                    }`}
                  >
                    <img src={getItemIconUrl(item)} alt={item.name} className="w-[80%] h-[80%] object-contain drop-shadow-md pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                    {isSelected ? (
                      <span className="absolute -top-1 -right-1 text-[10px] drop-shadow-[0_0_2px_#000]">✅</span>
                    ) : (
                      <>
                         {isImprovement && <span className="absolute -top-1 -right-1 text-[10px] text-green-400 drop-shadow-[0_0_2px_#000] animate-bounce">⬆</span>}
                         {isDowngrade && <span className="absolute -top-1 -right-1 text-[10px] text-red-400 drop-shadow-[0_0_2px_#000]">⬇</span>}
                         {isEqual && <span className="absolute -top-1 -right-1 text-[10px] text-yellow-400 drop-shadow-[0_0_2px_#000]">=</span>}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-sm font-bold text-slate-300">
                Selected: <span className={blacksmithSelectedItems.length === 6 ? 'text-green-400' : 'text-orange-400'}>{blacksmithSelectedItems.length}</span> / 6
              </span>
              <button
                disabled={blacksmithSelectedItems.length !== 6}
                onClick={() => {
                  const newItem = forgeItems(blacksmithSelectedItems);
                  if (newItem) {
                    setForgedItemPopup(newItem);
                  }
                  setBlacksmithSelectedItems([]);
                  setIsBlacksmithModalOpen(false);
                }}
                className="bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-black px-6 py-3 rounded-xl shadow-lg transition-transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
              >
                FORGE ⚒️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forged Item Popup */}
      {forgedItemPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setForgedItemPopup(null)}></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            <button onClick={() => setForgedItemPopup(null)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex flex-col items-center mb-4 border-b-2 border-[#1e1712] pb-2">
               <h2 className="text-sm font-black text-[#d6c7b3] tracking-widest uppercase font-mono">SUCCESSFUL FORGE</h2>
               <span className="text-[10px] font-bold text-[#867666] tracking-widest text-center animate-pulse">NEW EQUIPMENT OBTAINED!</span>
            </div>
              <p className="text-xs font-semibold text-orange-400/80 mb-6 uppercase tracking-widest">New equipment obtained</p>
              
              <div className={`p-4 rounded-xl border mb-6 text-left ${
                forgedItemPopup.rarity === 'common' ? 'bg-slate-800/80 border-slate-600' :
                forgedItemPopup.rarity === 'uncommon' ? 'bg-green-900/40 border-green-500/50' :
                forgedItemPopup.rarity === 'rare' ? 'bg-blue-900/40 border-blue-500/50' :
                forgedItemPopup.rarity === 'epic' ? 'bg-purple-900/40 border-purple-500/50' :
                'bg-amber-900/40 border-amber-500/50'
              }`}>
                <div className="flex items-center gap-3 mb-3 border-b border-white/10 pb-3">
                  <img src={getItemIconUrl(forgedItemPopup)} alt={forgedItemPopup.name} className="w-12 h-12 object-contain drop-shadow-md pointer-events-none" style={{ imageRendering: 'pixelated' }} />
                  <div>
                    <h3 className="font-bold text-white leading-tight">{forgedItemPopup.name}</h3>
                    <p className={`text-[10px] uppercase font-black tracking-wider ${
                      forgedItemPopup.rarity === 'common' ? 'text-slate-400' :
                      forgedItemPopup.rarity === 'uncommon' ? 'text-green-400' :
                      forgedItemPopup.rarity === 'rare' ? 'text-blue-400' :
                      forgedItemPopup.rarity === 'epic' ? 'text-purple-400' :
                      'text-amber-400'
                    }`}>
                      {forgedItemPopup.rarity === 'legendary' ? 'Legendary' :
                       forgedItemPopup.rarity === 'epic' ? 'Epic' :
                       forgedItemPopup.rarity === 'rare' ? 'Rare' :
                       forgedItemPopup.rarity === 'uncommon' ? 'Uncommon' : 'Common'} • Lv {forgedItemPopup.itemLevel}
                    </p>
                  </div>
                </div>
                
                <div className="space-y-1.5">
                  {forgedItemPopup.stats.map((stat, i) => (
                    <div key={i} className="flex justify-between text-xs">
                      <span className="text-slate-400 font-semibold uppercase">{stat.type}</span>
                      <span className={`font-mono font-bold ${
                        stat.type === 'atk' ? 'text-rose-400' :
                        stat.type === 'def' ? 'text-blue-400' :
                        'text-emerald-400'
                      }`}>+{stat.value}</span>
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => setForgedItemPopup(null)}
                className="w-full bg-orange-600 hover:bg-orange-500 text-white font-black py-3 rounded-xl transition-all active:scale-95 shadow-md"
              >
                Continue
              </button>
          </div>
        </div>
      )}

      {/* ITEM DETAILS POPUP */}
      {itemDetailsPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setItemDetailsPopup(null)}></div>
          <div className="relative w-full max-w-xs rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-3 animate-in zoom-in-95 duration-200">
            <button onClick={() => setItemDetailsPopup(null)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex items-center gap-3 border-b-2 border-[#1e1712] pb-3 mb-3">
               <div className={`w-14 h-14 border-[2px] flex items-center justify-center text-3xl shrink-0 ${
                  itemDetailsPopup.item.rarity === 'common' ? 'border-[#3f3f3f] bg-[#2a2a2a]' :
                  itemDetailsPopup.item.rarity === 'uncommon' ? 'border-[#387a38] bg-[#1a3d1a]' :
                  itemDetailsPopup.item.rarity === 'rare' ? 'border-[#385b8c] bg-[#172740]' :
                  itemDetailsPopup.item.rarity === 'epic' ? 'border-[#6c3b8c] bg-[#2d1740]' :
                  'border-[#a87b32] bg-[#4a3512]'
               }`}>
                 <img src={getItemIconUrl(itemDetailsPopup.item)} alt={itemDetailsPopup.item.name} className="w-[80%] h-[80%] object-contain drop-shadow-md pointer-events-none" style={{ imageRendering: 'pixelated' }} />
               </div>
               <div>
                  <h3 className="font-bold text-[#d6c7b3] leading-tight text-sm uppercase">{itemDetailsPopup.item.name}</h3>
                  <p className={`text-[10px] uppercase font-black tracking-wider ${
                    itemDetailsPopup.item.rarity === 'common' ? 'text-slate-400' :
                    itemDetailsPopup.item.rarity === 'uncommon' ? 'text-green-400' :
                    itemDetailsPopup.item.rarity === 'rare' ? 'text-blue-400' :
                    itemDetailsPopup.item.rarity === 'epic' ? 'text-purple-400' :
                    'text-amber-400'
                  }`}>
                    {itemDetailsPopup.item.rarity} • Lv {itemDetailsPopup.item.itemLevel}
                  </p>
               </div>
            </div>
            
            <div className="space-y-1 mb-4">
               {itemDetailsPopup.item.stats.map((stat, i) => (
                  <div key={i} className="flex justify-between items-center bg-[#1a1714] border border-[#1e1712] px-2 py-1 rounded-sm">
                     <span className="text-[#867666] font-bold text-[10px] uppercase tracking-wider">{stat.type}</span>
                     <span className={`font-mono text-xs font-black ${
                        stat.type === 'atk' ? 'text-rose-400' :
                        stat.type === 'def' ? 'text-blue-400' :
                        'text-emerald-400'
                     }`}>+{stat.value}</span>
                  </div>
               ))}
            </div>

            <div className="flex gap-2">
               {itemDetailsPopup.context === 'forge' ? (
                  <button 
                     onClick={() => { 
                        const isSelected = blacksmithSelectedItems.includes(itemDetailsPopup.item.id);
                        if (isSelected) {
                          setBlacksmithSelectedItems(prev => prev.filter(id => id !== itemDetailsPopup.item.id));
                        } else {
                          if (blacksmithSelectedItems.length < 6) {
                            if (blacksmithSelectedItems.length === 0) {
                              setBlacksmithSelectedItems([itemDetailsPopup.item.id]);
                            } else {
                              const firstSelected = (save.inventory || []).find(i => i.id === blacksmithSelectedItems[0]);
                              if (firstSelected && itemDetailsPopup.item.rarity === firstSelected.rarity && itemDetailsPopup.item.itemLevel === firstSelected.itemLevel) {
                                setBlacksmithSelectedItems(prev => [...prev, itemDetailsPopup.item.id]);
                              } else {
                                alert("All items must be of the same rarity and level to forge.");
                              }
                            }
                          } else {
                            alert("You have already selected 6 items.");
                          }
                        }
                        setItemDetailsPopup(null); 
                     }}
                     className={`flex-1 border-[3px] border-[#29221a] ${blacksmithSelectedItems.includes(itemDetailsPopup.item.id) ? 'bg-rose-700 hover:bg-rose-600' : 'bg-orange-700 hover:bg-orange-600'} text-white font-black py-2 rounded-sm transition-all active:scale-95 shadow-md text-[10px] uppercase cursor-pointer`}
                  >
                     {blacksmithSelectedItems.includes(itemDetailsPopup.item.id) ? 'Deselect' : 'Select for Forge'}
                  </button>
               ) : itemDetailsPopup.context === 'inventory' ? (
                  <button 
                     onClick={() => { 
                        equipItem(itemDetailsPopup.item.id); 
                        setItemDetailsPopup(null); 
                     }}
                     className="flex-1 border-[3px] border-[#29221a] bg-emerald-700 hover:bg-emerald-600 text-white font-black py-2 rounded-sm transition-all active:scale-95 shadow-md text-xs uppercase cursor-pointer"
                  >
                     Equip
                  </button>
               ) : (
                  <button 
                     onClick={() => { 
                        unequipItem(itemDetailsPopup.item.slot); 
                        setItemDetailsPopup(null); 
                     }}
                     className="flex-1 border-[3px] border-[#29221a] bg-rose-700 hover:bg-rose-600 text-white font-black py-2 rounded-sm transition-all active:scale-95 shadow-md text-xs uppercase cursor-pointer"
                  >
                     Unequip
                  </button>
               )}
            </div>
          </div>
        </div>
      )}

      {/* MODERATOR MODAL */}
      {isModModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsModModalOpen(false)}></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-4 animate-in zoom-in-95 duration-200">
            <button onClick={() => setIsModModalOpen(false)} className="absolute -top-3 -right-3 rounded-full border-[2px] border-[#382b22] bg-[#423224] w-8 h-8 flex items-center justify-center text-[#d6c7b3] font-black cursor-pointer hover:bg-rose-700 hover:text-white transition-colors z-10">✕</button>
            <div className="flex flex-col items-center mb-4 border-b-2 border-[#1e1712] pb-2">
               <h2 className="text-sm font-black text-[#d6c7b3] tracking-widest uppercase font-mono">MOD PANEL</h2>
               <span className="text-[10px] font-bold text-[#867666] tracking-widest text-center">CHEAT OPTIONS</span>
            </div>
            
            <div className="flex flex-col gap-3">
              <button onClick={() => { resetSave(); setIsModModalOpen(false); }} className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                Reset Save
              </button>
              <button onClick={() => { cheatLevel4(); setIsModModalOpen(false); }} className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                Adventurer Lv 4
              </button>
              <button onClick={() => { setTriggerInstaKill(prev => prev + 1); setIsModModalOpen(false); }} className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                Insta Kill Enemy
              </button>
              <button onClick={() => { 
                setSave({ ...save, stageProgress: 8 }); 
                setTimeout(() => setTriggerInstaKill(prev => prev + 1), 50); 
                setIsModModalOpen(false); 
              }} className="bg-red-800 hover:bg-red-700 text-white font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                Spawn Boss Bat
              </button>
              <button onClick={() => { giveModChest(); setIsModModalOpen(false); }} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                Give Chest 📦
              </button>
              <button 
                onClick={async () => {
                  if (confirmClearMarket) {
                    await adminClearMarket();
                    setConfirmClearMarket(false);
                  } else {
                    setConfirmClearMarket(true);
                    setTimeout(() => setConfirmClearMarket(false), 3000);
                  }
                }}
                className={`text-white font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md ${confirmClearMarket ? 'bg-orange-800' : 'bg-orange-600 hover:bg-orange-500'}`}
              >
                {confirmClearMarket ? "CLICK TO CONFIRM CLEAR" : "CLEAR MARKET"}
              </button>
              <button 
                onClick={async () => {
                  if (confirmWipeData) {
                    await adminWipeData();
                    setConfirmWipeData(false);
                    setIsModModalOpen(false);
                  } else {
                    setConfirmWipeData(true);
                    setTimeout(() => setConfirmWipeData(false), 3000);
                  }
                }}
                className={`text-white font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md ${confirmWipeData ? 'bg-red-800' : 'bg-red-600 hover:bg-red-500'}`}
              >
                {confirmWipeData ? "CLICK TO CONFIRM WIPE" : "WIPE ALL DATA"}
              </button>
              <button onClick={() => setSave({ ...save, gold: save.gold + 1000 })} className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-extrabold py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                +1000 Gold
              </button>
            </div>
          </div>
        </div>
      )}

      {/* OFFLINE PROGRESS MODAL */}
      {offlineProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm"></div>
          <div className="relative w-full max-w-sm rounded-md border-[4px] border-[#382b22] bg-[#282723] shadow-2xl flex flex-col p-5 animate-in zoom-in-95 duration-200">
            <div className="flex flex-col items-center mb-5 border-b-2 border-[#1e1712] pb-3">
               <span className="text-4xl mb-2 drop-shadow-md">🌙</span>
               <h2 className="text-lg font-black text-[#d6c7b3] tracking-widest uppercase font-mono">Welcome Back!</h2>
               <span className="text-xs font-bold text-[#867666] tracking-widest text-center mt-1">You were away for {formatOfflineTime(offlineProgress.seconds)}</span>
            </div>
            
            <div className="flex flex-col gap-3 mb-6">
               <div className="bg-[#1a1714] border border-[#1e1712] rounded-md p-3 flex flex-col items-center shadow-inner">
                  <span className="text-[#867666] font-bold text-[10px] uppercase tracking-wider mb-1">Gold Earned</span>
                  <span className="font-mono text-xl font-black text-amber-400 flex items-center gap-1.5">
                     +{offlineProgress.gold?.toLocaleString() || 0}
                     <img src="/UI/GoldIcon.png" alt="Gold" className="h-4 w-auto" style={{ imageRendering: 'pixelated' }} />
                  </span>
               </div>
               <div className="bg-[#1a1714] border border-[#1e1712] rounded-md p-3 flex flex-col items-center shadow-inner">
                  <span className="text-[#867666] font-bold text-[10px] uppercase tracking-wider mb-1">XP Gained</span>
                  <span className="font-mono text-xl font-black text-blue-400 flex items-center gap-1.5">
                     +{offlineProgress.xp?.toLocaleString() || 0} XP
                  </span>
                  {offlineProgress.levels && offlineProgress.levels > 0 && (
                     <span className="text-green-400 text-xs font-bold mt-1">Level UP! (+{offlineProgress.levels})</span>
                  )}
               </div>
               
               {offlineProgress.items && offlineProgress.items.length > 0 && (
                  <div className="bg-[#1a1714] border border-[#1e1712] rounded-md p-3 flex flex-col items-center shadow-inner mt-2">
                     <span className="text-[#867666] font-bold text-[10px] uppercase tracking-wider mb-2">Items Found</span>
                     <div className="flex flex-wrap justify-center gap-2">
                        {offlineProgress.items.map((item, idx) => (
                           <div key={idx} className="w-10 h-10 border border-slate-700 bg-slate-900 rounded p-1 flex items-center justify-center relative group">
                              <img src={getItemIconUrl(item)} alt={item.name} className="w-full h-full object-contain" style={{ imageRendering: 'pixelated' }} />
                              <div className="absolute bottom-full mb-2 hidden group-hover:block w-max bg-black text-white text-[10px] p-1 rounded z-10">
                                {item.name} (Lv.{item.itemLevel})
                              </div>
                           </div>
                        ))}
                     </div>
                  </div>
               )}
            </div>

            <button 
               onClick={clearOfflineProgress}
               className="w-full border-[3px] border-[#29221a] bg-teal-700 hover:bg-teal-600 text-white font-black py-3 rounded-sm transition-all active:scale-95 shadow-md text-sm uppercase cursor-pointer"
            >
               Claim Rewards
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

const formatOfflineTime = (totalSeconds: number) => {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0) parts.push(`${minutes}m`);
  if (seconds > 0 && days === 0) parts.push(`${seconds}s`);

  return parts.join(' ') || '0s';
};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
