import { useCallback, useEffect, useState, useRef } from 'react';
import { generateRandomEquipment, CLASS_SKILLS, getSkillLevel, getSkillUpgradeCost } from '../../shared/api';
import type { GameSave, InitResponse, SaveResponse, EquipmentSlot, EquipmentItem, MarketPostData } from '../../shared/api';

const DEFAULT_SAVE: GameSave = {
  gold: 0,
  activeChar: 'warrior',
  stage: 1,
  maxStage: 1,
  stageProgress: 0,
  inventory: [],
  warrior: {
    level: 1,
    maxHp: 180,
    atk: 16,
    def: 15,
    attackSpeed: 0.6,
    xp: 0,
    skills: [],
    skillLevels: {},
    equipped: {},
  },
  archer: {
    level: 1,
    maxHp: 80,
    atk: 24,
    def: 5,
    attackSpeed: 0.8,
    xp: 0,
    skills: [],
    skillLevels: {},
    equipped: {},
  },
};

export const useGameState = () => {
  const [save, setSave] = useState<GameSave>(DEFAULT_SAVE);
  const [username, setUsername] = useState<string>('anonymous');
  const [loading, setLoading] = useState<boolean>(true);
  const [isModerator, setIsModerator] = useState<boolean>(false);
  const [postId, setPostId] = useState<string | null>(null);
  const [offlineProgress, setOfflineProgress] = useState<{ gold?: number | undefined; xp?: number | undefined; levels?: number | undefined; items?: EquipmentItem[] | undefined; seconds: number } | null>(null);
  const [marketPost, setMarketPost] = useState<MarketPostData | null>(null);

  // We keep a ref to save data for async handlers
  const saveRef = useRef<GameSave>(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);

  const loadState = useCallback(async () => {
    try {
      const res = await fetch(`/api/init?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: InitResponse = await res.json();
      if (data.type === 'init') {
        const loadedSave: GameSave = {
          ...data.save,
          maxStage: data.save.maxStage || data.save.stage || 1,
          stageProgress: data.save.stageProgress || 0,
          inventory: data.save.inventory || [],
          warrior: { ...data.save.warrior, xp: data.save.warrior?.xp || 0, skills: data.save.warrior?.skills || [], skillLevels: data.save.warrior?.skillLevels || {}, equipped: data.save.warrior?.equipped || {} },
          archer: { ...data.save.archer, xp: data.save.archer?.xp || 0, skills: data.save.archer?.skills || [], skillLevels: data.save.archer?.skillLevels || {}, equipped: data.save.archer?.equipped || {} },
        };
        setSave(loadedSave);
        setUsername(data.username);
        setPostId(data.postId);
        setIsModerator(!!data.isModerator);
        
        if (data.marketPost) {
          setMarketPost(data.marketPost);
        } else {
          setMarketPost(null);
        }

        if (data.offlineTimeSeconds && data.offlineTimeSeconds > 0 && data.save.hasChosenClass) {
          setOfflineProgress({
            gold: data.offlineGoldEarned || 0,
            xp: data.offlineXpEarned || 0,
            levels: data.offlineLevelUp || 0,
            items: data.offlineItemsDropped || [],
            seconds: data.offlineTimeSeconds,
          });
        } else {
          setOfflineProgress(null);
        }
      }
    } catch (err) {
      console.error('Failed to load initial state', err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load initial state
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadState();
  }, [loadState]);

  // Save state helper
  const persistState = useCallback(async (stateToSave: GameSave) => {
    try {
      const res = await fetch('/api/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(stateToSave),
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => null);
        if (errorData?.message === 'wiped') {
          void loadState();
          return;
        }
        throw new Error(`HTTP ${res.status}`);
      }
      const data: SaveResponse = await res.json();
      if (data.status === 'success' && data.save) {
        setSave(prev => {
          const newSave = { ...prev };
          
          // 1. Sync claimable sales
          newSave.claimableSales = data.save.claimableSales;
          
          // 2. Sync inventory safely
          if (prev.inventory && data.save.inventory) {
            const serverIds = new Set(data.save.inventory.map(i => i.id));
            
            // Remove items that the server removed (e.g. sold on market)
            newSave.inventory = prev.inventory.filter(item => {
              if (item.isListed && !serverIds.has(item.id)) {
                return false;
              }
              return true;
            });
            
            // Add items that the server added (e.g. recently bought items rescued by server)
            const localIds = new Set(newSave.inventory.map(i => i.id));
            for (const serverItem of data.save.inventory) {
              if (('boughtAt' in serverItem) && !localIds.has(serverItem.id)) {
                newSave.inventory.push(serverItem);
              }
            }
          }
          
          lastSavedRef.current = JSON.stringify(newSave);
          return newSave;
        });
      }
    } catch (err) {
      console.error('Failed to save state to server', err);
    }
  }, [loadState]);

  // Save debouncing or periodic autosave
  const lastSavedRef = useRef<string>(JSON.stringify(DEFAULT_SAVE));
  useEffect(() => {
    if (loading || !postId) return;
    
    const interval = setInterval(() => {
      const currentStr = JSON.stringify(saveRef.current);
      if (currentStr !== lastSavedRef.current) {
        lastSavedRef.current = currentStr;
        void persistState(saveRef.current);
      }
    }, 8000); // Autosave every 8 seconds if there are changes

    return () => clearInterval(interval);
  }, [loading, postId, persistState]);

  // Quick save function for manual triggers
  const triggerSave = useCallback((updatedSave: GameSave) => {
    setSave(updatedSave);
    lastSavedRef.current = JSON.stringify(updatedSave);
    void persistState(updatedSave);
  }, [persistState]);

  const selectCharacter = useCallback((char: 'warrior' | 'archer') => {
    setSave(prev => {
      const updated = { ...prev, activeChar: char };
      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const defeatEnemy = useCallback((goldGained: number) => {
    let droppedChest = false;
    const now = Date.now();
    const saveState = saveRef.current;
    let nextRollTime = saveState.nextDropRollTime || 0;
    
    // Check if 15 mins (900000ms) have passed
    if (now >= nextRollTime) {
      nextRollTime = now + 900000; // Reset timer for next 15 mins
      if (Math.random() < 0.5) { // 50% chance like offline
        droppedChest = true;
      }
    }

    setSave((prev: any) => {
      const currentMaxStage = prev.maxStage || prev.stage || 1;
      let nextStage = prev.stage;
      let nextMaxStage = currentMaxStage;

      let nextStageProgress = (prev.stageProgress || 0) + 1;

      if (nextStageProgress >= 10) {
        nextStageProgress = 0;
        if (prev.stage === currentMaxStage) {
          if (currentMaxStage < 10) {
            nextStage = prev.stage + 1;
            nextMaxStage = nextStage;
          }
        } else {
          // If farming old stages, we don't automatically jump to the next stage unless they just beat the max stage.
          // Wait, actually let's just reset progress to 0 and let them farm it again, or move them forward?
          // The user usually manually selects stages. We'll leave them on the current stage but reset progress.
        }
      }

      const isBoss = nextStageProgress === 0;
      const baseXp = Math.round(4 * prev.stage);
      const xpGained = isBoss ? baseXp * 3 : baseXp;

      const activeChar = prev.activeChar;
      const charData = { ...prev[activeChar] };
      let xp = (charData.xp || 0) + xpGained;
      let level = charData.level;
      let maxHp = charData.maxHp;
      let atk = charData.atk;

      while (true) {
        const nextLevelXp = Math.round(100 * Math.pow(1.3, level - 1));
        if (xp >= nextLevelXp) {
          xp -= nextLevelXp;
          level += 1;
          maxHp = Math.round(maxHp * 1.03);
          atk = Math.round(atk * 1.03);
        } else {
          break;
        }
      }

      const updatedChar = {
        ...charData,
        level,
        xp,
        maxHp,
        atk,
      };

      let inventory = prev.inventory || [];
      if (droppedChest) {
        const newItem = generateRandomEquipment(prev.stage, activeChar, isBoss, false);
        inventory = [...inventory, newItem];
      }

      const updated = {
        ...prev,
        gold: prev.gold + goldGained,
        stage: nextStage,
        maxStage: nextMaxStage,
        stageProgress: nextStageProgress,
        inventory,
        nextDropRollTime: nextRollTime,
        [activeChar]: updatedChar,
      };

      triggerSave(updated);
      return updated;
    });

    return droppedChest;
  }, [triggerSave]);

  const handlePlayerDefeated = useCallback(() => {
    setSave((prev: any) => {
      const prevStage = prev.stage;
      const nextStage = Math.max(1, prevStage - 1);
      const updated = {
        ...prev,
        stage: nextStage,
        stageProgress: 0,
      };
      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const setStage = useCallback((stageNum: number) => {
    setSave(prev => {
      const cappedStage = Math.min(10, stageNum);
      if (prev.stage === cappedStage) return prev;
      const updated = { ...prev, stage: cappedStage, stageProgress: 1 };
      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const unlockSkill = useCallback((char: 'warrior' | 'archer', skillId: string) => {
    setSave(prev => {
      const charData = prev[char];

      // Find skill details
      const skill = CLASS_SKILLS[char]?.find(s => s.id === skillId);
      if (!skill) return prev;

      // Check level prerequisite
      if (charData.level < skill.unlockedAtLevel) return prev;

      // Get current level
      const currentLevel = getSkillLevel(charData, skillId);

      // Check if already at max level
      if (currentLevel >= skill.maxLevel) return prev;

      // Calculate cost for next level
      const upgradeCost = getSkillUpgradeCost(skill, currentLevel);

      // Check if can afford
      if (prev.gold < upgradeCost) return prev;

      // Upgrade skill level
      const newSkillLevels = { ...(charData.skillLevels || {}) };
      newSkillLevels[skillId] = currentLevel + 1;

      // Keep backward-compatible skills array in sync
      const newSkills = charData.skills ? [...charData.skills] : [];
      if (!newSkills.includes(skillId)) {
        newSkills.push(skillId);
      }

      const updatedChar = {
        ...charData,
        skills: newSkills,
        skillLevels: newSkillLevels,
      };

      const updated = {
        ...prev,
        gold: prev.gold - upgradeCost,
        [char]: updatedChar,
      };

      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const resetSave = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/reset-save', { method: 'POST' });
      if (res.ok) {
        await loadState();
      }
    } catch (e) {
      console.error('Failed to reset save', e);
    } finally {
      setLoading(false);
    }
  }, [loadState]);

  const cheatLevel4 = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/cheat-level-4', { method: 'POST' });
      if (res.ok) {
        await loadState();
      }
    } catch (e) {
      console.error('Failed to apply cheat save', e);
    } finally {
      setLoading(false);
    }
  }, [loadState]);

  const giveModChest = useCallback(() => {
    setSave(prev => {
      const isBoss = prev.stageProgress === 9;
      const newItem = generateRandomEquipment(prev.stage, prev.activeChar, isBoss, false);
      const inventory = prev.inventory ? [...prev.inventory, newItem] : [newItem];
      const updated = { ...prev, inventory };
      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const sellItem = useCallback(async (itemId: string, price: number) => {
    setLoading(true);
    try {
       const res = await fetch('/api/market/sell', {
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ itemId, price })
       });
       if (res.ok) {
         const data = await res.json();
         if (data.status === 'success') {
            setSave(data.save);
         }
       }
    } catch(e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  const buyMarketItem = useCallback(async (targetPostId?: string) => {
     setLoading(true);
     try {
       const res = await fetch('/api/market/buy', { 
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ targetPostId })
       });
       if (res.ok) {
         const data = await res.json();
         if (data.status === 'success' && data.save) {
           triggerSave(data.save);
           if (!targetPostId) {
             setMarketPost(prev => prev ? { ...prev, status: 'sold' } : null);
           }
           return true;
         }
       }
       return false;
     } catch (e) {
       console.error(e);
       return false;
     } finally {
       setLoading(false);
     }
  }, [triggerSave]);

  const claimMarketGold = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/market/claim', { method: 'POST' });
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success' && data.save) {
          triggerSave(data.save);
          return true;
        }
      }
      return false;
    } catch(e) {
      console.error(e);
      return false;
    } finally {
      setLoading(false);
    }
  }, [triggerSave]);

  const cancelMarketItem = useCallback(async (targetPostId?: string) => {
     setLoading(true);
     try {
       const res = await fetch('/api/market/cancel', { 
         method: 'POST',
         headers: { 'Content-Type': 'application/json' },
         body: JSON.stringify({ targetPostId })
       });
       if (res.ok) {
         const data = await res.json();
         if (data.status === 'success' && data.save) {
           triggerSave(data.save);
           if (!targetPostId) {
             setMarketPost(null);
           }
           return true;
         }
       }
       return false;
     } catch (e) {
       console.error(e);
       return false;
     } finally {
       setLoading(false);
     }
  }, [triggerSave]);

  const adminWipeData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/wipe-data', { method: 'POST' });
      if (res.ok) {
        console.log("Global wipe triggered. All players will be reset on their next load.");
        await loadState(); // reload our own state to see it wipe
        return true;
      } else {
        const data = await res.json().catch(() => null);
        console.error(`Failed to wipe data: ${data?.message || res.status}`);
        return false;
      }
    } catch (e) {
      console.error(`Network error wiping data: ${e}`);
      return false;
    } finally {
      setLoading(false);
    }
  }, [loadState]);

  const adminClearMarket = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/clear-market', { method: 'POST' });
      if (res.ok) {
        console.log("Market cleared globally.");
        return true;
      } else {
        const data = await res.json().catch(() => null);
        console.error(`Failed to clear market: ${data?.message || res.status}`);
        return false;
      }
    } catch (e) {
      console.error(`Network error clearing market: ${e}`);
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  const clearOfflineProgress = useCallback(() => {
    setOfflineProgress(null);
  }, []);

  const loadMarketListings = useCallback(async () => {
    try {
      const res = await fetch('/api/market/listings');
      if (res.ok) {
        const data = await res.json();
        if (data.status === 'success') {
          return data.listings as (import('../../shared/api').MarketPostData & { postId: string })[];
        }
      }
      return [];
    } catch (e) {
      console.error(e);
      return [];
    }
  }, []);

  const equipItem = useCallback((itemId: string) => {
    setSave(prev => {
      const inventory = prev.inventory || [];
      const itemToEquip = inventory.find(i => i.id === itemId);
      if (!itemToEquip || itemToEquip.isListed) return prev;

      const activeChar = prev.activeChar;
      if (itemToEquip.classRestriction && itemToEquip.classRestriction !== activeChar) return prev;
      const charData = prev[activeChar];
      const equipped = charData.equipped || {};

      const currentEquippedItem = equipped[itemToEquip.slot];
      const newInventory = inventory.filter(i => i.id !== itemId);
      if (currentEquippedItem) {
        newInventory.push(currentEquippedItem);
      }

      const updatedChar = {
        ...charData,
        equipped: {
          ...equipped,
          [itemToEquip.slot]: itemToEquip
        }
      };

      const updated = {
        ...prev,
        inventory: newInventory,
        [activeChar]: updatedChar
      };

      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const unequipItem = useCallback((slot: EquipmentSlot) => {
    setSave(prev => {
      const activeChar = prev.activeChar;
      const charData = prev[activeChar];
      const equipped = charData.equipped || {};
      const itemToUnequip = equipped[slot];
      if (!itemToUnequip) return prev;

      const newEquipped = { ...equipped };
      delete newEquipped[slot];

      const newInventory = prev.inventory ? [...prev.inventory, itemToUnequip] : [itemToUnequip];

      const updatedChar = {
        ...charData,
        equipped: newEquipped
      };

      const updated = {
        ...prev,
        inventory: newInventory,
        [activeChar]: updatedChar
      };

      triggerSave(updated);
      return updated;
    });
  }, [triggerSave]);

  const forgeItems = useCallback((itemIds: string[]) => {
    const saveState = saveRef.current;
    const inventory = saveState.inventory || [];
    const itemsToForge = inventory.filter(i => itemIds.includes(i.id) && !i.isListed);
    
    if (itemsToForge.length !== 6) return null;
    
    const firstItem = itemsToForge[0];
    if (!firstItem) return null;
    const allSame = itemsToForge.every(i => i.rarity === firstItem.rarity && i.itemLevel === firstItem.itemLevel);
    if (!allSame) return null;

    const rarityProgression: Record<string, string> = {
      'common': 'uncommon',
      'uncommon': 'rare',
      'rare': 'epic',
      'epic': 'legendary',
      'legendary': 'legendary'
    };

    let newRarity = rarityProgression[firstItem.rarity] as 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
    let newLevel = firstItem.itemLevel;
    if (firstItem.rarity === 'legendary') {
      newLevel = Math.min(20, newLevel + 5);
    }

    const activeChar = saveState.activeChar;
    const newItem = generateRandomEquipment(saveState.stage || 1, activeChar, true, false, newRarity, newLevel);

    setSave(prev => {
      const currentInv = prev.inventory || [];
      const stillValid = itemIds.every(id => currentInv.some(i => i.id === id && !i.isListed));
      if (!stillValid) return prev;

      const newInventory = currentInv.filter(i => !itemIds.includes(i.id));
      newInventory.push(newItem);

      const updated = {
        ...prev,
        inventory: newInventory
      };

      triggerSave(updated);
      return updated;
    });
    
    return newItem;
  }, [triggerSave]);

  return {
    loading,
    save,
    username,
    marketPost,
    isModerator,
    offlineProgress,
    clearOfflineProgress,
    selectCharacter,
    defeatEnemy,
    setStage,
    unlockSkill,
    equipItem,
    unequipItem,
    resetSave,
    cheatLevel4,
    giveModChest,
    sellItem,
    buyMarketItem,
    claimMarketGold,
    cancelMarketItem,
    adminWipeData,
    adminClearMarket,
    loadMarketListings,
    forgeItems,
    handlePlayerDefeated,
    loadState,
    // Direct manual update for custom scene integration
    setSave: triggerSave,
  } as const;
};
