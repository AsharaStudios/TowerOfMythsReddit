import Phaser from 'phaser';
import type { GameSave, CharacterSave } from '../../shared/api';
import { getEffectiveStats, getSkillLevel, CLASS_SKILLS } from '../../shared/api';

export class IdleGameScene extends Phaser.Scene {
  private activeChar: 'aventurero' | 'lanzero' | 'arquera' = 'aventurero';
  private playerStats!: CharacterSave;
  private currentStage: number = 1;
  private currentStageProgress: number = 0;

  // Game Objects
  private playerContainer!: Phaser.GameObjects.Container;
  private enemyContainer!: Phaser.GameObjects.Container;
  
  // Player visual parts
  private pSprite!: Phaser.GameObjects.Sprite;
  private pShadow!: Phaser.GameObjects.Image;
  private pHpBarBg!: Phaser.GameObjects.Graphics;
  private pHpBarFill!: Phaser.GameObjects.Graphics;
  private pLevelText!: Phaser.GameObjects.Text;
  private pSkillBars!: Phaser.GameObjects.Graphics;
  private skillCooldowns: Record<string, number> = {};


  // Enemy visual parts
  private eSprite!: Phaser.GameObjects.Sprite;
  private eShadow!: Phaser.GameObjects.Image;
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
  private currentEnemyType: 'bat' | 'rat' = 'bat';
  private currentEnemyTint: number = 0xffffff;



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
  private enemyHoverTween!: Phaser.Tweens.Tween;

  // State flags
  private isPlayerAttacking: boolean = false;
  private isEnemyAttacking: boolean = false;
  private isPlayerDead: boolean = false;
  private isEnemyDead: boolean = false;
  private isStageTransitioning: boolean = false;

  // Particle Emitters
  private hitParticles!: Phaser.GameObjects.Particles.ParticleEmitter;
  private magicParticles!: Phaser.GameObjects.Particles.ParticleEmitter;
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
    this.currentStageProgress = data.save.stageProgress ?? 1;

    this.onEnemyDefeatedCallback = data.onEnemyDefeated;
    this.onPlayerDamagedCallback = data.onPlayerDamaged;
    this.onPlayerRespawnCallback = data.onPlayerRespawn;
    this.onPlayerDefeatedCallback = data.onPlayerDefeated;

    this.calculateEnemyStats();
  }

  private calculateEnemyStats() {
    const isBoss = this.currentStageProgress === 9;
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
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    const loadingText = this.add.text(width / 2, height / 2 - 20, 'LOADING...', {
      fontFamily: 'sans-serif',
      fontSize: '20px',
      fontWeight: 'bold',
      color: '#c2a87c'
    }).setOrigin(0.5);

    const progressBar = this.add.graphics();
    const progressBox = this.add.graphics();
    progressBox.fillStyle(0x2c2015, 0.8);
    progressBox.fillRect(width / 2 - 100, height / 2 + 10, 200, 16);

    this.load.on('progress', (value: number) => {
      progressBar.clear();
      progressBar.fillStyle(0xb0966a, 1);
      progressBar.fillRect(width / 2 - 98, height / 2 + 12, 196 * value, 12);
    });

    this.load.on('complete', () => {
      progressBar.destroy();
      progressBox.destroy();
      loadingText.destroy();
    });

    // 2. Preload Warrior frames
    for (let i = 1; i <= 9; i++) {
      this.load.image(`knight_idle_${i}`, `01. Character/02. Warrior/02. Idle/02. Warrior_idle_${i}.png`);
    }
    for (let i = 1; i <= 16; i++) {
      this.load.image(`knight_attack_${i}`, `01. Character/02. Warrior/01. Attack/01. Warrior_attack_${i}.png`);
    }

    // 3. Preload Archer frames
    for (let i = 1; i <= 9; i++) {
      this.load.image(`mage_idle_${i}`, `01. Character/01. Archer/02. Idle/01. archer_idle_${i}.png`);
    }
    for (let i = 1; i <= 16; i++) {
      this.load.image(`mage_attack_${i}`, `01. Character/01. Archer/01. Attack/01. Archer_attack_${i}.png`);
    }

    // 4. Preload Bat (Enemy) frames
    for (let i = 1; i <= 8; i++) {
      this.load.image(`bat_idle_${i}`, `02. Mobs/03. Bat/02. Idle/03. Bat_Idle_${i}.png`);
    }
    for (let i = 1; i <= 12; i++) {
      this.load.image(`bat_attack_${i}`, `02. Mobs/03. Bat/01. Attack/03. Bat_attack_${i}.png`);
    }

    // 5. Preload Rat (Enemy) frames
    for (let i = 1; i <= 8; i++) {
      this.load.image(`rat_idle_${i}`, `02. Mobs/04. Rat/02. Idle/04. Rat_idle_${i}.png`);
    }
    for (let i = 1; i <= 7; i++) {
      this.load.image(`rat_attack_${i}`, `02. Mobs/04. Rat/01. Attack/04. Rat_attack_${i}.png`);
    }

    // 6. Preload Attack Effects
    for (let i = 1; i <= 7; i++) {
      this.load.image(`bat_fx_${i}`, `02. Mobs/03. Bat/03. AttackEffect/03. Bat_attack_Effect${i}.png`);
    }
    for (let i = 1; i <= 4; i++) {
      this.load.image(`rat_fx_${i}`, `02. Mobs/04. Rat/03. AttackEffect/04. Rat_attack_Effect_${i}.png`);
    }
    for (let i = 1; i <= 9; i++) {
      this.load.image(`bg_frame_${i}`, `UI/01. Background/04. Background_${i}.png`);
    }
    this.load.image('shadow_img', 'UI/01._Shadow.png');
    this.load.image('chest_icon', 'UI/Icons/ChestIcon.png');
  }

  create() {
    const width = this.cameras.main.width;
    const height = this.cameras.main.height;

    // Force camera pixel rounding for crisp pixel-art rendering
    this.cameras.main.setRoundPixels(true);

    // 1. Register Sprite Animations (Must be before background uses them)
    this.createAnimations();

    // 2. Draw Background
    this.createBackground(width, height);

    // 3. Setup Particle Systems
    this.setupParticles();

    // 4. Create Player Container (Left side)
    this.createPlayer(width * 0.25, height * 0.65 + 200);

    // 5. Create Enemy Container (Right side)
    this.createEnemy(width * 0.75, height * 0.65 + 200);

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
    // Background animation (9 frames)
    this.anims.create({
      key: 'bg_anim',
      frames: Array.from({ length: 9 }, (_, i) => ({ key: `bg_frame_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });

    // Warrior Idle (9 frames)
    this.anims.create({
      key: 'knight_idle_anim',
      frames: Array.from({ length: 9 }, (_, i) => ({ key: `knight_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Warrior Attack (16 frames)
    this.anims.create({
      key: 'knight_attack_anim',
      frames: Array.from({ length: 16 }, (_, i) => ({ key: `knight_attack_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });

    // Archer Idle (9 frames)
    this.anims.create({
      key: 'mage_idle_anim',
      frames: Array.from({ length: 9 }, (_, i) => ({ key: `mage_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Archer Attack (16 frames)
    this.anims.create({
      key: 'mage_attack_anim',
      frames: Array.from({ length: 16 }, (_, i) => ({ key: `mage_attack_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });

    // Bat Idle (8 frames)
    this.anims.create({
      key: 'bat_idle_anim',
      frames: Array.from({ length: 8 }, (_, i) => ({ key: `bat_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Bat Attack (12 frames)
    this.anims.create({
      key: 'bat_attack_anim',
      frames: Array.from({ length: 12 }, (_, i) => ({ key: `bat_attack_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });

    // Rat Idle (8 frames)
    this.anims.create({
      key: 'rat_idle_anim',
      frames: Array.from({ length: 8 }, (_, i) => ({ key: `rat_idle_${i + 1}` })),
      frameRate: 10,
      repeat: -1
    });
    // Rat Attack (7 frames)
    this.anims.create({
      key: 'rat_attack_anim',
      frames: Array.from({ length: 7 }, (_, i) => ({ key: `rat_attack_${i + 1}` })),
      frameRate: 20,
      repeat: 0
    });

    // Enemy Attack Effects
    this.anims.create({
      key: 'bat_fx_anim',
      frames: Array.from({ length: 7 }, (_, i) => ({ key: `bat_fx_${i + 1}` })),
      frameRate: 15,
      repeat: 0,
      hideOnComplete: true
    });
    this.anims.create({
      key: 'rat_fx_anim',
      frames: Array.from({ length: 4 }, (_, i) => ({ key: `rat_fx_${i + 1}` })),
      frameRate: 10,
      repeat: 0,
      hideOnComplete: true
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
    const bg = this.add.sprite(width / 2, height / 2, 'bg_frame_1');
    const scaleX = width / bg.width;
    const scaleY = height / bg.height;
    bg.setScale(Math.max(scaleX, scaleY));
    bg.play('bg_anim');

    // Add stage overlay text at the bottom center
    const stageTitle = this.add.text(width * 0.5, height - 30, `STAGE ${this.currentStage} (${this.currentStageProgress}/10)`, {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#e2d4f7'
    }).setOrigin(0.5);

    // Store reference to update when stage changes
    this.events.on('stage-changed-ui', (stage: number, progress: number) => {
      stageTitle.setText(`STAGE ${stage} (${progress}/10)`);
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

    this.pShadow = this.add.image(0, -105, 'shadow_img').setOrigin(0.5, 0.5).setScale(3.5).setAlpha(0.6);
    this.pSprite = this.add.sprite(0, 10, 'aventurero_idle_1');
    this.pSprite.setOrigin(0.5, 1);

    this.pHpBarBg = this.add.graphics();
    this.pHpBarFill = this.add.graphics();
    
    this.pHpText = this.add.text(0, 0, '', {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setResolution(3);

    this.pLevelText = this.add.text(0, -90, '', {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.pSkillBars = this.add.graphics();
    this.playerContainer.add([this.pShadow, this.pSprite, this.pHpBarBg, this.pHpBarFill, this.pHpText, this.pSkillBars, this.pLevelText]);

    this.drawPlayerCharacter();
    this.updatePlayerHpBar();
  }

  private drawPlayerCharacter() {
    const stats = this.playerStats;
    const nameFormatted = this.activeChar === 'warrior' ? 'Warrior' : 'Archer';
    this.pLevelText.setText(`Lv ${stats.level} - ${nameFormatted}`);

    const keyBase = this.activeChar === 'warrior' ? 'knight' : 'mage';
    
    // Play idle animation
    this.pSprite.play(`${keyBase}_idle_anim`, true);

    // Fine-tune offsets and scales per sprite to look perfect
    this.pLevelText.setY(-465); // Fixed Y for alignment
    if (this.activeChar === 'warrior') {
      this.pSprite.setScale(5.5);
      this.pShadow.setScale(5.5);
      this.pSprite.setY(10);
    } else if (this.activeChar === 'archer') {
      this.pSprite.setScale(5.5);
      this.pShadow.setScale(5.5);
      this.pSprite.setY(10);
    }
  }

  private updateSkillCooldownsUI() {
    this.pSkillBars.clear();
    const skills = CLASS_SKILLS[this.activeChar];
    if (!skills) return;

    const unlockedSkills = skills.filter(skill => {
      const currentLevel = getSkillLevel(this.playerStats, skill.id);
      return this.playerStats.level >= skill.unlockedAtLevel && currentLevel > 0;
    });

    if (unlockedSkills.length === 0) return;

    const skillBoxSize = 24;
    const padding = 8;
    const totalWidth = (unlockedSkills.length * skillBoxSize) + ((unlockedSkills.length - 1) * padding);
    let startX = -totalWidth / 2;
    const yOffset = -385;

    for (const skill of unlockedSkills) {
      // Draw background
      this.pSkillBars.fillStyle(0x000000, 0.6);
      this.pSkillBars.fillRect(startX, yOffset, skillBoxSize, skillBoxSize);
      
      const lastCast = this.skillCooldowns[skill.id] || 0;
      const timeSinceCast = this.time.now - lastCast;
      let progress = Math.min(timeSinceCast / skill.baseCooldown, 1);
      
      // Draw fill (yellow/amber)
      const fillHeight = skillBoxSize * progress;
      this.pSkillBars.fillStyle(progress >= 1 ? 0xffeb3b : 0xaaaa00, 1);
      this.pSkillBars.fillRect(startX, yOffset + (skillBoxSize - fillHeight), skillBoxSize, fillHeight);
      
      // Draw border
      this.pSkillBars.lineStyle(1, 0xffffff, 0.3);
      this.pSkillBars.strokeRect(startX, yOffset, skillBoxSize, skillBoxSize);

      startX += skillBoxSize + padding;
    }
  }

  private updatePlayerHpBar() {
    this.pHpBarBg.clear();
    this.pHpBarFill.clear();

    const barWidth = 240;
    const barHeight = 40;
    const xOffset = -barWidth / 2;
    const yOffset = -435;

    // Metallic Frame
    this.pHpBarBg.fillStyle(0x6a6b68, 1);
    this.pHpBarBg.fillRoundedRect(xOffset - 4, yOffset - 4, barWidth + 8, barHeight + 8, 4);
    
    // Inner Shadow/Background
    this.pHpBarBg.fillStyle(0x2a2a2a, 1);
    this.pHpBarBg.fillRect(xOffset, yOffset, barWidth, barHeight);

    const fillPercent = Math.max(0, this.playerHp / this.playerMaxHp);
    let barColor = 0x568765; // Muted green from image
    if (fillPercent < 0.25) {
      barColor = 0xaa3333;
    } else if (fillPercent < 0.5) {
      barColor = 0xc29d29;
    }

    this.pHpBarFill.fillStyle(barColor, 1);
    this.pHpBarFill.fillRect(xOffset, yOffset, barWidth * fillPercent, barHeight);
    
    if (this.pHpText) {
      this.pHpText.setY(yOffset + barHeight / 2);
      this.pHpText.setText(`${Math.ceil(this.playerHp)} / ${this.playerMaxHp}`);
    }
  }

  private createEnemy(x: number, y: number) {
    this.enemyContainer = this.add.container(x, y);

    this.eShadow = this.add.image(0, -105, 'shadow_img').setOrigin(0.5, 0.5).setScale(3.5).setAlpha(0.6);
    // Main enemy sprite (loaded from public/Enemies/IdleBat & AttackBat)
    this.eSprite = this.add.sprite(0, 10, 'bat_idle_1');
    this.eSprite.setOrigin(0.5, 1);
    this.eSprite.setScale(4.5);
    this.eSprite.setFlipX(true);

    this.eHpBarBg = this.add.graphics();
    this.eHpBarFill = this.add.graphics();
    
    this.eHpText = this.add.text(0, 0, '', {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '36px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5).setResolution(3);
    
    this.eSpecialChargeBarBg = this.add.graphics();
    this.eSpecialChargeBarFill = this.add.graphics();

    this.eNameText = this.add.text(0, -112, '', {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '22px',
      fontStyle: 'bold',
      color: '#ffffff'
    }).setOrigin(0.5);

    this.enemyContainer.add([
      this.eShadow,
      this.eSprite, 
      this.eHpBarBg, 
      this.eHpBarFill,
      this.eHpText,
      this.eSpecialChargeBarBg,
      this.eSpecialChargeBarFill,
      this.eNameText
    ]);

    this.enemyHoverTween = null;
    
    this.drawEnemy();
    this.updateEnemyHpBar();
    this.drawSpecialChargeBar(0);
  }

  private drawEnemy() {
    const stageMod = this.currentStageProgress + 1;
    const isBoss = stageMod === 10;
    const isSubBoss = stageMod === 5;
    
    this.currentEnemyType = (stageMod === 1 || stageMod === 3 || stageMod === 5 || stageMod === 7) ? 'rat' : 'bat';
    
    if (this.enemyHoverTween) {
      this.enemyHoverTween.remove();
      this.enemyHoverTween = null;
    }

    if (this.currentEnemyType === 'bat') {
      const startY = isBoss ? 200 : 0;
      this.eSprite.setY(startY);
      this.enemyHoverTween = this.tweens.add({
        targets: this.eSprite,
        y: startY - 8,
        duration: 1000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut'
      });
    } else {
      this.eSprite.setY(30); // Grounded rat
    }
    
    // Play enemy idle animation
    this.eSprite.play(`${this.currentEnemyType}_idle_anim`, true);

    let enemyName = '';
    let scale = this.currentEnemyType === 'rat' ? 7.5 : 4.5;
    let tint = 0xffffff;

    if (isBoss) {
      enemyName = this.currentEnemyType === 'rat' ? '💀 BOSS: RAT KING' : '💀 BOSS: BAT KING';
      scale = this.currentEnemyType === 'rat' ? 7.5 : 9.0;
      tint = 0xff0000;
      this.eNameText.setColor('#ff1744').setFontStyle('900');
    } else if (isSubBoss) {
      enemyName = this.currentEnemyType === 'rat' ? 'Mini Boss: Giant Rat' : 'Mini Boss: White Bat';
      scale = this.currentEnemyType === 'rat' ? 7.5 : 7.1;
      tint = 0xddddff;
      this.eNameText.setColor('#bbbbff').setFontStyle('bold');
    } else if (this.currentEnemyType === 'rat') {
      enemyName = stageMod <= 4 ? 'Common Rat' : 'Rabid Rat';
      tint = stageMod > 4 ? 0xffaaaa : 0xffffff;
      this.eNameText.setColor('#b0bec5').setFontStyle('bold');
    } else {
      enemyName = stageMod <= 4 ? 'Cave Bat' : 'Venomous Bat';
      tint = stageMod > 4 ? 0x66ff66 : 0xffffff;
      this.eNameText.setColor('#90a4ae').setFontStyle('bold');
    }

    this.currentEnemyTint = tint;
    this.eSprite.setScale(scale);
    this.eShadow.setScale(scale);
    if (tint !== 0xffffff) this.eSprite.setTint(tint);
    else this.eSprite.clearTint();
    
    // Scale name text Y offsets up
    this.eNameText.setText(enemyName).setY(-465);
  }

  private updateEnemyHpBar() {
    this.eHpBarBg.clear();
    this.eHpBarFill.clear();

    const isBoss = this.currentStageProgress === 9;
    const barWidth = isBoss ? 280 : 240;
    const barHeight = 40;
    const xOffset = -barWidth / 2;
    const yOffset = -435; // Aligned with player

    // Metallic Frame
    this.eHpBarBg.fillStyle(0x6a6b68, 1);
    this.eHpBarBg.fillRoundedRect(xOffset - 4, yOffset - 4, barWidth + 8, barHeight + 8, 4);
    
    // Inner Shadow/Background
    this.eHpBarBg.fillStyle(0x2a2a2a, 1);
    this.eHpBarBg.fillRect(xOffset, yOffset, barWidth, barHeight);

    const fillPercent = Math.max(0, this.enemyHp / this.enemyMaxHp);
    this.eHpBarFill.fillStyle(isBoss ? 0x8a2323 : 0xaa3333, 1);
    this.eHpBarFill.fillRect(xOffset, yOffset, barWidth * fillPercent, barHeight);
    
    if (this.eHpText) {
      this.eHpText.setY(yOffset + barHeight / 2);
      this.eHpText.setText(`${Math.ceil(this.enemyHp)} / ${this.enemyMaxHp}`);
    }
  }

  private drawSpecialChargeBar(progress: number) {
    this.eSpecialChargeBarBg.clear();
    this.eSpecialChargeBarFill.clear();

    if (progress <= 0 || progress >= 1) return;

    const isBoss = this.currentStageProgress === 9;
    const barWidth = isBoss ? 180 : 140;
    const barHeight = 8;
    const xOffset = -barWidth / 2;
    const yOffset = -385; // Aligned with player skills

    this.eSpecialChargeBarBg.fillStyle(0x212121, 0.6);
    this.eSpecialChargeBarBg.fillRoundedRect(xOffset, yOffset, barWidth, barHeight, 3);

    this.eSpecialChargeBarFill.fillStyle(0xff9100, 1);
    this.eSpecialChargeBarFill.fillRoundedRect(xOffset, yOffset, barWidth * progress, barHeight, 3);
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
          
          if (skill.id === 'spear_flurry' || skill.id === 'arrow_volley') {
            skillProcText = 'FLURRY!';
            finalDmg = Math.round(finalDmg * (3 + (currentLevel * 0.3)));
          } else if (skill.id === 'momentum') {
            skillProcText = 'MOMENTUM! (Def x2)';
            this.defBuffEndTime = this.time.now + 10000 + (currentLevel * 1000);
          } else if (skill.id === 'wind_blessing') {
            skillProcText = 'WIND BLESSING! (Speed x2)';
            this.speedBuffEndTime = this.time.now + 10000 + (currentLevel * 1000);
          }
          
          break; // Use max one skill per attack
        }
      }
    }

    if (skillProcText) {
      this.showFloatingDamage(0, this.playerContainer.x, this.playerContainer.y - 250, false, false, skillProcText, '#ffeb3b');
    }

    const targetX = this.enemyContainer.x;
    const targetY = this.enemyContainer.y;

    const keyBase = this.activeChar === 'warrior' ? 'knight' : 'mage';
    
    this.pSprite.play(`${keyBase}_attack_anim`, true);
    
    if (this.activeChar === 'archer') {
      this.pSprite.once('animationcomplete', () => {
        this.pSprite.play(`${keyBase}_idle_anim`, true);
      });
      // Wait for animation frame before applying damage
      this.time.delayedCall(400, () => {
        this.applyDamageToEnemy(finalDmg, isCrit, 'magic');
        this.isPlayerAttacking = false;
      });

    } else {
      const originalLocalX = 0;

      this.tweens.add({
        targets: this.pSprite,
        x: targetX - 70 - this.playerContainer.x,
        duration: 350,
        yoyo: true,
        hold: 100,
        ease: 'Back.easeOut',
        onComplete: () => {
          this.pSprite.setX(originalLocalX);
          this.pSprite.play(`${keyBase}_idle_anim`, true);
          this.isPlayerAttacking = false;
        }
      });

      this.time.delayedCall(350, () => {
        this.applyDamageToEnemy(finalDmg, isCrit, this.activeChar === 'warrior' ? 'holy' : 'physical');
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
        if (this.currentEnemyTint !== 0xffffff) {
          this.eSprite.setTint(this.currentEnemyTint);
        } else {
          this.eSprite.clearTint();
        }
        this.eSprite.setAlpha(1);
      }
    });

    const fxX = this.enemyContainer.x;
    const fxY = this.enemyContainer.y - 200;
    
    if (attackType === 'magic') {
      this.magicParticles.emitParticleAt(fxX, fxY + 100, 15);
    } else {
      this.hitParticles.emitParticleAt(fxX, fxY + 100, 12);
    }

    this.showFloatingDamage(amount, fxX, fxY, isCrit, false);

    if (this.enemyHp <= 0) {
      this.handleEnemyDeath();
    }
  }



  private executeEnemyBasicAttack() {
    if (this.isPlayerDead || this.isEnemyDead) return;

    const targetContainer = this.playerContainer;

    this.isEnemyAttacking = true;

    this.eSprite.play(`${this.currentEnemyType}_attack_anim`, true).once('animationcomplete', () => {
      this.eSprite.play(`${this.currentEnemyType}_idle_anim`, true);
    });

    let effectSprite: Phaser.GameObjects.Sprite;
    const baseScale = this.currentEnemyType === 'rat' ? 7.5 : 4.5;

    if (this.currentEnemyType === 'bat') {
      const batCenterY = this.enemyContainer.y + this.eSprite.y - (this.eSprite.displayHeight / 2) - 40;
      effectSprite = this.add.sprite(this.enemyContainer.x - 110, batCenterY, 'bat_fx_1');
      effectSprite.setScale(baseScale);
      effectSprite.setFlipX(true);
      effectSprite.play('bat_fx_anim');
    } else {
      effectSprite = this.add.sprite(this.playerContainer.x, this.playerContainer.y, 'rat_fx_1');
      effectSprite.setOrigin(0.5, 1);
      effectSprite.setScale(baseScale);
      effectSprite.setFlipX(true);
      effectSprite.play('rat_fx_anim');
    }

    effectSprite.once('animationcomplete', () => {
      effectSprite.destroy();
      this.isEnemyAttacking = false;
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

    const isBoss = this.currentStageProgress === 9;
    
    // Base scale based on enemy type
    const baseScale = this.currentEnemyType === 'rat' ? 7.5 : 4.5;
    const bossScale = this.currentEnemyType === 'rat' ? 7.5 : 9.0;
    
    let targetScale = isBoss ? bossScale : baseScale;
    
    // Only grow if it's NOT the rat
    if (this.currentEnemyType !== 'rat') {
      targetScale = isBoss ? bossScale * 1.1 : baseScale * 1.2;
    }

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
    this.drawSpecialChargeBar(0);
    this.enemySpecialAttackTimer = 0;

    const isBoss = this.currentStageProgress === 9;

    if (this.isPlayerDead || this.isEnemyDead) {
      this.tweens.add({
        targets: this.eSprite,
        scaleX: isBoss ? (this.currentEnemyType === 'rat' ? 7.5 : 9.0) : (this.currentEnemyType === 'rat' ? 7.5 : 4.5),
        scaleY: isBoss ? (this.currentEnemyType === 'rat' ? 7.5 : 9.0) : (this.currentEnemyType === 'rat' ? 7.5 : 4.5),
        duration: 200,
        onComplete: () => {
          if (this.currentEnemyTint !== 0xffffff) {
            this.eSprite.setTint(this.currentEnemyTint);
          } else {
            this.eSprite.clearTint();
          }
        }
      });
      return;
    }

    const targetContainer = this.playerContainer;
    this.eSprite.play(`${this.currentEnemyType}_attack_anim`, true).once('animationcomplete', () => {
      this.eSprite.setScale(isBoss ? (this.currentEnemyType === 'rat' ? 7.5 : 9.0) : (this.currentEnemyType === 'rat' ? 7.5 : 4.5));
      if (this.currentEnemyTint !== 0xffffff) {
        this.eSprite.setTint(this.currentEnemyTint);
      } else {
        this.eSprite.clearTint();
      }
      this.eSprite.play(`${this.currentEnemyType}_idle_anim`, true);
    });

    let effectSprite: Phaser.GameObjects.Sprite;
    const baseScale = this.currentEnemyType === 'rat' ? 7.5 : 4.5;

    if (this.currentEnemyType === 'bat') {
      const batCenterY = this.enemyContainer.y + this.eSprite.y - (this.eSprite.displayHeight / 2) - 40;
      effectSprite = this.add.sprite(this.enemyContainer.x - 120, batCenterY, 'bat_fx_1');
      effectSprite.setScale(baseScale);
      effectSprite.setFlipX(true);
      effectSprite.setTint(0xff5555);
      effectSprite.play('bat_fx_anim');
    } else {
      effectSprite = this.add.sprite(this.playerContainer.x, this.playerContainer.y, 'rat_fx_1');
      effectSprite.setOrigin(0.5, 1);
      effectSprite.setScale(baseScale);
      effectSprite.setFlipX(true);
      effectSprite.setTint(0xff5555);
      effectSprite.play('rat_fx_anim');
    }

    effectSprite.once('animationcomplete', () => {
      effectSprite.destroy();
      if (this.isPlayerDead) return;

      const finalDmg = Math.round(this.enemyAtk * 3);
      this.cameras.main.shake(300, 0.02);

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

    const fxX = this.playerContainer.x;
    const fxY = this.playerContainer.y - 200;
    
    this.hitParticles.emitParticleAt(fxX, fxY + 100, 10);
    this.showFloatingDamage(finalAmount, fxX, fxY, isSpecialOrCrit, true);

    if (this.playerHp <= 0) {
      this.pSprite.stop();
      this.pLevelText.setText('DEFEATED');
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
      fontSize = isSpecialOrCrit ? '64px' : '48px';
      if (isSpecialOrCrit && !customText) text = `CRITICAL! ${amount}`;
    } else {
      if (this.activeChar === 'archer') {
        fontColor = customColor || (isSpecialOrCrit ? '#00e5ff' : '#80deea');
      } else if (this.activeChar === 'warrior') {
        fontColor = customColor || (isSpecialOrCrit ? '#ffd700' : '#ffea00');
      } else {
        fontColor = customColor || (isSpecialOrCrit ? '#ff5252' : '#ffffff');
      }
      fontSize = isSpecialOrCrit ? '64px' : '48px';
      if (isSpecialOrCrit && !customText) text = `CRITICAL! ${amount}`;
    }

    if (customText) {
      fontColor = customColor || fontColor;
      fontSize = '56px';
    }

    const floatingText = this.add.text(x, y, text, {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize,
      fontStyle: 'bold',
      color: fontColor,
      stroke: '#000000',
      strokeThickness: 4
    }).setOrigin(0.5).setResolution(3);
    floatingText.setDepth(200);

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
    this.drawSpecialChargeBar(0);

    this.isPlayerAttacking = false;
    this.tweens.killTweensOf(this.playerContainer);
    this.tweens.killTweensOf(this.pSprite);
    this.playerContainer.setX(this.cameras.main.width * 0.25);
    this.playerContainer.setAngle(0);
    this.playerContainer.setY(this.cameras.main.height * 0.65 + 200);
    this.playerContainer.setAlpha(1);
    this.pSprite.setX(0);
    const keyBase = this.activeChar === 'warrior' ? 'knight' : 'mage';
    this.pSprite.play(`${keyBase}_idle_anim`, true);



    this.tweens.add({
      targets: this.enemyContainer,
      alpha: 0,
      duration: 350,
      ease: 'Quad.easeIn'
    });

    this.tweens.add({
      targets: this.eSprite,
      scaleY: 0.1,
      scaleX: this.eSprite.scaleX * 1.2,
      y: '+=20',
      duration: 350,
      ease: 'Quad.easeIn',
      onComplete: () => {
        const isBoss = this.currentStageProgress === 9;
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
          const chestSprite = this.add.image(this.enemyContainer.x, this.enemyContainer.y - 60, 'chest_icon').setOrigin(0.5);
          // Need to scale the icon appropriately, it is likely small
          chestSprite.setScale(2.5);
          this.tweens.add({
            targets: chestSprite,
            y: '-=60',
            alpha: 0,
            scale: 3.5, // slightly larger as it floats up
            duration: 900,
            ease: 'Cubic.easeOut',
            onComplete: () => {
              chestSprite.destroy();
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
    this.enemyContainer.setY(this.cameras.main.height * 0.65 + 200);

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
    this.tweens.killTweensOf(this.pSprite);
    this.isPlayerDead = false;
    this.isPlayerAttacking = false;
    this.playerHp = this.playerMaxHp;
    
    this.playerContainer.setX(this.cameras.main.width * 0.25);
    this.playerContainer.setAngle(0);
    this.playerContainer.setY(this.cameras.main.height * 0.65 + 200);
    this.playerContainer.setAlpha(1);
    this.pSprite.setX(0);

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
    
    const prevStageProgress = this.currentStageProgress;
    this.currentStage = newSave.stage;
    this.currentStageProgress = newSave.stageProgress ?? 1;
    
    if (prevStage !== this.currentStage || prevStageProgress !== this.currentStageProgress) {
      this.events.emit('stage-changed-ui', this.currentStage, this.currentStageProgress);
    }

    // If stage changed or character changed, restore everything
    if (prevStage !== this.currentStage || prevChar !== this.activeChar) {
      this.tweens.killTweensOf(this.playerContainer);
      this.tweens.killTweensOf(this.pSprite);
      this.isPlayerAttacking = false;
      this.playerContainer.setX(this.cameras.main.width * 0.25);

      this.playerHp = this.playerMaxHp;
      this.isPlayerDead = false;
      this.playerContainer.setAngle(0);
      this.playerContainer.setY(this.cameras.main.height * 0.65 + 200);
      this.playerContainer.setAlpha(1);
      this.pSprite.setX(0);



      this.playerAttackTimer = 0;

      this.enemyAttackTimer = 0;
      this.enemySpecialAttackTimer = 0;
      this.isEnemyChargingSpecial = false;
      this.drawSpecialChargeBar(0);

      this.spawnNewEnemy();

      if (prevChar !== this.activeChar) {
        this.magicParticles.emitParticleAt(this.playerContainer.x, this.playerContainer.y - 30, 20);
      }

      if (prevStage !== this.currentStage) {
        this.startStageTransition(this.currentStage);
      }
    } else {
      if (!this.isPlayerAttacking) {
        this.drawPlayerCharacter();
      }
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

    const title = this.add.text(width / 2, height * 0.46, titleText, {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: isBoss ? '48px' : '40px',
      fontStyle: '900',
      color: isBoss ? '#ff1744' : '#c084fc',
      shadow: { color: '#000000', blur: 4, stroke: true, fill: true }
    }).setOrigin(0.5);

    const subtitle = this.add.text(width / 2, height * 0.55, subtitleText, {
      fontFamily: 'MatchupPro, sans-serif',
      fontSize: '20px',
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
