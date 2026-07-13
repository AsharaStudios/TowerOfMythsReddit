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
  const [dropCooldownStr, setDropCooldownStr] = useState<string>('');

  useEffect(() => {
    const updateCooldown = () => {
      if (!save.nextDropRollTime) {
        setDropCooldownStr('');
        return;
      }
      const now = Date.now();
      const diff = save.nextDropRollTime - now;
      if (diff <= 0) {
        setDropCooldownStr('🎁 LISTO');
      } else {
        const totalSeconds = Math.floor(diff / 1000);
        const mins = Math.floor(totalSeconds / 60);
        const secs = totalSeconds % 60;
        setDropCooldownStr(`⏳ ${mins}:${secs.toString().padStart(2, '0')}`);
      }
    };
    
    updateCooldown();
    const interval = setInterval(updateCooldown, 1000);
    return () => clearInterval(interval);
  }, [save.nextDropRollTime]);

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

  // Sync stage visual changes separately for text flash animations
  useEffect(() => {
    if (gameRef.current) {
      const scene = gameRef.current.scene.getScene('IdleGameScene') as IdleGameScene | undefined;
      if (scene) {
        scene.events.emit('stage-changed-ui', save.stage);
      }
    }
  }, [save.stage]);

  return (
    <div className="relative w-full overflow-hidden rounded-2xl border-4 border-purple-500/20 bg-slate-950 shadow-2xl shadow-purple-500/10">
      {/* Decorative frame overlay details */}
      <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 rounded-md bg-black/60 px-2.5 py-1 text-[10px] font-bold tracking-widest text-purple-400 uppercase backdrop-blur-xs">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-purple-400"></span>
        Idle Mode
      </div>
      <div className="absolute top-3 right-3 z-10 flex items-center gap-2 rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 shadow-md shadow-amber-500/5 backdrop-blur-xs">
        {dropCooldownStr && (
          <span className="text-xs font-bold text-slate-300 font-mono tracking-wide border-r border-amber-500/30 pr-2 mr-1">
            {dropCooldownStr}
          </span>
        )}
        <span className="text-sm leading-none">💰</span>
        <span className="text-xs font-extrabold text-amber-400 font-mono tracking-wide">
          {save.gold.toLocaleString()}
        </span>
      </div>

      {/* Phaser Canvas Container */}
      <div id="phaser-game-div" className="mx-auto flex aspect-[16/9] w-full items-center justify-center" />
    </div>
  );
};
