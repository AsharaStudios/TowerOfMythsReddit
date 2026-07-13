import './index.css';

import { StrictMode, useState, useCallback, useRef, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { useGameState } from './hooks/useGameState';
import { IdleGame } from './components/IdleGame';
import { CLASS_SKILLS, getEffectiveStats, getSkillLevel, getSkillUpgradeCost } from '../shared/api';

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
  const [blacksmithSelectedItems, setBlacksmithSelectedItems] = useState<string[]>([]);
  const [sellSelectedItem, setSellSelectedItem] = useState<import('../shared/api').EquipmentItem | null>(null);
  const [sellPriceInput, setSellPriceInput] = useState<string>('');
  const [forgedItemPopup, setForgedItemPopup] = useState<import('../shared/api').EquipmentItem | null>(null);
  const [marketTab, setMarketTab] = useState<'vender' | 'comprar'>('vender');
  const [globalListings, setGlobalListings] = useState<(import('../shared/api').MarketPostData & { postId: string })[]>([]);
  const [marketFilterRarity, setMarketFilterRarity] = useState<string>('all');
  const [marketFilterLevel, setMarketFilterLevel] = useState<string>('all');
  const [marketFilterClass, setMarketFilterClass] = useState<string>('all');
  const [inventoryPage, setInventoryPage] = useState<number>(0);
  const [mobileHeroTab, setMobileHeroTab] = useState<'stats' | 'skills'>('stats');

  useEffect(() => {
    if (isMarketModalOpen && marketTab === 'comprar') {
      loadMarketListings().then(setGlobalListings);
    }
  }, [isMarketModalOpen, marketTab, loadMarketListings]);
  const [mobileInvTab, setMobileInvTab] = useState<'equipped' | 'backpack'>('equipped');
  const [triggerInstaKill, setTriggerInstaKill] = useState<number>(0);
  const activeChar = save.activeChar;
  const activeCharData = save[activeChar];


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

  const handlePromotion = (newClass: 'lanzero' | 'arquera') => {
    const currentAventureroLevel = save.aventurero.level;
    const baseStats = {
      lanzero: { maxHp: 180, atk: 16, def: 15, attackSpeed: 0.6 },
      arquera: { maxHp: 80, atk: 24, def: 5, attackSpeed: 0.8 },
    };

    const chosenBase = baseStats[newClass];
    const scaleFactor = Math.pow(1.05, currentAventureroLevel - 1);

    const scaledChar = {
      level: currentAventureroLevel,
      maxHp: Math.round(chosenBase.maxHp * scaleFactor),
      atk: Math.round(chosenBase.atk * scaleFactor),
      def: Math.round(chosenBase.def * scaleFactor),
      attackSpeed: chosenBase.attackSpeed,
    };

    const updatedSave = {
      ...save,
      activeChar: newClass,
      [newClass]: scaledChar,
    };

    setSave(updatedSave);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-950 text-white">
        <div className="h-16 w-16 animate-spin rounded-full border-4 border-purple-500 border-t-transparent shadow-lg shadow-purple-500/20"></div>
        <p className="mt-4 font-semibold text-purple-300 animate-pulse tracking-widest uppercase text-sm">
          Cargando Aventura...
        </p>
      </div>
    );
  }

  // Descriptions of character specialties
  const charDetails = {
    aventurero: {
      name: 'Aventurero',
      colorClass: 'text-emerald-400',
      bgColorClass: 'bg-emerald-500/10 border-emerald-500/20',
      badgeColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
      desc: 'Héroe básico que usa espadas y escudos de bajo nivel. Debe subir hasta nivel 5 para poder elegir una clase.',
      weaponName: 'Espada Básica',
    },
    lanzero: {
      name: 'Lanzero',
      colorClass: 'text-amber-400',
      bgColorClass: 'bg-amber-500/10 border-amber-500/20',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
      desc: 'Especialista en cuerpo a cuerpo. Posee ataques más potentes y mayor defensa.',
      weaponName: 'Lanza de Combate',
    },
    arquera: {
      name: 'Arquera',
      colorClass: 'text-cyan-400',
      bgColorClass: 'bg-cyan-500/10 border-cyan-500/20',
      badgeColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
      desc: 'Especialista en ataque a distancia. Rápida y letal con su arco.',
      weaponName: 'Arco de Cazadora',
    },
  };

  const currentDetails = charDetails[activeChar];

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden">
      
      {/* Market Post Banner */}
      {marketPost && marketPost.status === 'for_sale' && (
        <div className="w-full bg-gradient-to-r from-emerald-900 to-teal-900 border-b border-emerald-500/30 p-3 shadow-lg shadow-emerald-500/10 z-10 shrink-0">
          <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl animate-bounce">🛒</span>
              <div>
                <p className="text-xs font-bold text-emerald-400 uppercase tracking-widest">En Venta por {marketPost.seller}</p>
                <p className="text-sm md:text-base font-black text-white">{marketPost.item.name.split(' (')[0]}</p>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div className="bg-slate-950/50 px-3 py-1.5 rounded-xl border border-emerald-500/20">
                <span className="text-xs font-bold text-slate-400 mr-2">Precio:</span>
                <span className="text-lg font-black text-amber-400">{marketPost.price.toLocaleString()} 🪙</span>
              </div>
              
              {username === marketPost.seller ? (
                <button onClick={() => cancelMarketItem()} disabled={loading} className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md">
                  Cancelar Venta
                </button>
              ) : (
                <button onClick={() => buyMarketItem()} disabled={loading} className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs px-4 py-2 rounded-xl cursor-pointer transition-all active:scale-95 shadow-md flex items-center gap-2">
                  <span>Comprar</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto max-w-4xl w-full px-4 sm:px-6 mt-3 flex flex-col gap-3 flex-1 z-10 overflow-hidden">


        {/* Phaser Game container */}
        <IdleGame
          save={save}
          onEnemyDefeated={handleEnemyDefeated}
          onStageAdvanced={handleStageAdvanced}
          onPlayerDamaged={handlePlayerDamaged}
          onPlayerRespawn={handlePlayerRespawn}
          onPlayerDefeated={handlePlayerDefeated}
          triggerInstaKill={triggerInstaKill}
        />

        {/* Stage Controls & Hero button panel */}
        <div className="rounded-2xl border border-slate-900 bg-slate-900/20 p-3 backdrop-blur-xs flex flex-col sm:flex-row items-center justify-center gap-4 shadow-xl">
          <div className="flex flex-row flex-wrap items-center justify-center gap-3 w-full">
            {isModerator && (
              <div className="flex items-center gap-1.5 rounded-xl border border-rose-500/20 bg-rose-950/20 px-3 py-1.5 shadow-sm">
                <span className="text-[10px] font-extrabold text-rose-400 font-mono tracking-wider uppercase">🛡️ MOD:</span>
                <button
                  onClick={resetSave}
                  className="bg-rose-600 hover:bg-rose-500 text-white font-extrabold text-[10px] px-2.5 py-1 rounded-lg cursor-pointer transition-all active:scale-95 shadow-xs"
                >
                  Reiniciar
                </button>
                <button
                  onClick={cheatLevel4}
                  className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-extrabold text-[10px] px-2.5 py-1 rounded-lg cursor-pointer transition-all active:scale-95 shadow-xs"
                >
                  Aventurero Nvl 4
                </button>
                <button
                  onClick={() => setTriggerInstaKill(prev => prev + 1)}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-[10px] px-2.5 py-1 rounded-lg cursor-pointer transition-all active:scale-95 shadow-xs"
                >
                  Insta Kill
                </button>
                <button
                  onClick={giveModChest}
                  className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-[10px] px-2.5 py-1 rounded-lg cursor-pointer transition-all active:scale-95 shadow-xs flex items-center gap-1"
                >
                  <span>Cofre</span> 📦
                </button>
                <button
                  onClick={() => setSave({ ...save, gold: save.gold + 1000 })}
                  className="bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-extrabold text-[10px] px-2.5 py-1 rounded-lg cursor-pointer transition-all active:scale-95 shadow-xs"
                >
                  +1000 Oro
                </button>
              </div>
            )}

            {/* Hero Modal Toggle Button */}
            <button
              onClick={() => setIsHeroModalOpen(true)}
              className={`relative flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-bold transition-all cursor-pointer select-none active:scale-95 ${
                activeChar === 'aventurero' && save.aventurero.level >= 5
                  ? 'bg-purple-600 border-purple-400 text-white animate-bounce shadow-lg shadow-purple-600/30'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:bg-slate-850 hover:border-slate-700'
              }`}
            >
              <span>{activeChar === 'aventurero' ? '🌾' : activeChar === 'lanzero' ? '🛡️' : '🔮'}</span>
              <span>Héroe & Mejoras</span>
              {activeChar === 'aventurero' && save.aventurero.level >= 5 && (
                <span className="absolute -top-1 -right-1 flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
                </span>
              )}
            </button>

            {/* Inventory Modal Toggle Button */}
            <button
              onClick={() => setIsInventoryModalOpen(true)}
              className="relative flex items-center justify-center bg-indigo-600 hover:bg-indigo-500 text-white font-extrabold text-[11px] sm:text-xs h-10 sm:h-12 rounded-xl cursor-pointer transition-all border border-indigo-400/20 active:scale-95 shadow-md group overflow-hidden px-4"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <span className="text-base sm:text-xl relative z-10 mr-1.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">🎒</span>
              <span className="relative z-10 tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">MOCHILA Y EQUIPO</span>
            </button>

            {/* Market Button */}
            <button
              onClick={() => setIsMarketModalOpen(true)}
              className="relative flex items-center justify-center bg-teal-600 hover:bg-teal-500 text-white font-extrabold text-[11px] sm:text-xs h-10 sm:h-12 rounded-xl cursor-pointer transition-all border border-teal-400/20 active:scale-95 shadow-md group overflow-hidden px-4"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <span className="text-base sm:text-xl relative z-10 mr-1.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">🛒</span>
              <span className="relative z-10 tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">MERCADO</span>
            </button>

            {/* Blacksmith Button */}
            <button
              onClick={() => setIsBlacksmithModalOpen(true)}
              className="relative flex items-center justify-center bg-orange-600 hover:bg-orange-500 text-white font-extrabold text-[11px] sm:text-xs h-10 sm:h-12 rounded-xl cursor-pointer transition-all border border-orange-400/20 active:scale-95 shadow-md group overflow-hidden px-4"
            >
              <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
              <span className="text-base sm:text-xl relative z-10 mr-1.5 drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]">⚒️</span>
              <span className="relative z-10 tracking-widest drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]">HERRERÍA</span>
            </button>

            {/* Stage Selector */}
            <div className="flex items-center gap-2 rounded-xl bg-slate-950/80 border border-slate-850 p-1.5">
              <button
                onClick={() => setStage(Math.max(1, save.stage - 1))}
                disabled={save.stage <= 1}
                className="h-8 px-3 rounded-lg text-[10px] sm:text-xs font-bold bg-slate-900 hover:bg-slate-800 disabled:opacity-30 transition-colors cursor-pointer disabled:cursor-not-allowed"
              >
                &larr; Ant.
              </button>
              
              <div className="px-2.5 font-mono font-extrabold text-purple-400 text-[10px] sm:text-xs text-center min-w-[70px]">
                Etapa {getStageLabel(save.stage)}
              </div>

              <button
                onClick={() => setStage(save.stage + 1)}
                disabled={save.stage >= (save.maxStage || 1) || save.stage >= 10}
                className="h-8 px-3 rounded-lg text-[10px] sm:text-xs font-bold bg-purple-600 hover:bg-purple-500 disabled:opacity-30 transition-colors text-white cursor-pointer disabled:cursor-not-allowed"
              >
                {save.stage >= 10 ? 'Soon' : 'Sig. \u2192'}
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Modal Popup for Inventory & Equipment */}
      {isInventoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 md:p-4">
          <div className="relative w-full max-w-5xl rounded-2xl border border-slate-800 bg-slate-950 p-4 md:p-6 shadow-2xl shadow-indigo-500/10 flex flex-col h-auto max-h-screen">
            <button
              onClick={() => setIsInventoryModalOpen(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer select-none bg-slate-900 p-2 rounded-lg"
            >
              ✕ Cerrar
            </button>
            <div className="flex items-center justify-between mb-3 md:mb-6 shrink-0">
              <h2 className="text-lg md:text-xl font-black text-white tracking-wide">Gestión de Equipo</h2>
            </div>

            {/* Mobile Tabs */}
            <div className="flex md:hidden gap-1 md:gap-2 mb-2 w-full bg-slate-900/50 p-1 rounded-xl border border-slate-800 shrink-0">
              <button onClick={() => setMobileInvTab('equipped')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileInvTab === 'equipped' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>Equipo</button>
              <button onClick={() => setMobileInvTab('backpack')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileInvTab === 'backpack' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400'}`}>Mochila</button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-4 w-full flex-1 min-h-0">
              {/* Col 1: Equipped Items */}
              <div className={`rounded-2xl border border-slate-800 bg-slate-900/40 p-3 md:p-5 shadow-inner flex-col gap-2 md:gap-4 ${mobileInvTab === 'equipped' ? 'flex' : 'hidden'} md:flex`}>
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 md:pb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🛡️</span>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-200">Equipo Equipado</h4>
                      <p className="text-[10px] text-slate-500">Beneficios activos de tu héroe actual</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold text-slate-400 bg-slate-950 px-2 py-0.5 rounded border border-slate-900 font-mono">
                    {activeChar === 'aventurero' ? 'Aventurero' : activeChar === 'lanzero' ? 'Lanzero' : 'Arquera'}
                  </span>
                </div>

                {/* 3x3 Character Equipment Slots Grid */}
                <div className="grid grid-cols-3 gap-3 p-3 bg-slate-950/80 border border-slate-900 rounded-xl">
                  {(() => {
                    const slots: import('../shared/api').EquipmentSlot[] = ['casco', 'collar', 'guantes', 'arma_principal', 'armadura', 'arma_secundaria', 'anillo', 'brazalete', 'botas'];
                    const slotMap: Record<import('../shared/api').EquipmentSlot, { name: string; icon: string }> = {
                      casco: { name: 'Casco', icon: '🪖' },
                      collar: { name: 'Collar', icon: '📿' },
                      guantes: { name: 'Guantes', icon: '🧤' },
                      arma_principal: { name: 'Arma Prin.', icon: '🗡️' },
                      armadura: { name: 'Armadura', icon: '👕' },
                      arma_secundaria: { name: 'Arma Sec.', icon: '🛡️' },
                      anillo: { name: 'Anillo', icon: '💍' },
                      brazalete: { name: 'Brazalete', icon: '💎' }, aretes: { name: 'Brazalete', icon: '📿' },
                      botas: { name: 'Botas', icon: '🥾' },
                    };

                    const equipped = save[activeChar].equipped || {};

                    return slots.map((slotKey) => {
                      const item = equipped[slotKey];
                      const info = slotMap[slotKey];

                      if (!item) {
                        return (
                          <div
                            key={slotKey}
                            className="aspect-square flex flex-col items-center justify-center border border-dashed border-slate-800 rounded-xl bg-slate-900/40 p-2 text-center select-none"
                          >
                            <span className="text-xl opacity-20">{info.icon}</span>
                            <span className="text-[9px] text-slate-600 font-semibold mt-1 uppercase tracking-wider">{info.name}</span>
                          </div>
                        );
                      }

                      const rarityColors = { 
                        common: 'border-slate-700 bg-slate-900/80 text-slate-200', 
                        uncommon: 'border-green-500 bg-green-950/20 text-green-300',
                        rare: 'border-blue-500 bg-blue-950/20 text-blue-300',
                        epic: 'border-purple-500 bg-purple-950/20 text-purple-300',
                        legendary: 'border-amber-500 bg-amber-950/20 text-amber-300 shadow-md shadow-amber-500/10 animate-pulse-slow',
                      };

                      return (
                        <div
                          key={slotKey}
                          onContextMenu={(e) => {
                            e.preventDefault();
                            unequipItem(slotKey);
                          }}
                          onClick={() => unequipItem(slotKey)}
                          className={`aspect-square flex flex-col items-center border rounded-xl p-1.5 text-center cursor-pointer transition-all hover:scale-105 select-none relative group ${rarityColors[item.rarity]}`}
                          title={`${item.name} - Clic para desequipar`}
                        >
                          <div className="flex-1 flex items-center justify-center text-3xl pb-1">
                            {info.icon}
                          </div>
                          <div className="flex flex-col w-full">
                            <span className="text-[8px] font-black uppercase truncate max-w-full leading-none mb-1">{item.name.split(' (')[0]}</span>
                            <div className="flex flex-col gap-[1px]">
                              {(item.stats || []).map((s, idx) => (
                                <span key={idx} className="text-[9px] font-bold font-mono text-emerald-400 leading-none">
                                  {s.type.toUpperCase()} +{s.value}
                                </span>
                              ))}
                            </div>
                          </div>
                          
                          <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-red-500 text-[8px] text-white border border-slate-950 font-bold opacity-0 group-hover:opacity-100 transition-opacity">
                            ✕
                          </span>
                        </div>
                      );
                    });
                  })()}
                </div>
                <p className="text-[9px] text-slate-500 text-center italic">
                  * Haz clic en cualquier pieza equipada para devolverla a tu mochila.
                </p>
              </div>

              {/* Col 2: Inventory Grid (Paginated) */}
              <div className={`rounded-2xl border border-slate-800 bg-slate-900/40 p-3 md:p-5 shadow-inner flex-col gap-2 md:gap-4 ${mobileInvTab === 'backpack' ? 'flex' : 'hidden'} md:flex`}>
                <div className="flex items-center justify-between border-b border-slate-800 pb-2 md:pb-3 shrink-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">🎒</span>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-200">Mochila</h4>
                      <p className="text-[10px] text-slate-500">Equipamiento recolectado</p>
                    </div>
                  </div>
                  <span className="text-[9px] font-bold text-amber-500 bg-slate-950 px-2.5 py-1 rounded-full border border-slate-900 font-mono">
                    {save.inventory?.length || 0} OBJETOS
                  </span>
                </div>

                <div className="bg-slate-950/80 border border-slate-900 rounded-xl p-3 min-h-[300px] flex flex-col justify-between">
                  {(!save.inventory || save.inventory.length === 0) ? (
                    <div className="flex flex-col items-center justify-center h-full text-center p-4">
                      <span className="text-3xl mb-2 animate-bounce opacity-40">🎁</span>
                      <p className="text-[10px] text-slate-500 leading-relaxed font-semibold">
                        ¡Tu mochila está vacía!
                      </p>
                      <p className="text-[9px] text-slate-600 mt-1 max-w-[220px]">
                        Derrota monstruos en la torre para conseguir cofres de equipamiento garantizados.
                      </p>
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-4 gap-2">
                        {(() => {
                          const ITEMS_PER_PAGE = 12;
                          const paginatedInventory = save.inventory.slice(inventoryPage * ITEMS_PER_PAGE, (inventoryPage + 1) * ITEMS_PER_PAGE);
                          return paginatedInventory.map((item) => {
                            const slotMap: Record<import('../shared/api').EquipmentSlot, string> = {
                              casco: '🪖', collar: '📿', guantes: '🧤', arma_principal: '🗡️', armadura: '👕',
                              arma_secundaria: '🛡️', anillo: '💍', brazalete: '💎', aretes: '📿', botas: '👟',
                            };

                            const rarityColors = { 
                              common: 'border-slate-700 bg-slate-900/80 text-slate-200', 
                              uncommon: 'border-green-500 bg-green-950/20 text-green-300',
                              rare: 'border-blue-900 bg-blue-950/10 text-blue-200 hover:border-blue-500',
                              epic: 'border-purple-900 bg-purple-950/10 text-purple-200 hover:border-purple-500',
                              legendary: 'border-amber-900 bg-amber-950/10 text-amber-200 hover:border-amber-500 shadow-xs shadow-amber-500/5',
                            };

                            const isRestricted = item.classRestriction && item.classRestriction !== activeChar;
                            const isLocked = item.isListed;
                            const isDisabled = isRestricted || isLocked;
                            
                            const equippedItem = save[activeChar].equipped?.[item.slot];
                            const itemScore = (item.stats || []).reduce((acc, s) => acc + s.value, 0);
                            const equippedScore = equippedItem ? (equippedItem.stats || []).reduce((acc, s) => acc + s.value, 0) : 0;
                            const isImprovement = !isDisabled && itemScore > equippedScore;
                            
                            return (
                              <button
                                key={item.id}
                                onContextMenu={(e) => {
                                  e.preventDefault();
                                  if (!isDisabled) equipItem(item.id);
                                }}
                                onClick={() => { if (!isDisabled) equipItem(item.id); }}
                                disabled={isDisabled}
                                className={`aspect-square flex flex-col items-center border rounded-lg p-1.5 text-center transition-all select-none relative group ${rarityColors[item.rarity]} ${isDisabled ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer hover:scale-105 active:scale-95'}`}
                                title={isLocked ? 'Bloqueado: En el mercado' : isRestricted ? `Clase incorrecta (Requiere ${item.classRestriction})` : `${item.name} - Clic para equipar`}
                              >
                                {isImprovement && (
                                  <span className="absolute top-1 right-1 text-green-400 text-xs font-black animate-bounce drop-shadow-[0_0_2px_rgba(74,222,128,0.8)]">
                                    ⬆️
                                  </span>
                                )}
                                {isLocked && (
                                  <span className="absolute inset-0 flex items-center justify-center text-rose-500 text-2xl opacity-80 backdrop-blur-sm rounded-lg z-10 pointer-events-none">
                                    🔒
                                  </span>
                                )}
                                <div className="flex-1 flex items-center justify-center text-2xl sm:text-3xl pb-1">
                                  {slotMap[item.slot]}
                                </div>
                                <div className="flex flex-col w-full">
                                  <span className="text-[7px] font-black uppercase truncate max-w-full leading-none mb-1">{item.name.split(' (')[0]}</span>
                                  <div className="flex flex-col gap-[1px]">
                                    {(item.stats || []).map((s, idx) => (
                                      <span key={idx} className="text-[8px] font-extrabold font-mono text-emerald-400 leading-none">
                                        {s.type.toUpperCase()} +{s.value}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                                {isRestricted && (
                                  <div className="absolute inset-0 flex items-center justify-center bg-slate-950/60 rounded-lg">
                                    <span className="text-xl">🔒</span>
                                  </div>
                                )}
                              </button>
                            );
                          });
                        })()}
                      </div>
                      
                      {save.inventory.length > 12 && (() => {
                        const maxPage = Math.ceil(save.inventory.length / 12) - 1;
                        return (
                          <div className="flex justify-between items-center mt-3 pt-3 border-t border-slate-800">
                            <button 
                              disabled={inventoryPage === 0} 
                              onClick={() => setInventoryPage(p => p - 1)} 
                              className="px-3 py-1 bg-slate-800 rounded-md text-[10px] font-bold text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors hover:bg-slate-700"
                            >
                              &larr; Ant
                            </button>
                            <span className="text-[10px] font-mono text-slate-400">
                              Pág {inventoryPage + 1}/{maxPage + 1}
                            </span>
                            <button 
                              disabled={inventoryPage >= maxPage} 
                              onClick={() => setInventoryPage(p => p + 1)} 
                              className="px-3 py-1 bg-slate-800 rounded-md text-[10px] font-bold text-white disabled:opacity-30 cursor-pointer disabled:cursor-not-allowed transition-colors hover:bg-slate-700"
                            >
                              Sig &rarr;
                            </button>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
                <p className="text-[9px] text-slate-500 text-center italic">
                  * Haz clic (o clic derecho) en un objeto de tu mochila para equiparlo en tu héroe actual.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Popup for Hero Stats & Upgrades */}
      {isHeroModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 md:p-4">
          {/* Modal Container */}
          <div className="relative w-full max-w-4xl rounded-2xl border border-slate-800 bg-slate-950 p-4 md:p-6 shadow-2xl shadow-purple-500/10 flex flex-col h-auto max-h-screen">
            {/* Close Button */}
            <button
              onClick={() => setIsHeroModalOpen(false)}
              className="absolute top-4 right-4 h-8 w-8 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 text-sm font-bold flex items-center justify-center cursor-pointer transition-colors"
            >
              ✕
            </button>

            {/* Character selection / Promotion tabs (Inside Modal) */}
            {activeChar === 'aventurero' && (
              <div className="mb-5">
                <h2 className="text-[11px] font-bold tracking-wider text-slate-400 uppercase mb-2 flex items-center justify-between">
                  <span>Clase Héroe</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {(['aventurero', 'lanzero', 'arquera'] as const).map((char) => {
                    const isSelected = activeChar === char;
                    const charName = char === 'aventurero' ? 'Aventurero' : char === 'lanzero' ? 'Lanzero' : 'Arquera';
                    const emoji = char === 'aventurero' ? '🌾' : char === 'lanzero' ? '🛡️' : '🔮';
                    
                    const isLocked = char !== 'aventurero';
                    
                    return (
                      <button
                        key={char}
                        onClick={() => !isLocked && selectCharacter(char)}
                        disabled={isLocked}
                        className={`flex flex-col items-center justify-center gap-1 py-2.5 rounded-xl border text-xs font-bold transition-all duration-300 ${
                          isSelected
                            ? 'bg-purple-600 border-purple-400 text-white shadow-lg shadow-purple-600/20'
                            : 'bg-slate-900/30 border-slate-850 text-slate-600 cursor-not-allowed opacity-50'
                        }`}
                      >
                        <span className="text-lg">{isLocked ? '🔒' : emoji}</span>
                        <span className="text-[10px] truncate w-full px-1 text-center">{charName}</span>
                        {isLocked && <span className="text-[8px] text-slate-600 font-mono">Nvl 5</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {activeChar !== 'aventurero' && (
              <div className="rounded-xl border border-slate-900 bg-slate-900/40 px-4 py-2.5 mb-5 flex items-center justify-between">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">Clase Avanzada</span>
                <span className={`text-xs font-extrabold px-3 py-1 rounded-full border flex items-center gap-1.5 ${
                  activeChar === 'lanzero' 
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                    : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                }`}>
                  {activeChar === 'lanzero' ? '🛡️ Lanzero Sagrado' : '🔮 Arquera de la Torre'}
                </span>
              </div>
            )}

            {/* Active Hero stats card / Promotion Prompt */}
            {activeChar === 'aventurero' && save.aventurero.level >= 5 ? (
              <div className="rounded-xl border border-purple-500/40 bg-purple-950/10 p-4">
                <div className="text-center mb-4">
                  <span className="text-2xl animate-bounce inline-block">✨</span>
                  <h3 className="text-sm font-black text-purple-300 mt-1 uppercase tracking-wide">
                    ¡Ascensión Disponible!
                  </h3>
                  <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                    Tu Aventurero ha alcanzado el nivel 5. Elige tu clase definitiva para ascender la torre:
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {/* Knight Option */}
                  <div className="rounded-xl border border-amber-500/20 bg-slate-900/60 p-3 hover:border-amber-500/40 transition-all">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">🛡️</span>
                      <div>
                        <h4 className="font-extrabold text-xs text-amber-400">Lanzero Sagrado</h4>
                        <p className="text-[9px] text-slate-500">Alta vida y daño pesado (Melee)</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        handlePromotion('lanzero');
                        setIsHeroModalOpen(false); // Auto close after pick
                      }}
                      className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs py-1.5 rounded-lg cursor-pointer transition-all active:scale-98"
                    >
                      Elegir Lanzero
                    </button>
                  </div>

                  {/* Mage Option */}
                  <div className="rounded-xl border border-cyan-500/20 bg-slate-900/60 p-3 hover:border-cyan-500/40 transition-all">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">🔮</span>
                      <div>
                        <h4 className="font-extrabold text-xs text-cyan-400">Arquera de la Torre</h4>
                        <p className="text-[9px] text-slate-500">Ataques mágicos a distancia</p>
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        handlePromotion('arquera');
                        setIsHeroModalOpen(false); // Auto close after pick
                      }}
                      className="w-full bg-cyan-600 hover:bg-cyan-500 text-white font-black text-xs py-1.5 rounded-lg cursor-pointer transition-all active:scale-98"
                    >
                      Elegir Arquera
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              /* Normal Stats & Upgrades inside Modal */
              <div className="flex flex-col w-full min-h-0 flex-1">
                {/* Mobile Tabs */}
                <div className="flex md:hidden gap-1 md:gap-2 mb-2 w-full bg-slate-900/50 p-1 rounded-xl border border-slate-800 shrink-0">
                  <button onClick={() => setMobileHeroTab('stats')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileHeroTab === 'stats' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400'}`}>Estadísticas</button>
                  <button onClick={() => setMobileHeroTab('skills')} className={`flex-1 py-1.5 md:py-2 text-[10px] md:text-xs font-bold rounded-lg transition-all ${mobileHeroTab === 'skills' ? 'bg-purple-600 text-white shadow-md' : 'text-slate-400'}`}>Habilidades</button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-6 w-full flex-1 min-h-0">
                  {/* LEFT COLUMN: Stats and Info */}
                  <div className={`flex-col gap-2 md:gap-4 border border-slate-800 bg-slate-900/40 p-3 md:p-5 rounded-2xl shadow-inner ${mobileHeroTab === 'stats' ? 'flex' : 'hidden'} md:flex`}>
                    {/* Profile Header */}
                <div className="flex items-center gap-3 border-b border-slate-900 pb-3">
                  <div className={`rounded-xl border p-2 text-2xl ${currentDetails.bgColorClass}`}>
                    {activeChar === 'aventurero' ? '🌾' : activeChar === 'lanzero' ? '🛡️' : '🔮'}
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className={`font-extrabold text-sm ${currentDetails.colorClass}`}>
                        {currentDetails.name}
                      </h3>
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded-md border uppercase ${currentDetails.badgeColor}`}>
                        LV {activeCharData.level}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Arma: {currentDetails.weaponName}
                    </p>
                  </div>
                </div>

                {/* Level and XP Progress Section */}
                <div className="rounded-xl border border-slate-900/60 bg-slate-900/40 p-3.5 flex flex-col gap-3">
                  {/* Level Bar */}
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-400">
                      <span>Progreso de Nivel</span>
                      <span className="text-amber-400 font-mono">
                        {activeChar === 'aventurero' ? `${activeCharData.level} / 5 (Ascensión)` : `${activeCharData.level} / 20`}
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
                      <span>Puntos de Experiencia</span>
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
                    <div className="rounded-xl border border-slate-900 bg-slate-950 p-3 mt-1 grid grid-cols-4 gap-2 text-center">
                      <div>
                        <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">❤️ Vida</div>
                        <div className="text-xs font-black text-slate-200 font-mono">
                          {effectiveStats.maxHp}
                          {hpBonus > 0 && <span className="text-[9px] text-emerald-400 font-bold ml-0.5">+{hpBonus}</span>}
                        </div>
                      </div>
                      <div className="border-l border-slate-900 pl-2">
                        <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">⚔️ Daño</div>
                        <div className="text-xs font-black text-slate-200 font-mono">
                          {effectiveStats.atk}
                          {atkBonus > 0 && <span className="text-[9px] text-emerald-400 font-bold ml-0.5">+{atkBonus}</span>}
                        </div>
                      </div>
                      <div className="border-l border-slate-900 pl-2">
                        <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">🛡️ Def</div>
                        <div className="text-xs font-black text-slate-200 font-mono">
                          {effectiveStats.def}
                          {defBonus > 0 && <span className="text-[9px] text-emerald-400 font-bold ml-0.5">+{defBonus}</span>}
                        </div>
                      </div>
                      <div className="border-l border-slate-900 pl-2">
                        <div className="text-[9px] text-slate-500 font-bold uppercase tracking-wider">⚡ Vel</div>
                        <div className="text-xs font-black text-slate-200 font-mono">
                          {effectiveStats.attackSpeed}
                          {speedBonus > 0 && <span className="text-[9px] text-emerald-400 font-bold ml-0.5">+{speedBonus}</span>}
                        </div>
                      </div>
                    </div>
                  );
                })()}

                {/* Health monitor for reference */}
                <div className="border-t border-slate-900 pt-3">
                  <div className="flex items-center justify-between text-[11px] mb-1">
                    <span className="text-slate-500 font-semibold">Salud del Héroe</span>
                    <span className="font-mono text-slate-400">
                      {isPlayerRespawning ? '0' : playerHpInfo.current} / {playerHpInfo.max}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-950 rounded-full border border-slate-855 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-150 ${
                        isPlayerRespawning
                          ? 'w-0'
                          : (playerHpInfo.current / playerHpInfo.max) < 0.3
                          ? 'bg-red-500 animate-pulse'
                          : 'bg-emerald-500'
                      }`}
                      style={{ width: isPlayerRespawning ? '0%' : `${(playerHpInfo.current / playerHpInfo.max) * 100}%` }}
                    />
                  </div>
                </div>
                </div>

                {/* RIGHT COLUMN: Class Skills */}
                <div className={`flex-col gap-2 md:gap-4 border border-slate-800 bg-slate-900/40 p-3 md:p-5 rounded-2xl shadow-inner ${mobileHeroTab === 'skills' ? 'flex' : 'hidden'} md:flex`}>
                  {/* Class Skills Header */}
                  <div className="flex items-center justify-between mt-0 md:mt-1 mb-1 border-b border-slate-800 pb-2 md:pb-3">
                    <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Habilidades de Clase</span>
                    <span className="text-[10px] text-amber-500 font-mono font-bold">SPEND GOLD</span>
                  </div>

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
                                <span className="text-xl mb-1 block">🔒</span>
                                <span className="text-[10px] font-bold text-slate-400">Desbloquea al nivel {skill.unlockedAtLevel}</span>
                              </div>
                            </div>
                          )}
                          <div className="w-10 h-10 shrink-0 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-xl">
                            {skill.icon}
                          </div>
                          <div className="flex-1 flex flex-col justify-center">
                            <div className="flex justify-between items-baseline mb-1">
                              <h4 className="text-xs font-bold text-slate-200">{skill.name}</h4>
                              <span className="text-[9px] font-mono font-bold text-purple-400 bg-purple-500/10 px-1.5 py-0.5 rounded border border-purple-500/20">Nvl {currentLevel}/{skill.maxLevel}</span>
                            </div>
                            <p className="text-[9px] text-slate-400 leading-tight mb-2">{skill.description} <span className="text-emerald-400 ml-1 font-bold">{skill.perLevelEffect}</span></p>
                            <button
                              onClick={() => unlockSkill(activeChar, skill.id)}
                              disabled={!canAfford || isMaxed || !isUnlocked}
                              className="w-full bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-black text-[10px] py-1.5 rounded-lg cursor-pointer disabled:cursor-not-allowed transition-all flex items-center justify-center gap-1.5 active:scale-98"
                            >
                              <span>{currentLevel === 0 ? 'Desbloquear' : isMaxed ? 'Máximo' : 'Mejorar'}</span>
                              {!isMaxed && <span className="font-mono font-extrabold border-l border-slate-950/20 pl-1.5">🪙 {upgradeCost.toLocaleString()}</span>}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Offline Progress Modal */}
      {offlineProgress && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-sm overflow-hidden rounded-2xl border border-amber-500/30 bg-slate-900 p-6 shadow-2xl shadow-amber-500/10 transition-all duration-300">
            {/* Background Decorative Gradients */}
            <div className="absolute -top-24 -left-24 h-48 w-48 rounded-full bg-amber-500/10 blur-3xl"></div>
            <div className="absolute -bottom-24 -right-24 h-48 w-48 rounded-full bg-purple-500/10 blur-3xl"></div>

            {/* Modal Header */}
            <div className="relative flex flex-col items-center text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-amber-500/10 border border-amber-500/30 shadow-lg shadow-amber-500/20 mb-4">
                <span className="text-4xl">🪙</span>
              </div>
              <h2 className="font-extrabold text-2xl text-transparent bg-clip-text bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-200 uppercase tracking-wider">
                ¡Recompensas!
              </h2>
              <p className="mt-1 text-xs text-slate-400 font-semibold uppercase tracking-widest">
                Mientras no estabas
              </p>
            </div>

            {/* Details Panel */}
            <div className="relative mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-4 backdrop-blur-md">
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Tiempo ausente</span>
                <span className="text-xs sm:text-sm font-bold text-slate-200">
                  {formatOfflineTime(offlineProgress.seconds)}
                </span>
              </div>
              
              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Oro generado</span>
                <span className="text-sm sm:text-lg font-black text-amber-400 flex items-center gap-1.5 drop-shadow-[0_0_8px_rgba(245,158,11,0.3)]">
                  +{offlineProgress.gold?.toLocaleString() || 0} <span className="text-xs sm:text-base text-amber-500">🪙</span>
                </span>
              </div>

              <div className="flex justify-between items-center py-2 border-b border-slate-900">
                <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Exp ganada</span>
                <span className="text-sm sm:text-lg font-black text-purple-400 flex items-center gap-1.5 drop-shadow-[0_0_8px_rgba(168,85,247,0.3)]">
                  +{offlineProgress.xp?.toLocaleString() || 0} XP
                </span>
              </div>

              {!!offlineProgress.levels && offlineProgress.levels > 0 && (
                <div className="flex justify-between items-center py-2 border-b border-slate-900">
                  <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase">Subida de nivel</span>
                  <span className="text-xs sm:text-sm font-bold text-emerald-400 flex items-center gap-1.5 animate-pulse">
                    ¡+{offlineProgress.levels} Niveles! ⬆️
                  </span>
                </div>
              )}

              {offlineProgress.items && offlineProgress.items.length > 0 && (
                <div className="flex justify-between items-start py-2 flex-col">
                  <span className="text-[10px] sm:text-xs text-slate-400 font-semibold uppercase mb-2">Cofres obtenidos ({offlineProgress.items.length})</span>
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
                Reclamar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Market Modal */}
      {isMarketModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-2 md:p-4">
          <div className="relative w-full max-w-5xl rounded-2xl border border-teal-800 bg-slate-950 p-4 md:p-6 shadow-2xl shadow-teal-500/10 flex flex-col h-auto max-h-[90vh]">
            <button
              onClick={() => setIsMarketModalOpen(false)}
              className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer select-none bg-slate-900 p-2 rounded-lg z-10"
            >
              Cerrar ✕ 
            </button>
            <div className="flex items-center gap-3 mb-4 shrink-0">
              <span className="text-3xl">⚖️</span>
              <div>
                <h2 className="text-xl md:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-emerald-400">
                  MERCADO
                </h2>
                <div className="flex gap-2 mt-1">
                  <button 
                    onClick={() => setMarketTab('vender')}
                    className={`text-xs font-bold px-3 py-1 rounded-md transition-colors ${marketTab === 'vender' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                  >Vender</button>
                  <button 
                    onClick={() => setMarketTab('comprar')}
                    className={`text-xs font-bold px-3 py-1 rounded-md transition-colors ${marketTab === 'comprar' ? 'bg-teal-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'}`}
                  >Comprar</button>
                </div>
              </div>
            </div>

            {marketTab === 'vender' && (
              <>
                <p className="text-xs text-slate-400 mb-3 shrink-0">Selecciona un objeto de tu inventario para ponerlo en venta</p>
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {(save.inventory || []).filter(item => !item.isListed).map((item, idx) => (
                    <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 relative">
                      <div className="flex justify-between items-start">
                        <span className="text-xs font-bold text-slate-300 capitalize">{item.slot}</span>
                        <span className="text-[10px] text-slate-500 font-mono">Nv.{item.itemLevel}</span>
                      </div>
                      <p className={`font-bold text-sm ${
                        item.rarity === 'common' ? 'text-slate-400' :
                        item.rarity === 'uncommon' ? 'text-green-400' :
                        item.rarity === 'rare' ? 'text-blue-400' :
                        item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                      }`}>
                        {item.name}
                      </p>
                      <button 
                        onClick={() => setSellSelectedItem(item)}
                        className="mt-auto w-full py-2 rounded-lg bg-teal-600/20 text-teal-400 border border-teal-500/30 hover:bg-teal-600 hover:text-white transition-colors text-xs font-bold"
                      >
                        Vender
                      </button>
                    </div>
                  ))}
                  {(save.inventory || []).filter(item => !item.isListed).length === 0 && (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      No tienes ítems disponibles para vender.
                    </div>
                  )}
                </div>
              </>
            )}

            {marketTab === 'comprar' && (
              <div className="flex flex-col h-full overflow-hidden">
                <div className="flex flex-wrap gap-2 mb-3 shrink-0 bg-slate-900/50 p-2 rounded-xl border border-slate-800">
                  <select 
                    className="bg-slate-950 border border-slate-700 text-xs font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterRarity} 
                    onChange={(e) => setMarketFilterRarity(e.target.value)}
                  >
                    <option value="all">Todas las rarezas</option>
                    <option value="common">Común</option>
                    <option value="uncommon">Poco Común</option>
                    <option value="rare">Raro</option>
                    <option value="epic">Épico</option>
                    <option value="legendary">Legendario</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-xs font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterClass} 
                    onChange={(e) => setMarketFilterClass(e.target.value)}
                  >
                    <option value="all">Todas las clases</option>
                    <option value="aventurero">Aventurero</option>
                    <option value="lanzero">Lanzero</option>
                    <option value="arquera">Arquera</option>
                  </select>
                  <select 
                    className="bg-slate-950 border border-slate-700 text-xs font-bold p-2 rounded-lg text-slate-300 focus:outline-none focus:border-teal-500" 
                    value={marketFilterLevel} 
                    onChange={(e) => setMarketFilterLevel(e.target.value)}
                  >
                    <option value="all">Todos los niveles</option>
                    <option value="1">Nivel 1+</option>
                    <option value="5">Nivel 5+</option>
                    <option value="10">Nivel 10+</option>
                    <option value="15">Nivel 15+</option>
                    <option value="20">Nivel 20</option>
                  </select>
                  <button 
                    onClick={() => {
                      setGlobalListings([]);
                      loadMarketListings().then(setGlobalListings);
                    }}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-bold px-3 py-2 rounded-lg transition-colors ml-auto"
                  >
                    Actualizar
                  </button>
                </div>
                
                <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
                  {globalListings.length === 0 ? (
                    <div className="col-span-full py-12 text-center text-slate-500">
                      Cargando ítems o no hay ítems en venta...
                    </div>
                  ) : (
                    globalListings
                      .filter(l => marketFilterRarity === 'all' || l.item.rarity === marketFilterRarity)
                      .filter(l => marketFilterClass === 'all' || !l.item.classRestriction || l.item.classRestriction === marketFilterClass)
                      .filter(l => marketFilterLevel === 'all' || l.item.itemLevel >= parseInt(marketFilterLevel))
                      .map((listing, idx) => (
                      <div key={idx} className="bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col gap-2 relative">
                        <div className="flex justify-between items-start mb-1">
                          <span className="text-[10px] text-teal-400 font-bold bg-teal-950/50 px-1.5 py-0.5 rounded border border-teal-500/20">@{listing.seller}</span>
                          <span className="text-[10px] text-slate-500 font-mono">Nv.{listing.item.itemLevel}</span>
                        </div>
                        <p className={`font-bold text-sm leading-tight mb-2 ${
                          listing.item.rarity === 'common' ? 'text-slate-400' :
                          listing.item.rarity === 'uncommon' ? 'text-green-400' :
                          listing.item.rarity === 'rare' ? 'text-blue-400' :
                          listing.item.rarity === 'epic' ? 'text-purple-400' : 'text-amber-400'
                        }`}>
                          {listing.item.name}
                        </p>
                        <div className="mt-auto flex flex-col gap-1.5">
                          <div className="text-center bg-slate-950/80 rounded-lg py-1 border border-amber-500/10">
                            <span className="text-xs font-black text-amber-400 font-mono">{listing.price.toLocaleString()} 💰</span>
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
                              className="w-full py-2 rounded-lg bg-rose-600/20 text-rose-400 border border-rose-500/30 hover:bg-rose-600 hover:text-white transition-colors text-xs font-bold disabled:opacity-50"
                            >
                              Cancelar
                            </button>
                          ) : (
                            <button 
                              disabled={loading || save.gold < listing.price}
                              onClick={async () => {
                                const success = await buyMarketItem(listing.postId);
                                if (success) {
                                  setGlobalListings(prev => prev.filter(l => l.postId !== listing.postId));
                                } else {
                                  alert("Error: Este ítem ya fue comprado o no tienes suficiente oro.");
                                  loadMarketListings().then(setGlobalListings);
                                }
                              }}
                              className="w-full py-2 rounded-lg bg-teal-600 text-white font-bold hover:bg-teal-500 transition-colors text-xs shadow-md disabled:opacity-50 disabled:bg-slate-800 disabled:text-slate-500"
                            >
                              Comprar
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
                      Ningún ítem coincide con los filtros seleccionados.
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
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/90 backdrop-blur-md p-4">
          <div className="relative w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
            <h3 className="text-lg font-black text-white text-center mb-1">Pon tu ítem en venta</h3>
            <p className="text-center text-slate-400 text-xs mb-4">Ingresa el precio en oro</p>
            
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
                 {sellPriceInput || '0'} <span className="text-2xl">🪙</span>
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
                ⚠️ El ítem se bloqueará mientras esté publicado.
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
                {loading ? 'Publicando...' : 'Publicar Venta'}
              </button>
              <button 
                onClick={() => {
                  setSellSelectedItem(null);
                  setSellPriceInput('');
                }}
                className="w-full bg-transparent border border-slate-700 hover:bg-slate-800 text-slate-300 font-bold text-sm py-3 rounded-xl transition-colors mt-2"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Blacksmith Modal */}
      {isBlacksmithModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4">
          <div className="relative w-full max-w-4xl rounded-2xl border border-orange-800 bg-slate-950 p-6 shadow-2xl shadow-orange-500/10 flex flex-col h-[80vh]">
            <button
              onClick={() => {
                setIsBlacksmithModalOpen(false);
                setBlacksmithSelectedItems([]);
              }}
              className="absolute top-4 right-4 text-slate-500 hover:text-white transition-colors cursor-pointer select-none bg-slate-900 p-2 rounded-lg z-10"
            >
              Cerrar ✕
            </button>
            <div className="flex items-center gap-3 mb-6 shrink-0">
              <span className="text-3xl">⚒️</span>
              <div>
                <h2 className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-orange-400 to-amber-400">
                  HERRERÍA
                </h2>
                <p className="text-xs text-slate-400">Combina 6 objetos de la misma rareza y nivel para obtener uno superior (No listados en el mercado)</p>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {(save.inventory || []).filter(item => !item.isListed).map((item) => {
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
                  common: 'border-slate-700 bg-slate-900/80 text-slate-200', 
                  uncommon: 'border-green-500 bg-green-950/20 text-green-300',
                  rare: 'border-blue-900 bg-blue-950/10 text-blue-200 hover:border-blue-500',
                  epic: 'border-purple-900 bg-purple-950/10 text-purple-200 hover:border-purple-500',
                  legendary: 'border-amber-900 bg-amber-950/10 text-amber-200 hover:border-amber-500 shadow-xs shadow-amber-500/5',
                };
                
                return (
                  <button
                    key={item.id}
                    disabled={!canSelect && !isSelected}
                    onClick={() => {
                      if (isSelected) {
                        setBlacksmithSelectedItems(prev => prev.filter(id => id !== item.id));
                      } else if (canSelect) {
                        setBlacksmithSelectedItems(prev => [...prev, item.id]);
                      }
                    }}
                    className={`relative p-3 flex flex-col items-center justify-center rounded-xl border transition-all ${
                      isSelected ? 'border-orange-500 bg-orange-950/40 scale-105' : 
                      (!canSelect ? 'opacity-30 border-slate-800 bg-slate-900 cursor-not-allowed' : `${rarityColors[item.rarity]} cursor-pointer`)
                    }`}
                  >
                    {isSelected && (
                      <div className="absolute top-2 right-2 text-orange-400 text-lg">✅</div>
                    )}
                    <span className="text-3xl mb-2">
                      {item.slot === 'casco' ? '🪖' : item.slot === 'armadura' ? '👕' : item.slot === 'arma_principal' ? '🗡️' : item.slot === 'arma_secundaria' ? '🛡️' : item.slot === 'botas' ? '👟' : item.slot === 'guantes' ? '🧤' : item.slot === 'anillo' ? '💍' : item.slot === 'brazalete' ? '💎' : '📿'}
                    </span>
                    <span className="text-xs font-bold text-center line-clamp-1">{item.name}</span>
                    <span className="text-[10px] text-slate-400 mt-1">Lvl. {item.itemLevel}</span>
                  </button>
                );
              })}
            </div>
            
            <div className="mt-4 pt-4 border-t border-slate-800 flex items-center justify-between shrink-0">
              <span className="text-sm font-bold text-slate-300">
                Seleccionados: <span className={blacksmithSelectedItems.length === 6 ? 'text-green-400' : 'text-orange-400'}>{blacksmithSelectedItems.length}</span> / 6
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
                FORJAR ⚒️
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Forged Item Popup */}
      {forgedItemPopup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-3xl border-2 border-orange-500/50 bg-slate-900 shadow-[0_0_50px_-12px_rgba(249,115,22,0.5)] overflow-hidden animate-in fade-in zoom-in duration-300">
            <div className="bg-gradient-to-b from-orange-950 to-slate-900 p-6 text-center">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-orange-500/20 border border-orange-500/40 shadow-inner">
                <span className="text-4xl animate-bounce">⚒️</span>
              </div>
              <h2 className="text-2xl font-black text-white mb-1">¡Forja Exitosa!</h2>
              <p className="text-xs font-semibold text-orange-400/80 mb-6 uppercase tracking-widest">Nuevo equipamiento obtenido</p>
              
              <div className={`p-4 rounded-xl border mb-6 text-left ${
                forgedItemPopup.rarity === 'common' ? 'bg-slate-800/80 border-slate-600' :
                forgedItemPopup.rarity === 'uncommon' ? 'bg-green-900/40 border-green-500/50' :
                forgedItemPopup.rarity === 'rare' ? 'bg-blue-900/40 border-blue-500/50' :
                forgedItemPopup.rarity === 'epic' ? 'bg-purple-900/40 border-purple-500/50' :
                'bg-amber-900/40 border-amber-500/50'
              }`}>
                <div className="flex items-center gap-3 mb-3 border-b border-white/10 pb-3">
                  <span className="text-3xl drop-shadow-md">
                    {forgedItemPopup.slot.includes('arma') ? '🗡️' : 
                     ['casco', 'armadura', 'guantes', 'botas'].includes(forgedItemPopup.slot) ? '🛡️' : '💍'}
                  </span>
                  <div>
                    <h3 className="font-bold text-white leading-tight">{forgedItemPopup.name}</h3>
                    <p className={`text-[10px] uppercase font-black tracking-wider ${
                      forgedItemPopup.rarity === 'common' ? 'text-slate-400' :
                      forgedItemPopup.rarity === 'uncommon' ? 'text-green-400' :
                      forgedItemPopup.rarity === 'rare' ? 'text-blue-400' :
                      forgedItemPopup.rarity === 'epic' ? 'text-purple-400' :
                      'text-amber-400'
                    }`}>
                      {forgedItemPopup.rarity === 'legendary' ? 'Legendario' :
                       forgedItemPopup.rarity === 'epic' ? 'Épico' :
                       forgedItemPopup.rarity === 'rare' ? 'Raro' :
                       forgedItemPopup.rarity === 'uncommon' ? 'Poco Común' : 'Común'} • Nvl {forgedItemPopup.itemLevel}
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
                Continuar
              </button>
            </div>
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
