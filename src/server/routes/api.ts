import { Hono } from 'hono';
import { context, redis, reddit } from '@devvit/web/server';
import { getSkillLevel, generateRandomEquipment } from '../../shared/api';
import type { GameSave, InitResponse, SaveResponse, EquipmentItem } from '../../shared/api';

type ErrorResponse = {
  status: 'error';
  message: string;
};

const DEFAULT_SAVE: GameSave = {
  gold: 0,
  activeChar: 'warrior',
  stage: 1,
  maxStage: 1,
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

export const api = new Hono();

api.get('/init', async (c) => {
  const { postId } = context;

  if (!postId) {
    console.error('API Init Error: postId not found in devvit context');
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required but missing from context',
      },
      400
    );
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    // Load progress specific to this user globally
    const saveKey = `save:global:${subredditName}:${username}`;
    // Check global wipe generation
    const wipeGenStr = await redis.get(`global_wipe_generation:${subredditName}`) || '0';
    const currentWipeGen = parseInt(wipeGenStr, 10);

    let rawSave = await redis.get(saveKey);
    let save: GameSave = { ...DEFAULT_SAVE, wipeGeneration: currentWipeGen };

    if (!rawSave) {
      // Migration from old post-specific save
      const oldSaveKey = `save:${postId}:${username}`;
      const oldRawSave = await redis.get(oldSaveKey);
      if (oldRawSave) {
        rawSave = oldRawSave;
        await redis.set(saveKey, oldRawSave);
      }
    }

    if (rawSave) {
      try {
        save = JSON.parse(rawSave);
        save = {
          ...DEFAULT_SAVE,
          ...save,
          inventory: save.inventory || [],
          warrior: { ...DEFAULT_SAVE.warrior, ...save.warrior, xp: save.warrior?.xp || 0, skills: save.warrior?.skills || [], skillLevels: save.warrior?.skillLevels || {}, equipped: save.warrior?.equipped || {} },
          archer: { ...DEFAULT_SAVE.archer, ...save.archer, xp: save.archer?.xp || 0, skills: save.archer?.skills || [], skillLevels: save.archer?.skillLevels || {}, equipped: save.archer?.equipped || {} },
        };
        // Check for wipe. Undefined defaults to 0.
        if ((save.wipeGeneration || 0) !== currentWipeGen) {
          save = { ...DEFAULT_SAVE, wipeGeneration: currentWipeGen };
          await redis.set(saveKey, JSON.stringify(save));
        }
      } catch (e) {
        console.error('Failed to parse save, resetting to default', e);
        save = { ...DEFAULT_SAVE, wipeGeneration: currentWipeGen };
        await redis.set(saveKey, JSON.stringify(save));
      }
    } else {
      // First time save creation
      await redis.set(saveKey, JSON.stringify(save));
    }

    let offlineGoldEarned = 0;
    let offlineTimeSeconds = 0;
    let offlineXpEarned = 0;
    let offlineLevelUp = 0;
    let offlineItemsDropped: EquipmentItem[] = [];

    if (save.lastSaveTime) {
      const diffMs = Date.now() - save.lastSaveTime;
      const diffSec = Math.floor(diffMs / 1000);
      if (diffSec >= 1) {
        const farmStage = Math.max(1, save.stage - 1);
        const enemyHp = Math.round(50 * Math.pow(1.4, farmStage));
        const activeChar = save.activeChar;
        const charData = save[activeChar];
        if (!charData) continue;

        const playerAtk = charData.atk;
        const attackSpeed = charData.attackSpeed;
        const dps = playerAtk * attackSpeed;
        const timeToKill = Math.max(0.5, enemyHp / Math.max(1, dps));

        const baseGold = Math.round(5 * Math.pow(1.3, farmStage) * (1 + (charData.level - 1) * 0.15));
        const baseXp = Math.round(4 * Math.pow(1.3, farmStage));
        let goldPerEnemy = baseGold;
        const goldSkillLevel = getSkillLevel(charData, 't2_gold');
        if (goldSkillLevel > 0) {
          goldPerEnemy = Math.round(goldPerEnemy * (1 + 0.15 * goldSkillLevel));
        }
        
        const goldPerSecond = goldPerEnemy / (timeToKill + 2.2);
        offlineTimeSeconds = Math.min(diffSec, 43200); // Capped at 12 hours
        offlineGoldEarned = Math.round(goldPerSecond * offlineTimeSeconds);
        
        const enemiesKilled = Math.floor(offlineTimeSeconds / (timeToKill + 2.2));

        // XP calculation
        const baseXp = Math.round(4 * farmStage);
        offlineXpEarned = enemiesKilled * baseXp;

        let xp = (charData.xp || 0) + offlineXpEarned;
        let level = charData.level;
        let maxHp = charData.maxHp;
        let atk = charData.atk;
        const initialLevel = level;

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

        offlineLevelUp = level - initialLevel;
        charData.xp = xp;
        charData.level = level;
        charData.maxHp = maxHp;
        charData.atk = atk;
        save[activeChar] = charData;

        // Chest drop: chance of a chest drop every 15 minutes offline
        if (offlineTimeSeconds >= 900) {
          const fifteenMinChunks = Math.floor(offlineTimeSeconds / 900);
          let dropCount = 0;
          for (let i = 0; i < fifteenMinChunks; i++) {
             // 50% chance to drop a chest per 15 minutes offline
             if (Math.random() < 0.5) dropCount++;
          }
          dropCount = Math.min(dropCount, 20); // Cap just in case
          for (let i = 0; i < dropCount; i++) {
             const newItem = generateRandomEquipment(farmStage, activeChar, false, true); // No jewelry offline
             offlineItemsDropped.push(newItem);
          }
          if (offlineItemsDropped.length > 0) {
            save.inventory = save.inventory ? [...save.inventory, ...offlineItemsDropped] : [...offlineItemsDropped];
          }
        }

        save.gold += offlineGoldEarned;
        save.lastSaveTime = Date.now();
        await redis.set(saveKey, JSON.stringify(save));
      }
    }

    if (!save.lastSaveTime) {
      save.lastSaveTime = Date.now();
      await redis.set(saveKey, JSON.stringify(save));
    }

    let isModerator = false;
    try {
      if (context.subredditName) {
        const modsList = await reddit.getModerators({
          subredditName: context.subredditName,
          username,
        }).all();
        isModerator = modsList.length > 0;
      }
    } catch (e) {
      console.error('Failed to retrieve moderators', e);
    }

    let marketPost: import('../../shared/api').MarketPostData | undefined;
    try {
      const rawMarket = await redis.get(`market:${postId}`);
      if (rawMarket) {
        marketPost = JSON.parse(rawMarket);
        if (marketPost && (marketPost.wipeGeneration || 0) !== currentWipeGen) {
          marketPost.status = 'cancelled';
        }
      }
    } catch (e) {
      console.error('Failed to parse market post', e);
    }

    return c.json<InitResponse>({
      type: 'init',
      postId: postId,
      username,
      save,
      isModerator,
      offlineGoldEarned: offlineGoldEarned > 0 ? offlineGoldEarned : undefined,
      offlineXpEarned: offlineXpEarned > 0 ? offlineXpEarned : undefined,
      offlineLevelUp: offlineLevelUp > 0 ? offlineLevelUp : undefined,
      offlineItemsDropped: offlineItemsDropped.length > 0 ? offlineItemsDropped : undefined,
      offlineTimeSeconds: offlineTimeSeconds > 0 ? offlineTimeSeconds : undefined,
      marketPost,
    });
  } catch (error) {
    console.error(`API Init Error for post ${postId}:`, error);
    let errorMessage = 'Unknown error during initialization';
    if (error instanceof Error) {
      errorMessage = `Initialization failed: ${error.message}`;
    }
    return c.json<ErrorResponse>(
      { status: 'error', message: errorMessage },
      400
    );
  }
});

api.post('/admin/wipe-data', async (c) => {
  const { postId } = context;
  if (!postId) return c.json<ErrorResponse>({ status: 'error', message: 'No postId' }, 400);

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';

    let isMod = false;
    if (context.subredditName) {
      const modsList = await reddit.getModerators({
        subredditName: context.subredditName,
      }).all();
      isMod = modsList.some(m => m.username === username);
    }
    
    if (!isMod) return c.json<ErrorResponse>({ status: 'error', message: 'Not authorized' }, 403);

    const wipeGenKey = `global_wipe_generation:${subredditName}`;
    const wipeGenStr = await redis.get(wipeGenKey) || '0';
    const nextWipeGen = parseInt(wipeGenStr, 10) + 1;
    
    // Increment the global generation
    await redis.set(wipeGenKey, nextWipeGen.toString());
    
    // Clear the global market index
    await redis.del('market:global_listings');
    
    return c.json({ status: 'success' });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to wipe data' }, 500);
  }
});

api.post('/admin/clear-market', async (c) => {
  const { postId } = context;
  if (!postId) return c.json<ErrorResponse>({ status: 'error', message: 'No postId' }, 400);

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';

    let isMod = false;
    if (context.subredditName) {
      const modsList = await reddit.getModerators({
        subredditName: context.subredditName,
      }).all();
      isMod = modsList.some(m => m.username === username);
    }
    
    if (!isMod) return c.json<ErrorResponse>({ status: 'error', message: 'Not authorized' }, 403);

    // Clear the global market index
    await redis.del('market:global_listings');
    
    return c.json({ status: 'success' });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to clear market' }, 500);
  }
});

api.post('/save', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: 'postId is required',
      },
      400
    );
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const saveKey = `save:global:${subredditName}:${username}`;
    const body = await c.req.json<GameSave>();
    
    const wipeGenStr = await redis.get(`global_wipe_generation:${subredditName}`) || '0';
    const currentWipeGen = parseInt(wipeGenStr, 10);

    if ((body.wipeGeneration || 0) !== currentWipeGen) {
      return c.json<ErrorResponse>({ status: 'error', message: 'wiped' }, 400);
    }

    // Fetch existing save to prevent client from overwriting server-authoritative fields (like claimableSales and sold items)
    const rawExisting = await redis.get(saveKey);
    let existingSave: GameSave | null = null;
    if (rawExisting) {
      existingSave = JSON.parse(rawExisting);
      
      // Preserve claimableSales from the server (client never adds to this, only server does)
      body.claimableSales = existingSave.claimableSales || [];
      
      // Prevent "ghost" items from returning to seller's inventory
      // If client submits an item as isListed=true, but the server no longer has it in inventory, it was sold!
      if (body.inventory && existingSave.inventory) {
        const existingIds = new Set(existingSave.inventory.map((i: any) => i.id));
        body.inventory = body.inventory.filter((item: any) => {
          if (item.isListed && !existingIds.has(item.id)) {
            return false; // Item was sold, do not save it back!
          }
          return true;
        });

        // Restore items that were BOUGHT very recently (last 60s) but missing from client
        // This prevents the buyer's autosave from erasing their own purchase
        const recentBoughtItems = existingSave.inventory.filter((i: any) => i.boughtAt && (Date.now() - i.boughtAt < 60000));
        if (recentBoughtItems.length > 0) {
          const clientIds = new Set(body.inventory.map((i: any) => i.id));
          for (const item of recentBoughtItems) {
            if (!clientIds.has(item.id)) {
              body.inventory.push(item);
            }
          }
        }
      }
    }

    // Simple verification/fallback
    const save: GameSave = {
      gold: typeof body.gold === 'number' ? body.gold : 0,
      activeChar: ['warrior', 'archer', 'aventurero', 'lanzero', 'arquera'].includes(body.activeChar) ? body.activeChar : 'warrior',
      hasChosenClass: body.hasChosenClass === true,
      stage: typeof body.stage === 'number' ? body.stage : 1,
      maxStage: typeof body.maxStage === 'number' ? body.maxStage : undefined,
      inventory: body.inventory || [],
      warrior: body.warrior || DEFAULT_SAVE.warrior,
      archer: body.archer || DEFAULT_SAVE.archer,
      aventurero: body.aventurero,
      lanzero: body.lanzero,
      arquera: body.arquera,
      lastSaveTime: Date.now(),
      wipeGeneration: currentWipeGen,
      claimableSales: body.claimableSales,
      nextDropRollTime: body.nextDropRollTime,
    };

    await redis.set(saveKey, JSON.stringify(save));

    return c.json<SaveResponse>({
      status: 'success',
      save,
    });
  } catch (error) {
    console.error('Failed to save game state:', error);
    return c.json<ErrorResponse>(
      {
        status: 'error',
        message: error instanceof Error ? error.message : 'Unknown save error',
      },
      500
    );
  }
});

api.post('/reset-save', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Missing postId' }, 400);
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const postId = context.postId;
    
    const saveKey = `save:global:${subredditName}:${username}`;
    await redis.del(saveKey);
    
    if (postId) {
      const oldSaveKey = `save:${postId}:${username}`;
      await redis.del(oldSaveKey);
    }
    
    return c.json({ status: 'success' });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Reset failed' }, 500);
  }
});

api.post('/cheat-level-4', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Missing postId' }, 400);
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const saveKey = `save:global:${subredditName}:${username}`;
    const cheatSave: GameSave = {
      gold: 100,
      activeChar: 'warrior',
      stage: 1,
      maxStage: 1,
      inventory: [],
      warrior: {
        level: 4,
        xp: 209,
        maxHp: 180,
        atk: 16, def: 15,
        attackSpeed: 0.6,
        skills: [],
        skillLevels: {},
        equipped: {},
      },
      archer: {
        level: 1,
        maxHp: 80,
        atk: 24, def: 5,
        attackSpeed: 0.8,
        skills: [],
        skillLevels: {},
        equipped: {},
      },
    };
    await redis.set(saveKey, JSON.stringify(cheatSave));
    return c.json({ status: 'success' });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Cheat failed' }, 500);
  }
});

api.post('/market/sell', async (c) => {
  const { postId } = context;
  if (!postId) return c.json<ErrorResponse>({ status: 'error', message: 'No postId' }, 400);

  try {
    const body = await c.req.json<{ itemId: string; price: number }>();
    if (!body.itemId || typeof body.price !== 'number' || body.price <= 0) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Invalid payload' }, 400);
    }
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const saveKey = `save:global:${subredditName}:${username}`;
    const rawSave = await redis.get(saveKey);
    if (!rawSave) return c.json<ErrorResponse>({ status: 'error', message: 'No save found' }, 400);

    const save: GameSave = JSON.parse(rawSave);
    const inventory = save.inventory || [];
    const itemIndex = inventory.findIndex(i => i.id === body.itemId);
    if (itemIndex === -1) return c.json<ErrorResponse>({ status: 'error', message: 'Item not found in inventory' }, 400);

    const item = inventory[itemIndex] as import('../../shared/api').EquipmentItem;
    if (item.isListed) return c.json<ErrorResponse>({ status: 'error', message: 'Item is already listed' }, 400);

    // 1. Create Reddit Post
    const customPost = await reddit.submitCustomPost({
      title: `[MARKET] ${item.name} for ${body.price.toLocaleString()} Gold`,
      subredditName: context.subredditName,
    });

    // 2. Mark item as listed and save
    item.isListed = true;
    item.listedPostId = customPost.id;
    await redis.set(saveKey, JSON.stringify(save));

    // 3. Save market data in redis
    const wipeGenStr = await redis.get(`global_wipe_generation:${subredditName}`) || '0';
    const currentWipeGen = parseInt(wipeGenStr, 10);
    
    const marketData: import('../../shared/api').MarketPostData = {
      seller: username,
      item,
      price: body.price,
      status: 'for_sale',
      wipeGeneration: currentWipeGen
    };
    await redis.set(`market:${customPost.id}`, JSON.stringify(marketData));
    await redis.zAdd('market:global_listings', { member: customPost.id, score: Date.now() });

    // Store lowest price in market for this specific item name
    const lowestPriceKey = `market_min_price:${item.name}`;
    const currentLowest = await redis.get(lowestPriceKey);
    if (!currentLowest || body.price < parseInt(currentLowest)) {
       await redis.set(lowestPriceKey, body.price.toString());
    }

    return c.json({ status: 'success', save, marketPostId: customPost.id });
  } catch (e) {
    console.error('Failed to sell item', e);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to sell item' }, 500);
  }
});

api.post('/market/cancel', async (c) => {
  try {
    const body = await c.req.json<{ targetPostId?: string }>().catch(() => ({ targetPostId: undefined } as { targetPostId?: string }));
    const targetPostId = body.targetPostId || context.postId;
    if (!targetPostId) return c.json<ErrorResponse>({ status: 'error', message: 'No targetPostId' }, 400);

    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const marketKey = `market:${targetPostId}`;
    const rawMarket = await redis.get(marketKey);
    if (!rawMarket) return c.json<ErrorResponse>({ status: 'error', message: 'Market post not found' }, 400);

    const marketData: import('../../shared/api').MarketPostData = JSON.parse(rawMarket);
    if (marketData.seller !== username) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Only the seller can cancel' }, 403);
    }
    if (marketData.status !== 'for_sale') {
      return c.json<ErrorResponse>({ status: 'error', message: 'Item is not for sale' }, 400);
    }

    // 1. Revert in seller's save
    const saveKey = `save:global:${subredditName}:${username}`;
    const rawSave = await redis.get(saveKey);
    let updatedSave = null;
    if (rawSave) {
       const save: GameSave = JSON.parse(rawSave);
       const item = (save.inventory || []).find(i => i.id === marketData.item.id) as import('../../shared/api').EquipmentItem | undefined;
       if (item) {
         item.isListed = false;
         item.listedPostId = undefined;
         await redis.set(saveKey, JSON.stringify(save));
         updatedSave = save;
       }
    }

    // 2. Delete market data
    await redis.del(marketKey);
    await redis.zRem('market:global_listings', [targetPostId]);
    
    // 3. Attempt to delete the Reddit post
    try {
      const post = await reddit.getPostById(targetPostId as `t3_${string}`);
      await post.delete();
    } catch (e) {
      console.warn('Could not delete post', e);
    }
    
    return c.json({ status: 'success', save: updatedSave });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to cancel' }, 500);
  }
});

api.post('/market/buy', async (c) => {
  try {
    const body = await c.req.json<{ targetPostId?: string }>().catch(() => ({ targetPostId: undefined } as { targetPostId?: string }));
    const targetPostId = body.targetPostId || context.postId;
    if (!targetPostId) return c.json<ErrorResponse>({ status: 'error', message: 'No targetPostId' }, 400);

    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    const marketKey = `market:${targetPostId}`;
    const rawMarket = await redis.get(marketKey);
    if (!rawMarket) return c.json<ErrorResponse>({ status: 'error', message: 'Market post not found' }, 400);

    const marketData: import('../../shared/api').MarketPostData = JSON.parse(rawMarket);
    
    const wipeGenStr = await redis.get(`global_wipe_generation:${subredditName}`) || '0';
    const currentWipeGen = parseInt(wipeGenStr, 10);
    if ((marketData.wipeGeneration || 0) !== currentWipeGen) {
      return c.json<ErrorResponse>({ status: 'error', message: 'This item no longer exists (data wiped)' }, 400);
    }

    if (marketData.status !== 'for_sale') {
      return c.json<ErrorResponse>({ status: 'error', message: 'Item is already sold' }, 400);
    }
    if (marketData.seller === username) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Cannot buy your own item' }, 400);
    }

    // 1. Get buyer save
    const buyerSaveKey = `save:global:${subredditName}:${username}`;
    const rawBuyerSave = await redis.get(buyerSaveKey);
    if (!rawBuyerSave) return c.json<ErrorResponse>({ status: 'error', message: 'Buyer save not found' }, 400);
    const buyerSave: GameSave = JSON.parse(rawBuyerSave);

    if (buyerSave.gold < marketData.price) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Not enough gold' }, 400);
    }

    // 2. Deduct gold and add item to buyer
    buyerSave.gold -= marketData.price;
    const boughtItem = { ...marketData.item, isListed: false, listedPostId: undefined, boughtAt: Date.now() };
    buyerSave.inventory = buyerSave.inventory ? [...buyerSave.inventory, boughtItem] : [boughtItem];
    await redis.set(buyerSaveKey, JSON.stringify(buyerSave));

    // 3. Add to seller's claimable sales and remove item from their inventory
    const sellerSaveKey = `save:global:${subredditName}:${marketData.seller}`;
    const rawSellerSave = await redis.get(sellerSaveKey);
    if (rawSellerSave) {
      const sellerSave: GameSave = JSON.parse(rawSellerSave);
      sellerSave.claimableSales = sellerSave.claimableSales || [];
      sellerSave.claimableSales.push({
        itemName: marketData.item.name,
        price: marketData.price,
        timestamp: Date.now(),
        rarity: marketData.item.rarity
      });
      sellerSave.inventory = (sellerSave.inventory || []).filter(i => i.id !== marketData.item.id);
      await redis.set(sellerSaveKey, JSON.stringify(sellerSave));
    }

    // 4. Mark as sold
    marketData.status = 'sold';
    await redis.set(marketKey, JSON.stringify(marketData));
    await redis.zRem('market:global_listings', [targetPostId]);

    return c.json({ status: 'success', save: buyerSave });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to buy item' }, 500);
  }
});

api.post('/market/claim', async (c) => {
  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const subredditName = context.subredditName ?? 'unknown';
    
    const saveKey = `save:global:${subredditName}:${username}`;
    const rawSave = await redis.get(saveKey);
    if (!rawSave) return c.json<ErrorResponse>({ status: 'error', message: 'Save not found' }, 400);
    
    const save: GameSave = JSON.parse(rawSave);
    if (!save.claimableSales || save.claimableSales.length === 0) {
      return c.json<ErrorResponse>({ status: 'error', message: 'Nothing to claim' }, 400);
    }
    
    let totalClaimed = 0;
    for (const sale of save.claimableSales) {
      totalClaimed += sale.price;
    }
    
    save.gold += totalClaimed;
    save.claimableSales = [];
    
    await redis.set(saveKey, JSON.stringify(save));
    return c.json({ status: 'success', save });
  } catch (e) {
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to claim gold' }, 500);
  }
});

api.get('/market/listings', async (c) => {
  try {
    const listingIds = await redis.zRange('market:global_listings', 0, 99);
    if (!listingIds || listingIds.length === 0) {
      return c.json({ status: 'success', listings: [] });
    }
    
    const rawListings = await Promise.all(listingIds.map(id => redis.get(`market:${id.member}`)));
    
    const wipeGenStr = await redis.get(`global_wipe_generation:${context.subredditName ?? 'unknown'}`) || '0';
    const currentWipeGen = parseInt(wipeGenStr, 10);
    
    const listings = rawListings
      .map((raw, idx) => {
        if (!raw || !listingIds || !listingIds[idx]) return null;
        try {
          const parsed = JSON.parse(raw);
          if ((parsed.wipeGeneration || 0) !== currentWipeGen) return null;
          parsed.postId = listingIds[idx].member as `t3_${string}`;
          return parsed;
        } catch {
          return null;
        }
      })
      .filter(l => l !== null && l.status === 'for_sale');
      
    return c.json({ status: 'success', listings });
  } catch (e) {
    console.error('Failed to get market listings', e);
    return c.json<ErrorResponse>({ status: 'error', message: 'Failed to load market listings' }, 500);
  }
});


