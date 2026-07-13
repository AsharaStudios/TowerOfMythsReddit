import { Hono } from 'hono';
import type { UiResponse } from '@devvit/web/shared';
import { context, redis, reddit } from '@devvit/web/server';
import { createPost } from '../core/post';
import type { GameSave } from '../../shared/api';

export const menu = new Hono();

menu.post('/post-create', async (c) => {
  try {
    const post = await createPost();

    return c.json<UiResponse>(
      {
        navigateTo: `https://reddit.com/r/${context.subredditName}/comments/${post.id}`,
      },
      200
    );
  } catch (error) {
    console.error(`Error creating post: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to create post',
      },
      400
    );
  }
});

menu.post('/reset-save', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<UiResponse>({ showToast: 'Error: postId missing.' }, 400);
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const saveKey = `save:${postId}:${username}`;
    await redis.del(saveKey);

    return c.json<UiResponse>(
      {
        showToast: '¡Progreso reiniciado con éxito! Recarga la página.',
      },
      200
    );
  } catch (error) {
    console.error(`Error resetting save: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to reset save',
      },
      500
    );
  }
});

menu.post('/cheat-level-4', async (c) => {
  const { postId } = context;
  if (!postId) {
    return c.json<UiResponse>({ showToast: 'Error: postId missing.' }, 400);
  }

  try {
    const username = (await reddit.getCurrentUsername()) ?? 'anonymous';
    const saveKey = `save:${postId}:${username}`;

    const cheatSave: GameSave = {
      gold: 100,
      activeChar: 'aventurero',
      stage: 1,
      maxStage: 1,
      aventurero: {
        level: 4,
        xp: 209, // 95% of 220 XP needed for level 5
        maxHp: 109,
        atk: 10, def: 10,
        attackSpeed: 1.2,
        skills: [],
      },
      lanzero: {
        level: 1,
        maxHp: 180,
        atk: 10, def: 10,
        attackSpeed: 0.6,
        skills: [],
      },
      arquera: {
        level: 1,
        maxHp: 80,
        atk: 10, def: 10,
        attackSpeed: 0.8,
        skills: [],
      },
    };

    await redis.set(saveKey, JSON.stringify(cheatSave));

    return c.json<UiResponse>(
      {
        showToast: '¡Atajo activado! Aldeano Nivel 4 (95% XP). Recarga la página.',
      },
      200
    );
  } catch (error) {
    console.error(`Error setting cheat save: ${error}`);
    return c.json<UiResponse>(
      {
        showToast: 'Failed to apply cheat save',
      },
      500
    );
  }
});
