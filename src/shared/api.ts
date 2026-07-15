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
  classRestriction?: 'warrior' | 'archer';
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
  activeChar: 'warrior' | 'archer' | 'aventurero' | 'lanzero' | 'arquera';
  hasChosenClass?: boolean;
  stage: number;
  maxStage?: number;
  stageProgress?: number;
  warrior?: CharacterSave;
  archer?: CharacterSave;
  aventurero?: CharacterSave;
  lanzero?: CharacterSave;
  arquera?: CharacterSave;
  lastSaveTime?: number;
  inventory?: EquipmentItem[];
  nextDropRollTime?: number;
  wipeGeneration?: number;
  claimableSales?: { itemName: string; price: number; timestamp: number; rarity: string; }[];
};

export type MarketPostData = {
  seller: string;
  item: EquipmentItem;
  price: number;
  status: 'for_sale' | 'sold' | 'cancelled';
  wipeGeneration?: number;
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
  warrior: [
    {
      id: 'spear_flurry',
      name: 'Spear Flurry',
      description: 'Deals 3x base damage.',
      baseCooldown: 6000,
      costBase: 150,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+30% damage',
      icon: '🌪️',
      unlockedAtLevel: 5
    },
    {
      id: 'momentum',
      name: 'Momentum',
      description: 'Defense x2 for 10s.',
      baseCooldown: 15000,
      costBase: 200,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+1 sec duration',
      icon: '🛡️',
      unlockedAtLevel: 15
    }
  ],
  archer: [
    {
      id: 'arrow_volley',
      name: 'Arrow Volley',
      description: 'Deals 3x base damage.',
      baseCooldown: 6000,
      costBase: 150,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+30% damage',
      icon: '🏹',
      unlockedAtLevel: 5
    },
    {
      id: 'wind_blessing',
      name: 'Wind Blessing',
      description: 'Attack Speed x2 for 10s.',
      baseCooldown: 15000,
      costBase: 200,
      costMultiplier: 1.5,
      maxLevel: 50,
      perLevelEffect: '+1 sec duration',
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

export function generateRandomEquipment(stage: number, activeChar: 'warrior' | 'archer', isBossDrop: boolean = false, isOffline: boolean = false, forcedRarity?: 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary', forcedLevel?: number): EquipmentItem {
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

  let classRestriction: 'warrior' | 'archer' | undefined = undefined;
  if (slot === 'arma_principal' || slot === 'arma_secundaria') {
    const classes: ('warrior' | 'archer')[] = ['warrior', 'archer'];
    classRestriction = classes[Math.floor(Math.random() * classes.length)];
  }

  const namePrefix = rarity === 'common' ? 'Common' : rarity === 'uncommon' ? 'Uncommon' : rarity === 'rare' ? 'Rare' : 'Epic';
  
  const targetClass = classRestriction || activeChar;
  const slotNames: Record<EquipmentSlot, string[]> = {
    casco: ['Helmet', 'Hood', 'Mask'],
    armadura: ['Chestplate', 'Armor', 'Cloak'],
    arma_principal: targetClass === 'warrior' ? ['Combat Spear', 'Pike'] : ['Longbow', 'Hunting Bow'],
    arma_secundaria: targetClass === 'warrior' ? ['Light Shield', 'Buckler'] : ['Quiver', 'Steel Arrows'],
    guantes: ['Gauntlets', 'Gloves', 'Bracers'],
    botas: ['Greaves', 'Boots', 'Sandals'],
    anillo: ['Ring', 'Band'],
    collar: ['Amulet', 'Necklace', 'Talisman'],
    brazalete: ['Bracelet', 'Armband'],
    aretes: ['Earrings', 'Studs']
  };

  const nameList = slotNames[slot];
  const baseName = nameList[Math.floor(Math.random() * nameList.length)];

  const result: EquipmentItem = {
    id: `${slot}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    name: `${baseName} (${namePrefix} Lv ${itemLevel})`,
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

export function getItemIconUrl(item: EquipmentItem): string {
  let lvlIdx = 1;
  if (item.itemLevel >= 20) lvlIdx = 5;
  else if (item.itemLevel >= 15) lvlIdx = 4;
  else if (item.itemLevel >= 10) lvlIdx = 3;
  else if (item.itemLevel >= 5) lvlIdx = 2;

  let categoryDir = '';
  let categoryPrefix = '';

  if (item.slot === 'arma_principal') {
    if (item.classRestriction === 'warrior') { categoryDir = '01. Swords'; categoryPrefix = 'swords'; }
    else { categoryDir = '03. Bows'; categoryPrefix = 'bows'; }
  } else if (item.slot === 'arma_secundaria') {
    if (item.classRestriction === 'warrior') { categoryDir = '02. Shields'; categoryPrefix = 'shields'; }
    else { categoryDir = '04. Arrows'; categoryPrefix = 'arrows'; }
  } else if (item.slot === 'casco') { categoryDir = '05. Helmets'; categoryPrefix = 'helmets'; }
  else if (item.slot === 'armadura') { categoryDir = '06. Chestplates'; categoryPrefix = 'chestplates'; }
  else if (item.slot === 'guantes') { categoryDir = '07. Gloves'; categoryPrefix = 'gloves'; }
  else if (item.slot === 'botas') { categoryDir = '08. Boots'; categoryPrefix = 'boots'; }
  else if (item.slot === 'aretes') { categoryDir = '09. Earrings'; categoryPrefix = 'earings'; }
  else if (item.slot === 'collar') { categoryDir = '10. Necklaces'; categoryPrefix = 'necklaces'; }
  else if (item.slot === 'brazalete') { categoryDir = '11. Bracelets'; categoryPrefix = 'bracelets'; }
  else if (item.slot === 'anillo') { categoryDir = '12. Rings'; categoryPrefix = 'rings'; }
  
  if (!categoryDir) return ''; 

  return `/03. Equippable/${categoryDir}/03. Equippable_${categoryPrefix}_${lvlIdx}.png`;
}
