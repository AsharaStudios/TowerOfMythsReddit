import { useEffect, useRef, useState } from 'react';
import Phaser from 'phaser';
import { IdleGameScene } from '../phaser/IdleGameScene';
import type { GameSave } from '../../shared/api';

type IdleGameProps = {
  save: GameSave;
  onEnemyDefeated: (gold: number) => boolean;
  onStageAdvanced: (stage: number) => void;
  onPlayerDamaged: (currentHp: number, maxHp: number) => void;
  onPlayerRespawn: () => void;
  onPlayerDefeated: () => void;
  triggerInstaKill?: number;
};

export const IdleGame = ({
  save,
  onEnemyDefeated,
  onStageAdvanced,
  onPlayerDamaged,
  onPlayerRespawn,
  onPlayerDefeated,
  triggerInstaKill,
}: IdleGameProps) => {
  const gameRef = useRef<Phaser.Game | null>(null);

  useEffect(() => {
    if (triggerInstaKill && triggerInstaKill > 0 && gameRef.current) {
      const scene = gameRef.current.scene.getScene('IdleGameScene') as IdleGameScene;
      if (scene) {
        scene.instaKill();
      }
    }
  }, [triggerInstaKill]);

  useEffect(() => {
    // Determine screen sizing. We want it to be responsive, but Phaser 3 fits best in a fixed aspect ratio container.
    // An aspect ratio of 800x450 fits perfectly into standard Devvit expand mode (16:9).
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      width: 800,
      height: 450,
      parent: 'phaser-game-div',
      backgroundColor: '#130a21',
      pixelArt: true,
      antialias: false,
      roundPixels: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      physics: {
        default: 'arcade',
        arcade: {
          gravity: { x: 0, y: 0 },
          debug: false,
        },
      },
      scene: [IdleGameScene],
    };

    const game = new Phaser.Game(config);
    gameRef.current = game;

    // Start scene with initial state and callbacks
    game.scene.start('IdleGameScene', {
      save,
      onEnemyDefeated,
      onStageAdvanced,
      onPlayerDamaged,
      onPlayerRespawn,
      onPlayerDefeated,
    });

    // Cleanup Phaser instance on unmount to prevent canvas duplication/memory leaks
    return () => {
      if (gameRef.current) {
        gameRef.current.destroy(true);
        gameRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync state changes from React to Phaser
  useEffect(() => {
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('IdleGameScene') as IdleGameScene | undefined;
      if (scene) {
        scene.events.emit('update-save', save);
      }
    }
  }, [save]);


  return (
    <div className="relative w-full overflow-hidden bg-black aspect-[16/9] flex items-center justify-center">
      {/* Phaser Canvas Container */}
      <div id="phaser-game-div" className="mx-auto flex w-full h-full items-center justify-center" />
    </div>
  );
};
