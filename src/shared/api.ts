export type EquipmentSlot = 
  | 'casco' 
  | 'armadura' 
  | 'arma_principal' 
  | 'arma_secundaria' 
  | 'guantes' 
  | 'botas' 
  | 'anillo' 
  | 'collar' 
  | 'brazalete'
  | 'aretes';

export type StatType = 'hp' | 'atk' | 'speed' | 'def';

export type EquipmentItem = {
  id: string;
  name: string;
  slot: EquipmentSlot;
  itemLevel: number;
  rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';
  stats: { type: StatType; value: number }[];
  classRestriction?: 'aventurero' | 'lanzero' | 'arquera';
  isListed?: boolean;
  listedPostId?: string;
};

export type CharacterSave = {
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  attackSpeed: number;
  xp?: number;
  skills?: string[];
  skillLevels?: Record<string, number>;
  equipped?: Partial<Record<EquipmentSlot, EquipmentItem>>;
};

export type GameSave = {
  gold: number;
  activeChar: 'aventurero' | 'lanzero' | 'arquera';
  stage: number;
  maxStage?: number;
  aventurero: CharacterSave;
  lanzero: CharacterSave;
  arquera: CharacterSave;
  lastSaveTime?: number;
  inventory?: EquipmentItem[];
  nextDropRollTime?: number;
};

export type MarketPostData = {
  seller: string;
  item: EquipmentItem;
  price: number;
  status: 'for_sale' | 'sold' | 'cancelled';
};

export type InitResponse = {
  type: 'init';
  postId: string;
  username: string;
  save: GameSave;
  isModerator?: boolean;
  offlineGoldEarned?: number;
  offlineXpEarned?: number;
  offlineLevelUp?: number; // levels gained
  offlineItemsDropped?: EquipmentItem[];
  offlineTimeSeconds?: number;
  marketPost?: MarketPostData;
};

export type SaveResponse = {
  status: 'success';
  save: GameSave;
};

export type ClassSkill = {
  id: string;
  name: string;
  description: string;
  baseCooldown: number;
  costBase: number;
  costMultiplier: number;
  maxLevel: number;
  perLevelEffect: string;
  icon: string;
  unlockedAtLevel: number;
};

export const CLASS_SKILLS: Record<string, ClassSkill[]> = {
  aventurero: [
    {
      id: 'golpe_fuerte',
      name: 'Golpe Fuerte',
      description: 'Doble de daño base.',
      baseCooldown: 5000,
      costBase: 100,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+20% de daño',
      icon: '💥',
      unlockedAtLevel: 1
    }
  ],
  lanzero: [
    {
      id: 'rafaga_lanza',
      name: 'Ráfaga de Lanza',
      description: 'Hace 3 veces el daño.',
      baseCooldown: 6000,
      costBase: 150,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+30% de daño',
      icon: '🌪️',
      unlockedAtLevel: 1
    },
    {
      id: 'impetu',
      name: 'Ímpetu',
      description: 'Defensa x2 durante 10s.',
      baseCooldown: 15000,
      costBase: 200,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+1 seg duración',
      icon: '🛡️',
      unlockedAtLevel: 15
    }
  ],
  arquera: [
    {
      id: 'rafaga_flechas',
      name: 'Ráfaga de Flechas',
      description: 'Hace 3 veces el daño.',
      baseCooldown: 6000,
      costBase: 150,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+30% de daño',
      icon: '🏹',
      unlockedAtLevel: 1
    },
    {
      id: 'bendicion_viento',
      name: 'Bendición del Viento',
      description: 'Vel. Ataque x2 por 10s.',
      baseCooldown: 15000,
      costBase: 200,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+1 seg duración',
      icon: '🍃',
      unlockedAtLevel: 15
    }
  ]
};

export function getSkillLevel(char: CharacterSave, skillId: string): number {
  if (char.skillLevels && char.skillLevels[skillId]) {
    return char.skillLevels[skillId];
  }
  return 0;
}

export function getSkillUpgradeCost(skill: ClassSkill, currentLevel: number): number {
  if (currentLevel === 0) return skill.costBase;
  return Math.round(skill.costBase * Math.pow(skill.costMultiplier, currentLevel));
}

export function generateRandomEquipment(stage: number, activeChar: 'aventurero' | 'lanzero' | 'arquera', isBossDrop: boolean = false, isOffline: boolean = false, forcedRarity?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', forcedLevel?: number): EquipmentItem {
  let slots: EquipmentSlot[] = ['casco', 'armadura', 'arma_principal', 'arma_secundaria', 'guantes', 'botas'];
  if (isBossDrop && !isOffline) {
    slots.push('anillo', 'collar', 'brazalete', 'aretes');
  }
  const slot = slots[Math.floor(Math.random() * slots.length)] || 'casco';

  const roll = Math.random() * 100;
  let rarity: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' = forcedRarity || 'common';
  let numStats = 1;

  if (!forcedRarity) {
    if (isBossDrop) {
      if (roll > 95) { rarity = 'epic'; }
      else if (roll > 75) { rarity = 'rare'; }
      else if (roll > 55) { rarity = 'uncommon'; }
    } else {
      if (roll > 98) { rarity = 'epic'; }
      else if (roll > 90) { rarity = 'rare'; }
      else if (roll > 70) { rarity = 'uncommon'; }
    }
  }

  if (rarity === 'common') numStats = 1;
  else if (rarity === 'uncommon') numStats = 2;
  else if (rarity === 'rare') numStats = 3;
  else if (rarity === 'epic') numStats = 4;
  else if (rarity === 'legendary') numStats = 5;

  // Determine item level (1, 5, 10, 15, 20 based on stage)
  let itemLevel = forcedLevel || 1;
  if (!forcedLevel) {
    if (stage >= 20) itemLevel = 20;
    else if (stage >= 15) itemLevel = 15;
    else if (stage >= 10) itemLevel = 10;
    else if (stage >= 5) itemLevel = 5;
  }

  // Base stat type depends on slot
  let baseStatType: StatType = 'hp';
  if (slot === 'arma_principal' || slot === 'anillo') baseStatType = 'atk';
  else if (slot === 'botas' || slot === 'aretes') baseStatType = 'speed';
  else if (slot === 'armadura' || slot === 'arma_secundaria' || slot === 'casco' || slot === 'guantes') baseStatType = 'def';
  else baseStatType = 'hp'; // collar, brazalete

  const allStatTypes: StatType[] = ['hp', 'atk', 'def', 'speed'];
  const stats: { type: StatType; value: number }[] = [];

  for (let i = 0; i < numStats; i++) {
    const sType = i === 0 ? baseStatType : allStatTypes[Math.floor(Math.random() * allStatTypes.length)] || 'hp';
    
    // Scale value by itemLevel and rarity
    let val = 0;
    const rarityMultiplier = rarity === 'common' ? 1 : rarity === 'uncommon' ? 1.5 : rarity === 'rare' ? 2 : 3;
    
    if (sType === 'hp') val = Math.round((20 + itemLevel * 8) * rarityMultiplier * (Math.random() * 0.4 + 0.8));
    else if (sType === 'atk') val = Math.round((3 + itemLevel * 1.5) * rarityMultiplier * (Math.random() * 0.4 + 0.8));
    else if (sType === 'def') val = Math.round((2 + itemLevel * 1.2) * rarityMultiplier * (Math.random() * 0.4 + 0.8));
    else if (sType === 'speed') val = parseFloat(((0.02 + itemLevel * 0.005) * rarityMultiplier * (Math.random() * 0.4 + 0.8)).toFixed(3));

    stats.push({ type: sType, value: val });
  }

  let classRestriction: 'aventurero' | 'lanzero' | 'arquera' | undefined = undefined;
  if (slot === 'arma_principal' || slot === 'arma_secundaria') {
    const classes: ('aventurero' | 'lanzero' | 'arquera')[] = ['aventurero', 'lanzero', 'arquera'];
    classRestriction = classes[Math.floor(Math.random() * classes.length)];
  }

  const namePrefix = rarity === 'common' ? 'Común' : rarity === 'uncommon' ? 'Poco Común' : rarity === 'rare' ? 'Raro' : 'Épico';
  
  const targetClass = classRestriction || activeChar;
  const slotNames: Record<EquipmentSlot, string[]> = {
    casco: ['Yelmo', 'Capucha', 'Máscara'],
    armadura: ['Peto', 'Coraza', 'Capa'],
    arma_principal: targetClass === 'aventurero' ? ['Espada de Hierro', 'Espada Corta'] : targetClass === 'lanzero' ? ['Lanza de Combate', 'Pica'] : ['Arco Largo', 'Arco de Caza'],
    arma_secundaria: targetClass === 'aventurero' ? ['Escudo de Madera', 'Escudo de Hierro'] : targetClass === 'lanzero' ? ['Escudo Ligero', 'Broquel'] : ['Carcaj', 'Flechas de Acero'],
    guantes: ['Guanteletes', 'Guantes', 'Brazales'],
    botas: ['Grebas', 'Botas', 'Sandalias'],
    anillo: ['Anillo', 'Sortija'],
    collar: ['Amuleto', 'Collar', 'Talismán'],
    brazalete: ['Brazalete', 'Banda'],
    aretes: ['Aretes', 'Pendientes']
  };

  const nameList = slotNames[slot];
  const baseName = nameList[Math.floor(Math.random() * nameList.length)];

  const result: EquipmentItem = {
    id: `${slot}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: `${baseName} (${namePrefix} Nvl ${itemLevel})`,
    slot,
    itemLevel,
    rarity,
    stats
  };

  if (classRestriction) {
    result.classRestriction = classRestriction;
  }

  return result;
}

export function getEffectiveStats(char: CharacterSave): CharacterSave & { maxHp: number; atk: number; def: number; attackSpeed: number } {
  let hpMultiplier = 1;
  let atkMultiplier = 1;
  let defMultiplier = 1;
  let speedMultiplier = 1;

  // Skill level bonuses
  const hpLevel = getSkillLevel(char, 't1_hp');
  if (hpLevel > 0) hpMultiplier += 0.10 * hpLevel;

  const atkLevel = getSkillLevel(char, 't1_atk');
  if (atkLevel > 0) atkMultiplier += 0.10 * atkLevel;

  const spdLevel = getSkillLevel(char, 't2_spd');
  if (spdLevel > 0) speedMultiplier += 0.05 * spdLevel;

  const godLevel = getSkillLevel(char, 't3_god');
  if (godLevel > 0) {
    hpMultiplier += 0.15 * godLevel;
    atkMultiplier += 0.15 * godLevel;
    defMultiplier += 0.15 * godLevel;
  }

  // Equipment flat bonuses
  let hpFlatBonus = 0;
  let atkFlatBonus = 0;
  let defFlatBonus = 0;
  let speedFlatBonus = 0;

  if (char.equipped) {
    Object.values(char.equipped).forEach((item) => {
      if (!item) return;
      if (item.stats) {
        item.stats.forEach(stat => {
          if (stat.type === 'hp') hpFlatBonus += stat.value;
          if (stat.type === 'atk') atkFlatBonus += stat.value;
          if (stat.type === 'def') defFlatBonus += stat.value;
          if (stat.type === 'speed') speedFlatBonus += stat.value;
        });
      }
    });
  }

  return {
    ...char,
    maxHp: Math.round(char.maxHp * hpMultiplier) + hpFlatBonus,
    atk: Math.round(char.atk * atkMultiplier) + atkFlatBonus,
    def: Math.round(char.def * defMultiplier) + defFlatBonus,
    attackSpeed: parseFloat((char.attackSpeed * speedMultiplier + speedFlatBonus).toFixed(3))
  };
}
