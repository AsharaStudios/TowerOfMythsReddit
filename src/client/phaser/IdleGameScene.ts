import Phaser from 'phaser';
import type { GameSave, CharacterSave } from '../../shared/api';
import { getEffectiveStats, getSkillLevel, CLASS_SKILLS } from '../../shared/api';

export class IdleGameScene extends Phaser.Scene {
  private activeChar: 'aventurero' | 'lanzero' | 'arquera' = 'aventurero';
  private playerStats!: CharacterSave;
  private currentStage: number = 1;

  // Game Objects
  private playerContainer!: Phaser.GameObjects.Container;
  private enemyContainer!: Phaser.GameObjects.Container;
  
  // Player visual parts
  private pSprite!: Phaser.GameObjects.Sprite;
  private pHpBarBg!: Phaser.GameObjects.Graphics;
  private pHpBarFill!: Phaser.GameObjects.Graphics;
  private pLevelText!: Phaser.GameObjects.Text;
  private pSkillBars!: Phaser.GameObjects.Graphics;
  private skillCooldowns: Record<string, number> = {};


  // Enemy visual parts
  private eSprite!: Phaser.GameObjects.Sprite;
  private eHpBarBg!: Phaser.GameObjects.Graphics;
  private eHpBarFill!: Phaser.GameObjects.Graphics;
  private eSpecialChargeBarBg!: Phaser.GameObjects.Graphics;
  private eSpecialChargeBarFill!: Phaser.GameObjects.Graphics;
  private eNameText!: Phaser.GameObjects.Text;

  // Logic values
  private playerHp: number = 100;
  private playerMaxHp: number = 100;
  private enemyHp: number = 80;
  private enemyMaxHp: number = 80;
  private enemyAtk: number = 5;



  // Buff tracking
  private defBuffEndTime: number = 0;
  private speedBuffEndTime: number = 0;

  // Visuals
  private playerAttackTimer: number = 0;
  private enemyAttackTimer: number = 0;
  private enemySpecialAttackTimer: number = 0;
  private isEnemyChargingSpecial: boolean = false;
  private specialChargeDuration: number = 1500; // 1.5s charge
  private specialChargeElapsed: number = 0;

  // State flags
  private isPlayerAttacking: boolean = false;
  private isEnemyAttacking: boolean = false;
  private isPlayerDead: boolean = false;
  private isEnemyDead: boolean = false;
  private isStageTransitioning: boolean = false;

  // Particle Emitters
  private hitParticles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private magicParticles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private specialParticles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private coinParticles!: Phaser.GameObjects.Particles.ParticleEmitter;



  // React callbacks
  private onEnemyDefeatedCallback?: (gold: number) => boolean;
  private onPlayerDamagedCallback?: (currentHp: number, maxHp: number) => void;
  private onPlayerRespawnCallback?: () => void;
  private onPlayerDefeatedCallback?: () => void;

  constructor() {
    super('IdleGameScene');
  }

  init(data: {
    save: GameSave;
    onEnemyDefeated: (gold: number) => boolean;
    onStageAdvanced: (stage: number) => void;
    onPlayerDamaged: (currentHp: number, maxHp: number) => void;
    onPlayerRespawn: () => void;
    onPlayerDefeated: () => void;
  }) {
    this.activeChar = data.save.activeChar;
    this.playerStats = data.save[this.activeChar];
    this.playerMaxHp = getEffectiveStats(this.playerStats).maxHp;
    this.playerHp = this.playerMaxHp;
    
    this.currentStage = data.save.stage;

    this.onEnemyDefeatedCallback = data.onEnemyDefeated;
    this.onPlayerDamagedCallback = data.onPlayerDamaged;
    this.onPlayerRespawnCallback = data.onPlayerRespawn;
    this.onPlayerDefeatedCallback = data.onPlayerDefeated;

    this.calculateEnemyStats();
  }

  private calculateEnemyStats() {
    const isBoss = this.currentStage % 10 === 0;
    const baseHp = Math.round(70 * Math.pow(1.22, this.currentStage));
    const baseAtk = Math.round(4 * Math.pow(1.15, this.currentStage));

    if (isBoss) {
      this.enemyMaxHp = baseHp * 3;
      this.enemyAtk = Math.round(baseAtk * 1.6);
    } else {
      this.enemyMaxHp = baseHp;
      this.enemyAtk = baseAtk;
    }
    this.enemyHp = this.enemyMaxHp;
  }

  preload() {
    // 1. Preload Aventurero (Villager) frames
    for (let i = 1; i <= 13; i++) {
      this.load.image(`aventurero_idle_${i}`, `IdleVillager/IdleVillager${i}.png`);
    }
    for (let i = 1; i <= 5; i++) {
      this.load.image(`aventurero_attack_${i}`, `AttackVillager/AttackVillager${i}.png`);
    }

    // 2. Preload Lanzero Sagrado (Holy Knight) frames
    for (let i = 1; i <= 10; i++) {
      this.load.image(`knight_idle_${i}`, `IdleKnight/IdleKnight${i}.png`);
    }
    for (let i = 1; i <= 7; i++) {
      this.load.image(`knight_attack_${i}`, `AttackKnight/AttackKnight${i}.png`);
    }

    // 3. Preload Arquera (Mage) frames
    for (let i = 1; i <= 8; i++) {
      this.load.image(`mage_idle_${i}`, `IdleMage/IdleMage${i}.png`);
    }
    for (let i = 1; i <= 7; i++) {
      this.load.image(`mage_attack_${i}`, `AttackMage/AttackMage${i}.png`);
    }

    // 4. Preload Bat (Enemy) frames
    for (let i = 1; i <= 6; i++) {
      this.load.image(`bat_idle_${i}`, `Enemies/IdleBat/IdleBat${i}.png`);
    }
    for (let i = 1; i <= 6; i++) {
      this.load.image(`bat_attack_${i}`, `Enemies/AttackBat/AttackBat${i}.png`);
    }
  }

  create() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Force camera pixel rounding for crisp pixel-art rendering
    this.cameras.main.setRoundPixels(true);

    // 1. Draw Background
    this.createBackground(width, height);

    // 2. Setup Particle Systems
    this.setupParticles();

    // 3. Register Sprite Animations
    this.createAnimations();

    // 4. Create Player Container (Left side)
    this.createPlayer(width * 0.25, height * 0.65);

    // 5. Create Enemy Container (Right side)
    this.createEnemy(width * 0.75, height * 0.65);

    // 6. Setup Event Listeners for React interactions
    this.events.on('update-save', (newSave: GameSave) => {
      this.handleSaveUpdate(newSave);
    });

    // Reset timers
    this.playerAttackTimer = 0;
    this.enemyAttackTimer = 0;
    this.enemySpecialAttackTimer = 0;

    // Start initial stage transition
    this.startStageTransition(this.currentStage);
  }

  private createAnimations() {
    // Aventurero Idle (13 frames)
    this.anims.create({
      key: 'aventurero_idle_anim',
      frames: Array.from({ length: 13 }, (_, i) => ({ key: `aventurero_idle_${i + 1}` })),
      frameRate: 12,
      repeat: -1
    });
    // Aventurero Attack (5 frames)
    this.anims.create({
      key: 'aventurero_attack_anim',
      frames: Array.from({ length: 5 }, (_, i) => ({ key: `aventurero_attack_${i + 1}` })),
      frameRate: 12,
      repeat: 0
    });

    // Knight Idle (10 frames)
    this.anims.create({
      key: 'knight_idle_anim',
      frames: Array.from({ length: 10 }, (_, i) => ({ key: `knight_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Knight Attack (7 frames)
    this.anims.create({
      key: 'knight_attack_anim',
      frames: Array.from({ length: 7 }, (_, i) => ({ key: `knight_attack_${i + 1}` })),
      frameRate: 12,
      repeat: 0
    });

    // Mage Idle (8 frames)
    this.anims.create({
      key: 'mage_idle_anim',
      frames: Array.from({ length: 8 }, (_, i) => ({ key: `mage_idle_${i + 1}` })),
      frameRate: 8,
      repeat: -1
    });
    // Mage Attack (7 frames)
    this.anims.create({
      key: 'mage_attack_anim',
      frames: Array.from({ length: 7 }, (_, i) => ({ key: `mage_attack_${i + 1}` })),
      frameRate: 12,
      repeat: 0
    });

    // Bat Idle (6 frames)
    this.anims.create({
      key: 'bat_idle_anim',
      frames: Array.from({ length: 6 }, (_, i) => ({ key: `bat_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Bat Attack (6 frames)
    this.anims.create({
      key: 'bat_attack_anim',
      frames: Array.from({ length: 6 }, (_, i) => ({ key: `bat_attack_${i + 1}` })),
      frameRate: 12,
      repeat: 0
    });
  }

  override update(_time: number, delta: number) {
    if (this.isPlayerDead || this.isEnemyDead || this.isStageTransitioning) {
      return;
    }

    this.updateSkillCooldownsUI();

    // --- PLAYER ATTACK TIMING ---
    const effStats = getEffectiveStats(this.playerStats);
    const isSpeedBuffed = this.time.now < this.speedBuffEndTime;
    const currentSpeed = isSpeedBuffed ? effStats.attackSpeed * 2 : effStats.attackSpeed;
    const playerCooldown = 1000 / currentSpeed;

    if (!this.isPlayerAttacking && !this.isStageTransitioning) {
      this.playerAttackTimer += delta;
      if (this.playerAttackTimer >= playerCooldown) {
        this.playerAttackTimer = 0;
        this.executePlayerAttack();
      }
    }



    // --- ENEMY BASIC ATTACK TIMING ---
    const enemyBasicCooldown = 2200;
    if (!this.isEnemyChargingSpecial) {
      this.enemyAttackTimer += delta;
      if (this.enemyAttackTimer >= enemyBasicCooldown && !this.isEnemyAttacking) {
        this.enemyAttackTimer = 0;
        this.executeEnemyBasicAttack();
      }
    }

    // --- ENEMY SPECIAL ATTACK TIMING ---
    const enemySpecialCooldown = 10000;
    this.enemySpecialAttackTimer += delta;
    if (this.enemySpecialAttackTimer >= enemySpecialCooldown && !this.isEnemyChargingSpecial && !this.isEnemyAttacking) {
      this.startEnemySpecialAttack();
    }

    // Handle special attack charging
    if (this.isEnemyChargingSpecial) {
      this.specialChargeElapsed += delta;
      const progress = Math.min(this.specialChargeElapsed / this.specialChargeDuration, 1);
      
      // Update charge bar
      this.drawSpecialChargeBar(progress);

      if (this.specialChargeElapsed >= this.specialChargeDuration) {
        this.executeEnemySpecialAttack();
      }
    }
  }

  // --- RENDERING HELPERS ---

  private createBackground(width: number, height: number) {
    // Sky gradient
    const sky = this.add.graphics();
    sky.fillGradientStyle(0x0f051d, 0x0f051d, 0x291147, 0x291147, 1);
    sky.fillRect(0, 0, width, height);

    // Twinkling stars
    for (let i = 0; i < 40; i++) {
      const star = this.add.circle(
        Phaser.Math.Between(0, width),
        Phaser.Math.Between(0, height * 0.5),
        Phaser.Math.Between(1, 2.5),
        0xffffff,
        Phaser.Math.FloatBetween(0.3, 0.8)
      );
      this.tweens.add({
        targets: star,
        alpha: { from: star.alpha, to: 0.1 },
        duration: Phaser.Math.Between(1000, 3000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    }

    // Glowing moon
    const moonBg = this.add.circle(width * 0.5, height * 0.2, 50, 0x3d1766, 0.2);
    const moon = this.add.circle(width * 0.5, height * 0.2, 45, 0xffebff, 0.9);
    this.tweens.add({
      targets: [moonBg, moon],
      y: '+=10',
      duration: 4000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    // Parallax hills (layer 1 - back)
    const hillsBack = this.add.graphics();
    hillsBack.fillStyle(0x19102c, 1);
    hillsBack.beginPath();
    hillsBack.moveTo(0, height);
    for (let tx = 0; tx <= width; tx += 20) {
      const ty = height * 0.65 - Math.sin((tx / width) * Math.PI) * 40;
      hillsBack.lineTo(tx, ty);
    }
    hillsBack.lineTo(width, height);
    hillsBack.closePath();
    hillsBack.fillPath();

    // Parallax hills (layer 2 - front ground)
    const hillsFront = this.add.graphics();
    hillsFront.fillStyle(0x28193d, 1);
    hillsFront.beginPath();
    hillsFront.moveTo(0, height);
    for (let tx = 0; tx <= width; tx += 20) {
      const ty = height * 0.72 - Math.sin((tx / width) * Math.PI + 0.5) * 30;
      hillsFront.lineTo(tx, ty);
    }
    hillsFront.lineTo(width, height);
    hillsFront.closePath();
    hillsFront.fillPath();

    // Ground platform shadow
    const platform = this.add.graphics();
    platform.fillStyle(0x1f1430, 0.6);
    platform.fillEllipse(width * 0.25, height * 0.66, 120, 20);
    platform.fillEllipse(width * 0.75, height * 0.66, 150, 22);

    // Decorative ruins
    const ruinLeft = this.add.graphics();
    ruinLeft.fillStyle(0x130a21, 0.8);
    ruinLeft.fillRect(width * 0.08, height * 0.42, 25, 100);
    ruinLeft.fillRect(width * 0.06, height * 0.4, 33, 10);
    ruinLeft.lineStyle(2, 0x221338);
    ruinLeft.strokeRect(width * 0.08, height * 0.42, 25, 100);

    const ruinRight = this.add.graphics();
    ruinRight.fillStyle(0x130a21, 0.8);
    ruinRight.fillRect(width * 0.88, height * 0.45, 20, 80);
    ruinRight.fillRect(width * 0.86, height * 0.43, 28, 8);
    ruinRight.strokeRect(width * 0.88, height * 0.45, 20, 80);

    // Add stage overlay text at the top center
    const stageTitle = this.add.text(width * 0.5, 30, `ETAPA ${this.currentStage}`, {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#e2d4f7'
    }).setOrigin(0.5);

    // Store reference to update when stage changes
    this.events.on('stage-changed-ui', (stage: number) => {
      stageTitle.setText(`ETAPA ${stage}`);
      this.tweens.add({
        targets: stageTitle,
        scale: 1.3,
        duration: 300,
        yoyo: true,
        ease: 'Quad.easeInOut'
      });
    });
  }

  private setupParticles() {
    // 1. Red Blood Splash
    const hitCanvas = this.textures.createCanvas('hit_dot', 6, 6);
    if (hitCanvas) {
      const ctx = hitCanvas.context;
      ctx.fillStyle = '#ff3333';
      ctx.fillRect(0, 0, 6, 6);
      hitCanvas.refresh();
    }

    this.hitParticles = this.add.particles(0, 0, 'hit_dot', {
      speed: { min: 80, max: 200 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.5, end: 0 },
      lifespan: 400,
      gravityY: 300,
      emitting: false
    });
    this.hitParticles.setDepth(10);

    // 2. Magic sparkles
    const magicCanvas = this.textures.createCanvas('magic_spark', 6, 6);
    if (magicCanvas) {
      const mCtx = magicCanvas.context;
      mCtx.fillStyle = '#33ccff';
      mCtx.fillRect(0, 0, 6, 6);
      magicCanvas.refresh();
    }

    this.magicParticles = this.add.particles(0, 0, 'magic_spark', {
      speed: { min: 40, max: 120 },
      angle: { min: 0, max: 360 },
      scale: { start: 1.8, end: 0 },
      lifespan: 600,
      blendMode: 'ADD',
      emitting: false
    });
    this.magicParticles.setDepth(10);

    // 3. Enemy special charge particles
    const specialCanvas = this.textures.createCanvas('special_spark', 8, 8);
    if (specialCanvas) {
      const sCtx = specialCanvas.context;
      sCtx.fillStyle = '#ff0033';
      sCtx.fillRect(0, 0, 8, 8);
      specialCanvas.refresh();
    }

    this.specialParticles = this.add.particles(0, 0, 'special_spark', {
      speed: { min: 30, max: 150 },
      scale: { start: 2, end: 0 },
      lifespan: 500,
      blendMode: 'SCREEN',
      emitting: false
    });
    this.specialParticles.setDepth(10);

    // 4. Gold coin particles
    const coinCanvas = this.textures.createCanvas('gold_coin', 10, 10);
    if (coinCanvas) {
      const cCtx = coinCanvas.context;
      cCtx.fillStyle = '#ffd700';
      cCtx.beginPath();
      cCtx.arc(5, 5, 4, 0, Math.PI * 2);
      cCtx.fill();
      coinCanvas.refresh();
    }

    this.coinParticles = this.add.particles(0, 0, 'gold_coin', {
      speed: { min: 100, max: 250 },
      angle: { min: 220, max: 320 },
      scale: { start: 1.2, end: 0.5 },
      lifespan: 800,
      gravityY: 400,
      emitting: false
    });
    this.coinParticles.setDepth(10);
  }

  private createPlayer(x: number, y: number) {
    this.playerContainer = this.add.container(x, y);

    this.pSprite = this.add.sprite(0, -35, 'aventurero_idle_1');
    this.pSprite.setOrigin(0.5, 0.5);

    this.pHpBarBg = this.add.graphics();
    this.pHpBarFill = this.add.graphics();
    this.pLevelText = this.add.text(0, -90, '', {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize: '13px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.pSkillBars = this.add.graphics();
    this.playerContainer.add([this.pSprite, this.pHpBarBg, this.pHpBarFill, this.pSkillBars, this.pLevelText]);

    this.drawPlayerCharacter();
    this.updatePlayerHpBar();
  }

  private drawPlayerCharacter() {
    const stats = this.playerStats;
    const nameFormatted = this.activeChar === 'aventurero' ? 'Aventurero' : this.activeChar === 'lanzero' ? 'Lanzero Sagrado' : 'Arquera';
    this.pLevelText.setText(`Nivel ${stats.level} - ${nameFormatted}`);

    const keyBase = this.activeChar === 'aventurero' ? 'aventurero' : 'knight';
    
    // Play idle animation
    this.pSprite.play(`${keyBase}_idle_anim`, true);

    // Fine-tune offsets and scales per sprite to look perfect
    if (this.activeChar === 'lanzero') {
      this.pSprite.setScale(3.0);
      this.pSprite.setY(-55);
      this.pLevelText.setY(-180);
    } else if (this.activeChar === 'arquera') {
      this.pSprite.setScale(3.0);
      this.pSprite.setY(-48);
      this.pLevelText.setY(-170);
    } else {
      this.pSprite.setScale(3.0);
      this.pSprite.setY(-45);
      this.pLevelText.setY(-165);
    }
  }

  private updateSkillCooldownsUI() {
    this.pSkillBars.clear();
    const skills = CLASS_SKILLS[this.activeChar];
    if (!skills) return;

    const skillBoxSize = 12;
    const padding = 4;
    const totalWidth = (skills.length * skillBoxSize) + ((skills.length - 1) * padding);
    let startX = -totalWidth / 2;
    const yOffset = this.activeChar === 'lanzero' ? -200 : this.activeChar === 'arquera' ? -190 : -185;

    for (const skill of skills) {
      const currentLevel = getSkillLevel(this.playerStats, skill.id);
      const isUnlocked = this.playerStats.level >= skill.unlockedAtLevel && currentLevel > 0;
      
      // Draw background
      this.pSkillBars.fillStyle(0x000000, 0.6);
      this.pSkillBars.fillRect(startX, yOffset, skillBoxSize, skillBoxSize);
      
      if (isUnlocked) {
        const lastCast = this.skillCooldowns[skill.id] || 0;
        const timeSinceCast = this.time.now - lastCast;
        let progress = Math.min(timeSinceCast / skill.baseCooldown, 1);
        
        // Draw fill (yellow/amber)
        const fillHeight = skillBoxSize * progress;
        this.pSkillBars.fillStyle(progress >= 1 ? 0xffeb3b : 0xaaaa00, 1);
        this.pSkillBars.fillRect(startX, yOffset + (skillBoxSize - fillHeight), skillBoxSize, fillHeight);
      }
      
      // Draw border
      this.pSkillBars.lineStyle(1, 0xffffff, 0.3);
      this.pSkillBars.strokeRect(startX, yOffset, skillBoxSize, skillBoxSize);

      startX += skillBoxSize + padding;
    }
  }

  private updatePlayerHpBar() {
    this.pHpBarBg.clear();
    this.pHpBarFill.clear();

    const barWidth = 80;
    const barHeight = 6;
    const xOffset = -barWidth / 2;
    const yOffset = this.activeChar === 'lanzero' ? -160 : this.activeChar === 'arquera' ? -150 : -145;

    this.pHpBarBg.fillStyle(0x221133, 0.7);
    this.pHpBarBg.fillRoundedRect(xOffset, yOffset, barWidth, barHeight, 2);

    const fillPercent = Math.max(0, this.playerHp / this.playerMaxHp);
    let barColor = 0x66bb6a;
    if (fillPercent < 0.25) {
      barColor = 0xef5350;
    } else if (fillPercent < 0.5) {
      barColor = 0xffca28;
    }

    this.pHpBarFill.fillStyle(barColor, 1);
    this.pHpBarFill.fillRoundedRect(xOffset, yOffset, barWidth * fillPercent, barHeight, 2);
  }

  private createEnemy(x: number, y: number) {
    this.enemyContainer = this.add.container(x, y);

    // Main enemy sprite (loaded from public/Enemies/IdleBat & AttackBat)
    this.eSprite = this.add.sprite(0, -35, 'bat_idle_1');
    this.eSprite.setScale(2.5);

    this.eHpBarBg = this.add.graphics();
    this.eHpBarFill = this.add.graphics();
    
    this.eSpecialChargeBarBg = this.add.graphics();
    this.eSpecialChargeBarFill = this.add.graphics();

    this.eNameText = this.add.text(0, -112, '', {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.enemyContainer.add([
      this.eSprite, 
      this.eHpBarBg, 
      this.eHpBarFill,
      this.eSpecialChargeBarBg,
      this.eSpecialChargeBarFill,
      this.eNameText
    ]);

    this.drawEnemy();
    this.updateEnemyHpBar();
    this.drawSpecialChargeBar(0);

    // Floating/hovering breathing animation for the flying bat
    this.tweens.add({
      targets: this.eSprite,
      y: '-=8',
      duration: 1000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  private drawEnemy() {
    const stageMod = ((this.currentStage - 1) % 10) + 1;
    const isBoss = stageMod === 10;
    const isSubBoss = stageMod === 5;
    
    // Play Bat idle animation
    this.eSprite.play('bat_idle_anim', true);

    let enemyName = '';
    let scale = 3.0;
    let tint = 0xffffff;

    if (isBoss) {
      enemyName = '💀 JEFE: REY MURCIÉLAGO';
      scale = 4.5;
      tint = 0xff0000;
      this.eNameText.setColor('#ff1744').setFontStyle('900');
    } else if (isSubBoss) {
      enemyName = 'Sub jefe: Murciélago Blanco';
      scale = 3.8;
      tint = 0xddddff;
      this.eNameText.setColor('#bbbbff').setFontStyle('bold');
    } else if (stageMod <= 2) {
      enemyName = 'Murciélago Baity';
      this.eNameText.setColor('#b0bec5').setFontStyle('bold');
    } else if (stageMod <= 4) {
      enemyName = 'Murciélago Guaty';
      tint = 0xaabbcc;
      this.eNameText.setColor('#90a4ae').setFontStyle('bold');
    } else if (stageMod <= 7) {
      enemyName = 'Murciélago de Sangre';
      tint = 0xff6666;
      this.eNameText.setColor('#ff8a80').setFontStyle('bold');
    } else {
      enemyName = 'Murciélago Venenoso';
      tint = 0x66ff66;
      this.eNameText.setColor('#b9f6ca').setFontStyle('bold');
    }

    this.eSprite.setScale(scale);
    if (tint !== 0xffffff) this.eSprite.setTint(tint);
    else this.eSprite.clearTint();
    
    this.eNameText.setText(enemyName).setY(isBoss ? -148 : isSubBoss ? -135 : -122);
  }

  private updateEnemyHpBar() {
    this.eHpBarBg.clear();
    this.eHpBarFill.clear();

    const isBoss = this.currentStage % 10 === 0;
    const barWidth = isBoss ? 110 : 90;
    const barHeight = isBoss ? 8 : 6;
    const xOffset = -barWidth / 2;
    const yOffset = isBoss ? -130 : -108; // Move up for boss

    this.eHpBarBg.fillStyle(0x221133, 0.7);
    this.eHpBarBg.fillRoundedRect(xOffset, yOffset, barWidth, barHeight, 2);

    const fillPercent = Math.max(0, this.enemyHp / this.enemyMaxHp);
    this.eHpBarFill.fillStyle(isBoss ? 0xd50000 : 0xe53935, 1);
    this.eHpBarFill.fillRoundedRect(xOffset, yOffset, barWidth * fillPercent, barHeight, 2);
  }

  private drawSpecialChargeBar(progress: number) {
    this.eSpecialChargeBarBg.clear();
    this.eSpecialChargeBarFill.clear();

    if (progress <= 0 || progress >= 1) return;

    const isBoss = this.currentStage % 10 === 0;
    const barWidth = isBoss ? 90 : 70;
    const barHeight = 4;
    const xOffset = -barWidth / 2;
    const yOffset = isBoss ? -118 : -96; // Move up for boss

    this.eSpecialChargeBarBg.fillStyle(0x212121, 0.6);
    this.eSpecialChargeBarBg.fillRoundedRect(xOffset, yOffset, barWidth, barHeight, 1.5);

    this.eSpecialChargeBarFill.fillStyle(0xff9100, 1);
    this.eSpecialChargeBarFill.fillRoundedRect(xOffset, yOffset, barWidth * progress, barHeight, 1.5);
  }

  // --- ACTIONS & COMBAT LOGIC ---

  private executePlayerAttack() {
    if (this.isPlayerDead || this.isEnemyDead) return;

    this.isPlayerAttacking = true;

    const effStats = getEffectiveStats(this.playerStats);
    
    // Apply active buffs
    
    

    const critLevel = getSkillLevel(this.playerStats, 't3_crit');
    const critChance = 10 + (critLevel * 5);
    const isCrit = Phaser.Math.Between(1, 100) <= critChance;
    const baseDmg = effStats.atk;
    const variation = Phaser.Math.FloatBetween(0.85, 1.15);
    let finalDmg = Math.round(baseDmg * variation);
    if (isCrit) finalDmg *= 2;

    // Check for skill cooldowns
    let skillProcText = '';
    const skills = CLASS_SKILLS[this.activeChar];
    if (skills) {
      for (const skill of skills) {
        const currentLevel = getSkillLevel(this.playerStats, skill.id);
        const isUnlocked = this.playerStats.level >= skill.unlockedAtLevel && currentLevel > 0;
        if (!isUnlocked) continue;

        const lastCast = this.skillCooldowns[skill.id] || 0;
        if (this.time.now >= lastCast + skill.baseCooldown) {
          this.skillCooldowns[skill.id] = this.time.now;
          
          if (skill.id === 'golpe_fuerte') {
            skillProcText = '¡GOLPE FUERTE!';
            finalDmg = Math.round(finalDmg * (2 + (currentLevel * 0.2)));
          } else if (skill.id === 'rafaga_lanza' || skill.id === 'rafaga_flechas') {
            skillProcText = '¡RÁFAGA!';
            finalDmg = Math.round(finalDmg * (3 + (currentLevel * 0.3)));
          } else if (skill.id === 'impetu') {
            skillProcText = '¡ÍMPETU! (Def x2)';
            this.defBuffEndTime = this.time.now + 10000 + (currentLevel * 1000);
          } else if (skill.id === 'bendicion_viento') {
            skillProcText = '¡BENDICIÓN DEL VIENTO! (Vel x2)';
            this.speedBuffEndTime = this.time.now + 10000 + (currentLevel * 1000);
          }
          
          break; // Use max one skill per attack
        }
      }
    }

    if (skillProcText) {
      this.showFloatingDamage(0, this.playerContainer.x, this.playerContainer.y - 120, false, false, skillProcText, '#ffeb3b');
    }

    const targetX = this.enemyContainer.x;
    const targetY = this.enemyContainer.y;

    const keyBase = this.activeChar === 'aventurero' ? 'aventurero' : 'knight';
    
    this.pSprite.play(`${keyBase}_attack_anim`, true);

    if (this.activeChar === 'arquera') {
      // Magic Projectile Attack
      const spawnX = this.playerContainer.x + 25;
      const spawnY = this.playerContainer.y - 45;

      const orb = this.add.circle(spawnX, spawnY, 8, 0x00e5ff, 1);
      const orbOuter = this.add.circle(spawnX, spawnY, 12, 0x80deea, 0.4);
      
      this.tweens.add({
        targets: [orb, orbOuter],
        x: targetX,
        y: targetY - 30,
        duration: 300,
        ease: 'Open.easeOut',
        onComplete: () => {
          orb.destroy();
          orbOuter.destroy();
          
          this.applyDamageToEnemy(finalDmg, isCrit, 'magic');
          this.isPlayerAttacking = false;
          
          this.pSprite.play(`${keyBase}_idle_anim`, true);
        }
      });

    } else {
      const originalX = this.cameras.main.width * 0.25;

      this.tweens.add({
        targets: this.playerContainer,
        x: targetX - 70,
        duration: 180,
        yoyo: true,
        hold: 80,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.playerContainer.setX(originalX);
          this.isPlayerAttacking = false;
          this.pSprite.play(`${keyBase}_idle_anim`, true);
        }
      });

      this.time.delayedCall(180, () => {
        this.applyDamageToEnemy(finalDmg, isCrit, this.activeChar === 'lanzero' ? 'holy' : 'physical');
      });
    }
  }

  private applyDamageToEnemy(amount: number, isCrit: boolean, attackType: string) {
    if (this.isEnemyDead) return;

    this.enemyHp = Math.max(0, this.enemyHp - amount);
    this.updateEnemyHpBar();

    this.cameras.main.shake(150, 0.005);
    
    // Tint enemy sprite red on hit
    this.tweens.add({
      targets: this.eSprite,
      alpha: 0.4,
      tint: 0xff3333,
      duration: 75,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.eSprite.clearTint();
        this.eSprite.setAlpha(1);
      }
    });

    if (attackType === 'magic') {
      this.magicParticles.emitParticleAt(this.enemyContainer.x, this.enemyContainer.y - 30, 15);
    } else {
      this.hitParticles.emitParticleAt(this.enemyContainer.x, this.enemyContainer.y - 30, 12);
    }

    this.showFloatingDamage(amount, this.enemyContainer.x, this.enemyContainer.y - 70, isCrit, false);

    if (this.enemyHp <= 0) {
      this.handleEnemyDeath();
    }
  }



  private executeEnemyBasicAttack() {
    if (this.isPlayerDead || this.isEnemyDead) return;

    const targetContainer = this.playerContainer;

    this.isEnemyAttacking = true;
    const originalX = this.cameras.main.width * 0.75;

    this.eSprite.play('bat_attack_anim', true);

    this.tweens.add({
      targets: this.enemyContainer,
      x: targetContainer.x + 60,
      duration: 180,
      yoyo: true,
      hold: 60,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.enemyContainer.setX(originalX);
        this.isEnemyAttacking = false;
        this.eSprite.play('bat_idle_anim', true);
      }
    });

    this.time.delayedCall(180, () => {
      if (this.isPlayerDead) return;
      const variation = Phaser.Math.FloatBetween(0.9, 1.1);
      const finalDmg = Math.round(this.enemyAtk * variation);

      this.applyDamageToPlayer(finalDmg, false);
    });
  }

  private startEnemySpecialAttack() {
    if (this.isPlayerDead || this.isEnemyDead) return;

    this.isEnemyChargingSpecial = true;
    this.specialChargeElapsed = 0;

    this.specialParticles.setPosition(this.enemyContainer.x, this.enemyContainer.y - 20);
    this.specialParticles.start();

    const isBoss = this.currentStage % 10 === 0;
    const targetScale = isBoss ? 4.8 : 3.1;

    // Scale up and red tint slightly when charging
    this.tweens.add({
      targets: this.eSprite,
      scaleX: targetScale,
      scaleY: targetScale,
      tint: 0xff8888,
      duration: this.specialChargeDuration,
      ease: 'Quad.easeIn'
    });
  }

  private executeEnemySpecialAttack() {
    this.isEnemyChargingSpecial = false;
    this.specialParticles.stop();
    this.drawSpecialChargeBar(0);
    this.enemySpecialAttackTimer = 0;

    const isBoss = this.currentStage % 10 === 0;

    if (this.isPlayerDead || this.isEnemyDead) {
      this.tweens.add({
        targets: this.eSprite,
        scaleX: isBoss ? 4.0 : 2.5,
        scaleY: isBoss ? 4.0 : 2.5,
        duration: 200,
        onComplete: () => {
          this.eSprite.clearTint();
          if (isBoss) this.eSprite.setTint(0xffd700);
        }
      });
      return;
    }

    const targetContainer = this.playerContainer;
    const originalX = this.cameras.main.width * 0.75;
    this.eSprite.play('bat_attack_anim', true);
    
    this.tweens.add({
      targets: this.enemyContainer,
      x: targetContainer.x + 40,
      scaleX: isBoss ? 1.2 : 1.3,
      scaleY: isBoss ? 1.2 : 1.3,
      duration: 200,
      yoyo: true,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        this.enemyContainer.setX(originalX);
        this.eSprite.setScale(isBoss ? 4.0 : 2.5);
        this.eSprite.clearTint();
        if (isBoss) this.eSprite.setTint(0xffd700);
        this.eSprite.play('bat_idle_anim', true);
      }
    });

    this.time.delayedCall(180, () => {
      if (this.isPlayerDead) return;
      const finalDmg = Math.round(this.enemyAtk * 3);
      
      this.cameras.main.shake(300, 0.02);
      this.specialParticles.emitParticleAt(targetContainer.x, targetContainer.y - 30, 25);

      this.applyDamageToPlayer(finalDmg, true);
    });
  }

  private applyDamageToPlayer(amount: number, isSpecialOrCrit: boolean) {
    if (this.isPlayerDead) return;

    const def = getEffectiveStats(this.playerStats).def;
    const isDefBuffed = this.time.now < this.defBuffEndTime;
    const finalDef = isDefBuffed ? def * 2 : def;

    const finalAmount = Math.max(1, amount - finalDef);

    this.playerHp = Math.max(0, this.playerHp - finalAmount);
    this.updatePlayerHpBar();
    
    if (this.onPlayerDamagedCallback) {
      this.onPlayerDamagedCallback(this.playerHp, this.playerMaxHp);
    }

    this.tweens.add({
      targets: this.pSprite,
      alpha: 0.5,
      x: '-=10',
      duration: 60,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.pSprite.setX(0);
        this.pSprite.setAlpha(1);
      }
    });

    this.hitParticles.emitParticleAt(this.playerContainer.x, this.playerContainer.y - 30, 10);
    this.showFloatingDamage(finalAmount, this.playerContainer.x, this.playerContainer.y - 80, isSpecialOrCrit, true);

    if (this.playerHp <= 0) {
      this.pSprite.stop();
      this.pLevelText.setText('FALLECIDO');
      this.pLevelText.setStyle({ color: '#ef4444' });
      this.handlePlayerDeath();
    }
  }



  private showFloatingDamage(amount: number, x: number, y: number, isSpecialOrCrit: boolean, isPlayerDmg: boolean, customText?: string, customColor?: string) {
    let fontColor: string;
    let fontSize: string;
    let text = customText || `${amount}`;

    if (isPlayerDmg) {
      fontColor = customColor || (isSpecialOrCrit ? '#ff3d00' : '#e64a19');
      fontSize = isSpecialOrCrit ? '22px' : '15px';
      if (isSpecialOrCrit && !customText) text = `¡CRÍTICO! ${amount}`;
    } else {
      if (this.activeChar === 'arquera') {
        fontColor = customColor || (isSpecialOrCrit ? '#00e5ff' : '#80deea');
      } else if (this.activeChar === 'lanzero') {
        fontColor = customColor || (isSpecialOrCrit ? '#ffd700' : '#ffea00');
      } else {
        fontColor = customColor || (isSpecialOrCrit ? '#ff5252' : '#ffffff');
      }
      fontSize = isSpecialOrCrit ? '22px' : '16px';
      if (isSpecialOrCrit && !customText) text = `¡CRÍTICO! ${amount}`;
    }

    if (customText) {
      fontColor = customColor || fontColor;
      fontSize = '20px';
    }

    const floatingText = this.add.text(x, y, text, {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize,
      fontStyle: 'bold',
      color: fontColor,
      stroke: '#000000',
      strokeThickness: 3
    }).setOrigin(0.5);

    this.tweens.add({
      targets: floatingText,
      y: y - 50,
      x: x + Phaser.Math.Between(-25, 25),
      alpha: 0,
      duration: 900,
      ease: 'Quad.easeOut',
      onComplete: () => floatingText.destroy()
    });
  }

  public instaKill() {
    if (this.isEnemyDead) return;
    this.enemyHp = 0;
    this.updateEnemyHpBar();
    this.handleEnemyDeath();
  }

  private handleEnemyDeath() {
    this.isEnemyDead = true;
    this.tweens.killTweensOf(this.enemyContainer);
    
    this.isEnemyChargingSpecial = false;
    this.specialParticles.stop();
    this.drawSpecialChargeBar(0);

    this.isPlayerAttacking = false;
    this.tweens.killTweensOf(this.playerContainer);
    this.playerContainer.setX(this.cameras.main.width * 0.25);
    this.playerContainer.setAngle(0);
    this.playerContainer.setY(this.cameras.main.height * 0.65);
    this.playerContainer.setAlpha(1);
    const keyBase = this.activeChar === 'aventurero' ? 'aventurero' : 'knight';
    this.pSprite.play(`${keyBase}_idle_anim`, true);



    this.tweens.add({
      targets: this.enemyContainer,
      scaleY: 0.1,
      scaleX: 1.2,
      alpha: 0,
      y: '+=20',
      duration: 350,
      ease: 'Quad.easeIn',
      onComplete: () => {
        const isBoss = this.currentStage % 10 === 0;
        const baseGold = Math.round(5 * this.currentStage * (1 + (this.playerStats.level - 1) * 0.15));
        let goldReward = isBoss ? baseGold * 2.5 : baseGold;

        const goldSkillLevel = getSkillLevel(this.playerStats, 't2_gold');
        if (goldSkillLevel > 0) {
          goldReward = Math.round(goldReward * (1 + 0.15 * goldSkillLevel));
        }
        
        this.coinParticles.emitParticleAt(this.enemyContainer.x, this.enemyContainer.y - 30, Math.min(goldReward, 12));

        let droppedChest = false;
        if (this.onEnemyDefeatedCallback) {
          droppedChest = this.onEnemyDefeatedCallback(goldReward);
        }

        if (droppedChest) {
          const chestText = this.add.text(this.enemyContainer.x, this.enemyContainer.y - 60, '🎁', {
            fontSize: '24px'
          }).setOrigin(0.5);
          this.tweens.add({
            targets: chestText,
            y: '-=60',
            alpha: 0,
            scale: 1.5,
            duration: 900,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              chestText.destroy();
            }
          });
        }
        
        this.time.delayedCall(1000, () => {
          this.spawnNewEnemy();
        });
      }
    });
  }

  private spawnNewEnemy() {
    this.tweens.killTweensOf(this.enemyContainer);
    this.isEnemyAttacking = false;
    this.enemyContainer.setX(this.cameras.main.width * 0.75);

    this.calculateEnemyStats();
    this.isEnemyDead = false;
    this.enemyAttackTimer = 0;
    this.enemySpecialAttackTimer = 0;

    this.enemyContainer.setScale(1);
    this.enemyContainer.setAlpha(0);
    this.enemyContainer.setY(this.cameras.main.height * 0.65);

    this.drawEnemy();
    this.updateEnemyHpBar();

    this.tweens.add({
      targets: this.enemyContainer,
      alpha: 1,
      duration: 400
    });
  }

  private handlePlayerDeath() {
    this.isPlayerDead = true;
    this.playerAttackTimer = 0;
    this.tweens.killTweensOf(this.playerContainer);

    this.tweens.add({
      targets: this.playerContainer,
      angle: -90,
      y: '+=25',
      alpha: 0.5,
      duration: 500,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        if (this.onPlayerDefeatedCallback) {
          this.onPlayerDefeatedCallback();
        }
        this.time.delayedCall(3000, () => {
          this.respawnPlayer();
        });
      }
    });
  }

  private respawnPlayer() {
    this.tweens.killTweensOf(this.playerContainer);
    this.isPlayerDead = false;
    this.isPlayerAttacking = false;
    this.playerHp = this.playerMaxHp;
    
    this.playerContainer.setX(this.cameras.main.width * 0.25);
    this.playerContainer.setAngle(0);
    this.playerContainer.setY(this.cameras.main.height * 0.65);
    this.playerContainer.setAlpha(1);

    this.updatePlayerHpBar();
    this.drawPlayerCharacter();



    if (this.onPlayerRespawnCallback) {
      this.onPlayerRespawnCallback();
    }
  }

  private handleSaveUpdate(newSave: GameSave) {
    const prevChar = this.activeChar;
    const prevStage = this.currentStage;
    const oldMax = this.playerMaxHp;
    
    this.activeChar = newSave.activeChar;
    this.playerStats = newSave[this.activeChar];
    this.playerMaxHp = getEffectiveStats(this.playerStats).maxHp;
    
    if (this.playerMaxHp > oldMax && prevChar === this.activeChar) {
      this.playerHp += (this.playerMaxHp - oldMax);
    }
    
    this.currentStage = newSave.stage;

    // If stage changed or character changed, restore everything
    if (prevStage !== this.currentStage || prevChar !== this.activeChar) {
      this.tweens.killTweensOf(this.playerContainer);
      this.isPlayerAttacking = false;
      this.playerContainer.setX(this.cameras.main.width * 0.25);

      this.playerHp = this.playerMaxHp;
      this.isPlayerDead = false;
      this.playerContainer.setAngle(0);
      this.playerContainer.setY(this.cameras.main.height * 0.65);
      this.playerContainer.setAlpha(1);



      this.playerAttackTimer = 0;

      this.enemyAttackTimer = 0;
      this.enemySpecialAttackTimer = 0;
      this.isEnemyChargingSpecial = false;
      this.specialParticles.stop();
      this.drawSpecialChargeBar(0);

      this.spawnNewEnemy();

      if (prevChar !== this.activeChar) {
        this.magicParticles.emitParticleAt(this.playerContainer.x, this.playerContainer.y - 30, 20);
      }

      if (prevStage !== this.currentStage) {
        this.startStageTransition(this.currentStage);
      }
    } else {
      this.drawPlayerCharacter();
    }

    this.updatePlayerHpBar();
  }

  private startStageTransition(stageVal: number, onCompleteCallback?: () => void) {
    this.isStageTransitioning = true;
    
    // Reset timers so we start combat fresh
    this.playerAttackTimer = 0;
    this.enemyAttackTimer = 0;
    this.enemySpecialAttackTimer = 0;

    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Create a container for the transition elements
    const container = this.add.container(0, 0);
    container.setDepth(100);

    // 1. Semi-transparent black background strip across the screen
    const bgStrip = this.add.graphics();
    bgStrip.fillStyle(0x0a0a14, 0.85);
    bgStrip.fillRect(0, height * 0.4, width, height * 0.2);
    
    // Top and bottom accent lines
    const isBoss = stageVal % 10 === 0;
    bgStrip.lineStyle(2, isBoss ? 0xff1744 : 0xa78bfa, 0.7);
    bgStrip.lineBetween(0, height * 0.4, width, height * 0.4);
    bgStrip.lineBetween(0, height * 0.6, width, height * 0.6);

    // 2. Stage label text
    const major = Math.floor((stageVal - 1) / 10) + 1;
    const minor = ((stageVal - 1) % 10) + 1;
    const stageLabel = `ETAPA ${major}-${minor}`;
    
    const titleText = isBoss ? `${stageLabel} : ¡JEFE DE LA TORRE!` : stageLabel;
    const subtitleText = isBoss ? '¡Una criatura formidable bloquea tu camino!' : '¡Los monstruos de la torre atacan!';

    const title = this.add.text(width / 2, height * 0.47, titleText, {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize: isBoss ? '24px' : '20px',
      fontStyle: '900',
      color: isBoss ? '#ff1744' : '#c084fc',
      shadow: { color: '#000000', blur: 4, stroke: true, fill: true }
    }).setOrigin(0.5);

    const subtitle = this.add.text(width / 2, height * 0.54, subtitleText, {
      fontFamily: 'Outfit, Inter, sans-serif',
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#94a3b8'
    }).setOrigin(0.5);

    container.add([bgStrip, title, subtitle]);

    // Initial state: scaled down and invisible
    container.setScale(0.8);
    container.setAlpha(0);

    // Slide/Scale in
    this.tweens.add({
      targets: container,
      scaleX: 1,
      scaleY: 1,
      alpha: 1,
      duration: 350,
      ease: 'Back.easeOut',
      onComplete: () => {
        // Hold for 900ms, then slide out
        this.time.delayedCall(900, () => {
          this.tweens.add({
            targets: container,
            scaleX: 1.1,
            scaleY: 0.9,
            alpha: 0,
            y: '+=10',
            duration: 300,
            ease: 'Quad.easeIn',
            onComplete: () => {
              container.destroy();
              this.isStageTransitioning = false;
              if (onCompleteCallback) {
                onCompleteCallback();
              }
            }
          });
        });
      }
    });
  }
}
