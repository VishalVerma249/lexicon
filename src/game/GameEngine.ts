import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import {
  ActionLogEntry,
  ActiveWeapon,
  BiomeId,
  ContextualHint,
  Discipline,
  ElementType,
  EnemyKind,
  FloatingTextHUD,
  GameMode,
  GamePhase,
  GameSettings,
  GameSnapshot,
  MoveStance,
  PlayerStats,
  ProjectedEnemyHUD,
  SaveData,
  UpgradeCard,
  WpmTier,
} from './types';
import {
  COMMANDS,
  computeWpm,
  DISCIPLINE_META,
  parseCommand,
  UPGRADE_POOL,
} from './commands';
import {
  HERO_ORIGINS,
  HeroOrigin,
  HeroOriginId,
  MapNode,
  StoryLine,
  WORLD_MAP_NODES,
} from './story';
import { AudioEngine } from './audio';
import { BIOME_CONFIGS } from './biomes';
import { ARENA_CENTERS, buildOpenWorld, BuiltOpenWorld, getZoneAtZ } from './worldMap';
import { HeatHazeShader } from './shaders';
import { getAttackChoreo } from './combatFX';
import {
  applyShopItem,
  computeKillGoldReward,
  createEmptyVirtues,
  getShopItemCost,
  getStyleRank,
  SHOP_NPCS,
  ShopItemDef,
} from './designSystems';
import { NPC_BY_ID, NPCId, NPCS, DialogueChoice } from './lore';
import {
  advanceQuestEvent,
  createInitialQuestState,
  QuestEventType,
  QuestState,
} from './quests';
import type { StoryChoice } from '../components/StoryOverlay';
import { createEnemyVisual, EnemyVisual } from './enemyMesh';
import { HeroRig } from './heroMesh';
import { PhysicsWorld } from './physics';
import { loadSave, persistSave, recordHighScore } from './storage';
import { VFXSystem } from './vfx';

interface EnemyEntity {
  id: number;
  kind: EnemyKind;
  name: string;
  title?: string;
  visual: EnemyVisual;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  yaw: number;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  radius: number;
  speed: number;
  attackRange: number;
  attackDamage: number;
  isFlying: boolean;
  isBoss: boolean;
  weakness: Discipline;
  weaknessLabel: string;
  resists?: Discipline[];
  // AI state
  aiState: 'chase' | 'windup' | 'recover';
  stateTimer: number;
  attackCooldown: number;
  telegraphDuration: number;
  flashTimer: number;
  // Statuses
  burn: number;
  burnTick: number;
  freeze: number;
  shock: number;
  stun: number;
  vulnerable: number;
  // Boss stance shift
  stanceTimer?: number;
  stanceIndex?: number;
  stanceName?: string;
  stanceColor?: string;
}

interface Projectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  radius: number;
  damage: number;
  element: ElementType;
  fromHero: boolean;
  life: number;
  gravity: number;
  splashRadius: number;
  color: number;
  hitIds: Set<number>;
  bouncesLeft?: number;
  isMeteor?: boolean;
  discipline?: Discipline;
  targetPos?: THREE.Vector3;
  trailTimer: number;
}

interface WaveDef {
  biome: BiomeId;
  enemies: EnemyKind[];
  label?: string;
}

const CAMPAIGN_WAVES: WaveDef[] = [
  { biome: 'valdoria', enemies: ['stalker', 'stalker'] },
  { biome: 'valdoria', enemies: ['stalker', 'golem', 'wisp'] },
  { biome: 'valdoria', enemies: ['boss_warden', 'stalker'], label: 'Act I Boss' },
  { biome: 'grove', enemies: ['wisp', 'acolyte', 'stalker'] },
  { biome: 'grove', enemies: ['golem', 'acolyte', 'wisp', 'wisp'] },
  { biome: 'grove', enemies: ['boss_weaver', 'wisp'], label: 'Act II Boss' },
  { biome: 'citadel', enemies: ['golem', 'golem', 'acolyte', 'stalker'] },
  { biome: 'citadel', enemies: ['acolyte', 'acolyte', 'wisp', 'golem', 'stalker'] },
  { biome: 'citadel', enemies: ['boss_sovereign', 'wisp'], label: 'Final Boss' },
];

const STANCE_ROTATION: { disc: Discipline; name: string; color: string; hex: number }[] = [
  { disc: 'sword', name: 'IRON AEGIS — Use SWORD', color: '#fcd34d', hex: 0xfcd34d },
  { disc: 'martial', name: 'RUNE SHELL — Use MARTIAL', color: '#fb923c', hex: 0xfb923c },
  { disc: 'magic', name: 'VOID ARMOR — Use MAGIC', color: '#c084fc', hex: 0xc084fc },
  { disc: 'gun', name: 'AETHER VEIL — Use GUN', color: '#5eead4', hex: 0x5eead4 },
];

function defaultStats(): PlayerStats {
  return {
    maxHp: 140,
    maxMana: 110,
    maxFocus: 100,
    maxAmmo: 6,
    swordPower: 1,
    martialPower: 1,
    magicPower: 1,
    gunPower: 1,
    moveSpeedMult: 1,
    wpmCritBonus: 0,
    focusSlowScale: 0.34,
    manaRegen: 6.5,
    focusRegen: 17,
    lifesteal: 0,
    armor: 0,
  };
}

export class GameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameSnapshot) => void;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer;
  private bloomPass: UnrealBloomPass;
  private heatPass: ShaderPass;
  private csm: CSM | null = null;
  private cubeRT: THREE.WebGLCubeRenderTarget;
  private cubeCamera: THREE.CubeCamera;
  private physics = new PhysicsWorld();
  private audio = new AudioEngine();
  private hero = new HeroRig();
  private vfx!: VFXSystem;
  private world: BuiltOpenWorld | null = null;
  private currentZoneId = 'courtyard';
  private arenaClearedForTravel = false;
  private nextZoneWaiting: 'grove' | 'citadel' | null = null;
  private nextWaypointZ: number | null = null;
  private nextWaypointLabel: string | null = null;
  private heatBurst = 0;
  private ghostTimer = 0;
  private rippleTimer = 0;
  private envRefreshTimer = 0;
  private save: SaveData;

  private rafId = 0;
  private lastNow = 0;
  private elapsedReal = 0;
  private elapsedSim = 0;
  private snapshotAccum = 0;
  private destroyed = false;
  private contextLost = false;

  // Game state
  private phase: GamePhase = 'title';
  private previousPhase: GamePhase = 'playing';
  private mode: GameMode = 'campaign';
  private currentBiome: BiomeId = 'valdoria';
  private waveIndex = 0;
  private stats: PlayerStats = defaultStats();
  private hp = 140;
  private mana = 110;
  private focus = 100;
  private ammo = 6;
  private reloadingTimer = 0;
  private overdrive = 0;
  private level = 1;
  private xp = 0;
  private xpToNext = 120;
  private score = 0;
  private flow = 1;
  private maxFlow = 1;
  private flowDecayTimer = 0;
  private potions = 3;

  // Hero movement & combat state
  private heroYaw = Math.PI;
  private targetHeroYaw = Math.PI;
  private manualFacing = false;
  private stance: MoveStance = 'idle';
  private weapon: ActiveWeapon = 'sword';
  private circleDir = 1;
  private targetEnemyId: number | null = null;
  private moveOverrideTimer = 0;
  private moveOverrideDir = new THREE.Vector3();
  private moveOverrideSpeed = 5.5;
  private moveOverrideLocksTarget = false;
  private dodgeTimer = 0;
  private parryWindow = 0;
  private blockWindow = 0;
  private ignitedTimer = 0;
  private shieldAmount = 0;
  private levitateTimer = 0;
  private aimedShotTimer = 0;
  private phantomVolleyTimer = 0;
  private timeSlowTimer = 0;
  private wasGrounded = true;
  private jumpComboReady = false;
  private commandCooldowns = new Map<string, number>();

  // Typing / slow-mo state
  private isTyping = false;
  private lastWpm = 0;
  private bestWpm = 0;
  private wpmSamples: number[] = [];
  private lastTier: WpmTier = 'standard';
  private timeScale = 1;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private camFovPunch = 0;
  private camDollyPunch = 0;
  private camRollImpulse = 0;
  private lastHitStyle: 'left' | 'right' | 'overhead' | 'front' = 'front';
  private pendingSwingTimers: number[] = [];
  private damageVignette = 0;
  private parryFlash = 0;
  private fizzleFlash = 0;

  // Entities
  private nextEntityId = 1;
  private enemies: EnemyEntity[] = [];
  private dyingEnemies: EnemyVisual[] = [];
  private projectiles: Projectile[] = [];
  private targetMarker!: THREE.Mesh;
  private floatingTexts: (FloatingTextHUD & { worldPos: THREE.Vector3; ttl: number })[] = [];
  private nextFloatId = 1;
  private actionLog: ActionLogEntry[] = [];
  private nextLogId = 1;
  private banner: { id: number; title: string; subtitle: string; color: string; ttl: number } | null = null;
  private nextBannerId = 1;
  private transitionTimer = 0;
  private pendingTransition: { act: number; biome: BiomeId; biomeName: string; tagline: string } | null = null;
  private upgradeChoices: UpgradeCard[] = [];

  // Run stats
  private kills = 0;
  private combosCount = 0;
  private commandsTyped = 0;
  private cleanCommands = 0;
  private parries = 0;
  private runDuration = 0;
  private dojoRespawnTimer = 0;

  // Studio RPG Expansion: Economy, Virtues, Quests, NPCs, Branching Story, Shop
  private gold = 60;
  private virtues: Record<string, number> = createEmptyVirtues();
  private questState: QuestState = createInitialQuestState();
  private purchasedItems: Record<string, number> = {};
  private shopNpcId: NPCId | null = null;
  private storyChoices: StoryChoice[] = [];
  private activeDialogueChoices: DialogueChoice[] = [];
  private cleanStreak = 0;

  // Chapter 2: World Map, Hero Origin, Story & Live Action feedback
  private currentNodeId: string | null = null;
  private storyLines: StoryLine[] = [];
  private storyOnComplete: (() => void) | null = null;
  private activeAction: {
    id: number;
    word: string;
    label: string;
    discipline: Discipline;
    color: string;
    tier: WpmTier;
    ttl: number;
  } | null = null;
  private nextActiveActionId = 1;

  // Camera tracking
  private camPos = new THREE.Vector3(0, 8, 16);
  private camLook = new THREE.Vector3(0, 1.5, 0);
  private userYawOffset = 0;
  private draggingCam = false;
  private lastDragX = 0;

  constructor(container: HTMLElement, onSnapshot: (snap: GameSnapshot) => void) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.save = loadSave();
    this.audio.setVolumes(this.save.settings.masterVolume, this.save.settings.musicVolume);

    this.scene = new THREE.Scene();
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.2, 260);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    // Cap pixel ratio at 1.5x (looks razor-sharp while eliminating 4K fill-rate lag!)
    const maxPR =
      this.save.settings.graphicsQuality === 'low'
        ? 1
        : this.save.settings.graphicsQuality === 'medium'
          ? 1.25
          : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    this.renderer.shadowMap.enabled = this.save.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    container.appendChild(this.renderer.domElement);

    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    // Half-res Bloom blur (identical soft dreamy glow at 4x faster fill rate!)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      this.save.settings.graphicsQuality === 'high' ? 0.42 : 0.2,
      0.55,
      0.78
    );
    this.composer.addPass(this.bloomPass);
    this.heatPass = new ShaderPass(HeatHazeShader);
    this.composer.addPass(this.heatPass);
    this.composer.addPass(new OutputPass());

    // Dynamic CubeCamera for real live reflections on hero Clearcoat Flake armor & blades
    this.cubeRT = new THREE.WebGLCubeRenderTarget(128, {
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
    });
    this.cubeCamera = new THREE.CubeCamera(0.5, 220, this.cubeRT);
    this.scene.add(this.cubeCamera);

    // Hemisphere + crisp rim lights across entire open world
    const hemi = new THREE.HemisphereLight(0xbad2ff, 0x6e583b, 1.15);
    this.scene.add(hemi);
    const rim = new THREE.DirectionalLight(0xf5c76b, 0.85);
    rim.position.set(-30, 22, -100);
    this.scene.add(rim);

    // Cascaded Shadow Maps (2 crisp tight cascades across 92m — sharper hero shadows at 1/4 the GPU cost!)
    if (this.save.settings.graphicsQuality !== 'low') {
      try {
        this.csm = new CSM({
          maxFar: 92,
          cascades: 2,
          mode: 'practical',
          parent: this.scene,
          shadowMapSize: this.save.settings.graphicsQuality === 'high' ? 1024 : 768,
          lightDirection: new THREE.Vector3(-0.48, -0.78, -0.38).normalize(),
          lightIntensity: 2.6,
          camera: this.camera,
        });
      } catch {
        this.csm = null;
      }
    }

    this.vfx = new VFXSystem(this.scene);

    // Target lock diamond ring
    this.targetMarker = new THREE.Mesh(
      new THREE.RingGeometry(1.15, 1.42, 4),
      new THREE.MeshBasicMaterial({
        color: 0xfcd34d,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    this.targetMarker.rotation.x = -Math.PI / 2;
    this.targetMarker.position.y = 0.1;
    this.targetMarker.visible = false;
    this.scene.add(this.targetMarker);

    this.scene.add(this.hero.root);
    this.hero.applyOriginTheme(this.getSelectedOrigin());

    window.addEventListener('resize', this.handleResize);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost, false);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored, false);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    void this.bootstrap();
  }

  private async bootstrap(): Promise<void> {
    await this.physics.init(26);
    if (this.destroyed) return;
    this.loadBiomeScene('valdoria');
    this.physics.setHeroPosition(0, 1.1, 4);
    this.hero.root.position.set(0, 0, 4);
    this.lastNow = performance.now();
    this.emitSnapshot();
    this.loop(this.lastNow);
  }

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
  };

  private handleVisibilityChange = (): void => {
    if (!document.hidden) {
      this.lastNow = performance.now();
    }
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.contextLost = true;
    cancelAnimationFrame(this.rafId);
  };

  private handleContextRestored = (): void => {
    this.contextLost = false;
    this.lastNow = performance.now();
    if (!this.destroyed) {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private handlePointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (e.button === 0 || e.button === 2) {
      this.draggingCam = true;
      this.lastDragX = e.clientX;
    }
  };
  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.draggingCam) return;
    const dx = e.clientX - this.lastDragX;
    this.lastDragX = e.clientX;
    this.userYawOffset -= dx * 0.006;
  };
  private handlePointerUp = (): void => {
    this.draggingCam = false;
  };

  public getSave(): SaveData {
    return this.save;
  }

  public updateSettings(patch: Partial<GameSettings>): void {
    this.save = {
      ...this.save,
      settings: { ...this.save.settings, ...patch },
    };
    persistSave(this.save);
    this.audio.setVolumes(this.save.settings.masterVolume, this.save.settings.musicVolume);
    const maxPR =
      this.save.settings.graphicsQuality === 'low'
        ? 1
        : this.save.settings.graphicsQuality === 'medium'
          ? 1.25
          : 1.5;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPR));
    this.renderer.shadowMap.enabled = this.save.settings.graphicsQuality !== 'low';
    this.bloomPass.strength =
      this.save.settings.graphicsQuality === 'high'
        ? 0.42
        : this.save.settings.graphicsQuality === 'medium'
          ? 0.22
          : 0.0;
    this.emitSnapshot();
  }

  public setTypingActive(active: boolean): void {
    this.audio.unlock();
    this.isTyping = active;
  }

  public notifyKeystroke(validPrefix: boolean): void {
    this.audio.unlock();
    this.audio.playKeyClick(validPrefix, this.flow);
  }

  public getSelectedOrigin(): HeroOrigin {
    return HERO_ORIGINS.find((h) => h.id === this.save.selectedOrigin) ?? HERO_ORIGINS[0];
  }

  public selectOrigin(originId: HeroOriginId): void {
    this.save = { ...this.save, selectedOrigin: originId };
    persistSave(this.save);
    this.hero.applyOriginTheme(this.getSelectedOrigin());
    this.audio.playCommandConfirm(this.getSelectedOrigin().primaryDiscipline, 'swift');
    this.emitSnapshot();
  }

  public openHeroSelect(): void {
    this.phase = 'hero_select';
    this.isTyping = false;
    this.emitSnapshot();
  }

  public openWorldMap(): void {
    this.phase = 'world_map';
    this.isTyping = false;
    this.emitSnapshot();
  }

  public toggleActionDock(): void {
    this.updateSettings({ showActionDock: !this.save.settings.showActionDock });
  }

  public finishStory(): void {
    const cb = this.storyOnComplete;
    this.storyOnComplete = null;
    this.storyLines = [];
    this.storyChoices = [];
    this.activeDialogueChoices = [];
    if (cb) cb();
    else this.phase = 'playing';
    this.emitSnapshot();
  }

  private checkLevelUp(): boolean {
    if (this.mode === 'dojo' || this.phase === 'levelup') return false;
    if (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.38);
      this.triggerLevelUp();
      return true;
    }
    return false;
  }

  public enterActiveBattle(): void {
    if (!this.physics.world) return;
    if (this.phase === 'story') {
      this.storyOnComplete = null;
      this.storyLines = [];
      this.storyChoices = [];
      this.activeDialogueChoices = [];
    }
    if (this.mode === 'campaign' && this.enemies.length === 0 && !this.nextZoneWaiting) {
      this.spawnCurrentWave();
    }
    const targetBiome: BiomeId = this.nextZoneWaiting ?? this.currentBiome;
    const ac = ARENA_CENTERS[targetBiome];
    const dest = new THREE.Vector3(ac.x, 1.1, ac.z + 8);
    this.physics.resolveCircleObstacles(dest, 0.55);
    this.physics.setHeroPosition(dest.x, 1.1, dest.z);
    this.physics.setHeroVelocity(0, 0, 0);
    this.heroYaw = Math.PI;
    this.targetHeroYaw = Math.PI;
    this.manualFacing = false;
    this.userYawOffset = 0;
    this.camPos.set(dest.x, dest.y + 7.2, dest.z + 12.2);
    this.camLook.set(dest.x, dest.y + 1.4, dest.z - 6);
    this.stance = 'idle';
    this.moveOverrideTimer = 0;
    this.currentZoneId = targetBiome === 'valdoria' ? 'courtyard' : targetBiome;
    this.nextWaypointZ = null;
    this.nextWaypointLabel = null;
    this.updateWaypoints();
    this.vfx.burst(dest, 0xfcd34d, 22, 9, 1.0);
    this.vfx.shockwave(dest, 0xfcd34d, 5.2, 0.4);
    this.audio.playSwordDraw();
    this.phase = 'playing';
    this.ensureTarget();
    this.showBanner('BATTLE BEGINS!', 'Type slash, kick, fireball, or parry!', '#f5c76b');
    this.emitSnapshot();
  }

  public chooseStoryChoice(choiceIdOrKeyword: string): void {
    const match = this.activeDialogueChoices.find(
      (c) => c.id === choiceIdOrKeyword || c.keyword.toLowerCase() === choiceIdOrKeyword.toLowerCase()
    );
    if (!match) return;
    this.virtues[match.virtue] = (this.virtues[match.virtue] ?? 0) + 1;
    if (match.rewardGold) this.gold += match.rewardGold;
    if (match.rewardXp) this.xp += match.rewardXp;
    if (match.rewardPotion) this.potions += match.rewardPotion;
    this.audio.playComboFanfare();
    const rewardNote = [
      match.rewardGold ? `+${match.rewardGold}g` : '',
      match.rewardXp ? `+${match.rewardXp} XP` : '',
      match.rewardPotion ? `+${match.rewardPotion} Potion` : '',
    ]
      .filter(Boolean)
      .join(' · ');
    this.showBanner(
      `${match.virtue.toUpperCase()} +1`,
      rewardNote || match.label,
      '#fcd34d'
    );
    this.storyChoices = [];
    this.activeDialogueChoices = [];
    this.storyLines = [
      {
        speaker: match.responseSpeaker,
        role: match.virtue.toUpperCase(),
        color: '#fcd34d',
        text: match.responseText,
      },
    ];
    this.phase = 'story';
    this.emitSnapshot();
  }

  private emitQuestEvent(type: QuestEventType, value?: string): void {
    if (this.mode === 'dojo') return;
    const res = advanceQuestEvent(this.questState, type, value);
    if (res.next === this.questState) return;
    this.questState = res.next;
    for (const q of res.completedQuests) {
      if (q.reward.gold) this.gold += q.reward.gold;
      if (q.reward.xp) this.xp += q.reward.xp;
      this.audio.playLevelUp();
      this.showBanner(
        `QUEST COMPLETE`,
        `${q.title} (+${q.reward.gold ?? 0}g · +${q.reward.xp ?? 0} XP)`,
        '#4ade80'
      );
      this.pushLog(`Quest done: ${q.title}`, 'utility', 0, 'standard', 'system');
    }
  }

  private getNearbyNpc(): { id: NPCId; name: string; role: string; hasShop: boolean; dist: number } | null {
    const hp = this.physics.world ? this.physics.getHeroPosition() : new THREE.Vector3(0, 1, 88);
    let best: { id: NPCId; name: string; role: string; hasShop: boolean; dist: number } | null = null;
    for (const npc of NPCS) {
      const d = Math.hypot(hp.x - npc.x, hp.z - npc.z);
      if (d <= 8.5 && (!best || d < best.dist)) {
        best = {
          id: npc.id,
          name: npc.name,
          role: npc.role,
          hasShop: npc.id in SHOP_NPCS,
          dist: d,
        };
      }
    }
    return best;
  }

  public talkToNearestNpc(forcedId?: NPCId): void {
    const targetInfo = forcedId
      ? { id: forcedId, name: NPC_BY_ID[forcedId].name, role: NPC_BY_ID[forcedId].role, hasShop: forcedId in SHOP_NPCS, dist: 0 }
      : this.getNearbyNpc();
    if (!targetInfo) {
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.3, 0)),
        'NO NPC NEARBY',
        '#94a3b8',
        'sm',
        'Walk to a glowing ! marker'
      );
      return;
    }
    const npc = NPC_BY_ID[targetInfo.id];
    const worldNpc = this.world?.npcs.find((n) => n.id === npc.id);
    worldNpc?.visual.playTalkGesture();
    this.emitQuestEvent('talk_npc', npc.id);
    this.activeDialogueChoices = npc.dialogue.flatMap((d) => d.choices ?? []).slice(0, 3);
    this.storyChoices = this.activeDialogueChoices.map((c) => ({
      id: c.id,
      keyword: c.keyword,
      label: c.label,
      virtue: c.virtue,
      rewardHint: c.rewardGold ? `+${c.rewardGold}g` : c.rewardPotion ? `+${c.rewardPotion} pot` : c.rewardXp ? `+${c.rewardXp}xp` : undefined,
      color: npc.color,
    }));
    this.playStory(
      npc.dialogue.map((d) => ({
        speaker: d.speaker,
        role: d.role,
        color: d.color,
        text: d.text,
      })),
      () => {
        this.phase = 'playing';
        // After talking to an NPC, check level-up and ensure battle is clearly triggered/guided!
        if (this.checkLevelUp()) return;
        const hpNow = this.physics.getHeroPosition();
        if (this.mode === 'campaign' && this.enemies.length === 0 && !this.nextZoneWaiting) {
          this.spawnCurrentWave();
        }
        if (hpNow.z > 24 && this.enemies.length > 0) {
          this.nextWaypointZ = 14;
          this.nextWaypointLabel = 'Valdoria Battle';
          this.updateWaypoints();
          this.showBanner(
            'BATTLE AWAITS NORTH!',
            'Type "fight" to enter now, or "run" north!',
            '#fcd34d'
          );
          this.pushLog('Enemies await in Valdoria! Type "fight" or walk north.', 'utility', 0, 'standard', 'system');
        } else if (this.nextZoneWaiting) {
          this.updateWaypoints();
          this.showBanner(
            'PATH UNLOCKED!',
            `Walk north or type "fight" to reach ${this.nextZoneWaiting === 'grove' ? 'Whispering Grove' : 'Ashen Citadel'}`,
            this.nextZoneWaiting === 'grove' ? '#4ade80' : '#ff6b35'
          );
        }
        this.emitSnapshot();
      },
      true
    );
  }

  public openShop(forcedId?: NPCId): void {
    const near = forcedId
      ? forcedId
      : this.getNearbyNpc()?.hasShop
        ? this.getNearbyNpc()!.id
        : 'torin';
    if (!(near in SHOP_NPCS)) {
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.3, 0)),
        'NO SHOP HERE',
        '#94a3b8',
        'sm',
        'Visit Torin, Mira, or Vance'
      );
      return;
    }
    this.shopNpcId = near;
    this.phase = 'shop';
    this.isTyping = false;
    this.emitSnapshot();
  }

  public purchaseItem(item: ShopItemDef): void {
    const count = this.purchasedItems[item.id] ?? 0;
    const cost = getShopItemCost(item, count);
    if (this.gold < cost || (item.maxPurchases !== undefined && count >= item.maxPurchases)) {
      this.audio.playFizzle();
      return;
    }
    const res = applyShopItem(item, this.stats);
    this.gold -= cost;
    this.purchasedItems = { ...this.purchasedItems, [item.id]: count + 1 };
    if (res.potionsDelta) this.potions += res.potionsDelta;
    this.hp = Math.min(this.stats.maxHp, this.hp + 20);
    this.mana = Math.min(this.stats.maxMana, this.mana + 25);
    this.audio.playLevelUp();
    this.emitQuestEvent('forge_weapon', item.id);
    this.showBanner('UPGRADE FORGED!', `${item.title} (${item.effectText})`, '#fcd34d');
    this.emitSnapshot();
  }

  public openJournal(): void {
    if (this.phase === 'playing' || this.phase === 'title') {
      this.previousPhase = this.phase;
    }
    this.phase = 'journal';
    this.isTyping = false;
    this.emitSnapshot();
  }

  private playStory(lines: StoryLine[], then: () => void, preserveChoices = false): void {
    if (!preserveChoices) {
      this.storyChoices = [];
      this.activeDialogueChoices = [];
    }
    if (!lines.length) {
      then();
      return;
    }
    this.storyLines = lines;
    this.storyOnComplete = then;
    this.phase = 'story';
    this.isTyping = false;
    this.emitSnapshot();
  }

  private applyOriginToRun(): void {
    const o = this.getSelectedOrigin();
    this.stats = defaultStats();
    if (o.bonuses.hp) this.stats.maxHp += o.bonuses.hp;
    if (o.bonuses.mana) this.stats.maxMana += o.bonuses.mana;
    if (o.bonuses.ammo) this.stats.maxAmmo += o.bonuses.ammo;
    if (o.bonuses.swordPower) this.stats.swordPower += o.bonuses.swordPower;
    if (o.bonuses.martialPower) this.stats.martialPower += o.bonuses.martialPower;
    if (o.bonuses.magicPower) this.stats.magicPower += o.bonuses.magicPower;
    if (o.bonuses.gunPower) this.stats.gunPower += o.bonuses.gunPower;
    if (o.bonuses.moveSpeedMult) this.stats.moveSpeedMult += o.bonuses.moveSpeedMult;
    if (o.bonuses.wpmCritBonus) this.stats.wpmCritBonus += o.bonuses.wpmCritBonus;
    if (o.bonuses.manaRegen) this.stats.manaRegen += o.bonuses.manaRegen;
    this.hero.applyOriginTheme(o);
    this.weapon =
      o.primaryDiscipline === 'sword'
        ? 'sword'
        : o.primaryDiscipline === 'magic'
          ? 'magic'
          : o.primaryDiscipline === 'gun'
            ? 'gun'
            : 'unarmed';
  }

  public startMapNode(nodeId: string): void {
    const node = WORLD_MAP_NODES.find((n) => n.id === nodeId);
    if (!node) return;
    if (!this.save.unlockedNodes.includes(node.id)) return;
    this.audio.unlock();
    this.mode = 'campaign';
    this.currentNodeId = node.id;
    this.waveIndex = node.order - 1;
    this.applyOriginToRun();
    this.hp = this.stats.maxHp;
    this.mana = this.stats.maxMana;
    this.focus = this.stats.maxFocus;
    this.ammo = this.stats.maxAmmo;
    this.reloadingTimer = 0;
    this.overdrive = 0;
    this.potions = 3;
    this.stance = 'idle';
    this.commandCooldowns.clear();
    this.actionLog = [];
    this.floatingTexts = [];
    this.storyChoices = [];
    this.activeDialogueChoices = [];
    this.clearEnemies();
    this.clearProjectiles();
    // Start inside cozy Oakhaven Village when starting fresh Act I courtyard campaign!
    const arenaCenter = ARENA_CENTERS[node.biome];
    this.loadBiomeScene(node.biome);
    if (node.id === 'act1_courtyard') {
      this.physics.setHeroPosition(0, 1.1, 82);
      this.camPos.set(0, 7.6, 94.5);
      this.camLook.set(0, 1.5, 72);
      this.nextWaypointZ = 14;
      this.nextWaypointLabel = 'Valdoria Battle';
    } else {
      this.physics.setHeroPosition(arenaCenter.x, 1.1, arenaCenter.z + 8);
      this.camPos.set(arenaCenter.x, 7.6, arenaCenter.z + 20.5);
      this.camLook.set(arenaCenter.x, 1.5, arenaCenter.z - 4);
      this.nextWaypointZ = null;
      this.nextWaypointLabel = null;
    }
    this.physics.setHeroVelocity(0, 0, 0);
    this.heroYaw = Math.PI;
    this.targetHeroYaw = Math.PI;
    this.manualFacing = false;
    this.arenaClearedForTravel = false;
    this.nextZoneWaiting = null;
    this.updateWaypoints();

    node.enemies.forEach((kind, i) => {
      const angle = (i - (node.enemies.length - 1) * 0.5) * 0.65 - Math.PI * 0.5;
      const dist = kind.startsWith('boss_') ? 11.5 : 10 + (i % 2) * 3.5;
      this.spawnEnemy(kind, arenaCenter.x + Math.cos(angle) * dist, arenaCenter.z + Math.sin(angle) * dist, node.hpScale);
    });
    this.ensureTarget();
    this.refreshEnvReflection();

    const beginBattle = () => {
      this.phase = 'playing';
      this.showBanner(
        node.isBoss ? (node.bossName ?? node.name).toUpperCase() : node.name.toUpperCase(),
        node.tip,
        node.isBoss ? '#f87171' : '#f5c76b'
      );
      this.pushLog(`Entered ${node.name}`, 'utility', 0, 'standard', 'system');
      this.emitSnapshot();
    };

    if (node.introStory.length > 0) {
      this.playStory(node.introStory, beginBattle);
    } else {
      beginBattle();
    }
  }

  public startNewGame(mode: GameMode): void {
    this.audio.unlock();
    this.mode = mode;
    this.currentNodeId = mode === 'campaign' ? 'act1_courtyard' : null;
    this.applyOriginToRun();
    this.hp = this.stats.maxHp;
    this.mana = this.stats.maxMana;
    this.focus = this.stats.maxFocus;
    this.ammo = this.stats.maxAmmo;
    this.reloadingTimer = 0;
    this.overdrive = 0;
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 120;
    this.score = 0;
    this.flow = 1;
    this.maxFlow = 1;
    this.potions = mode === 'dojo' ? 99 : 3;
    this.waveIndex = 0;
    this.kills = 0;
    this.combosCount = 0;
    this.commandsTyped = 0;
    this.cleanCommands = 0;
    this.parries = 0;
    this.runDuration = 0;
    this.lastWpm = 0;
    this.bestWpm = 0;
    this.wpmSamples = [];
    this.lastTier = 'standard';
    this.stance = 'idle';
    this.ignitedTimer = 0;
    this.shieldAmount = 0;
    this.levitateTimer = 0;
    this.aimedShotTimer = 0;
    this.phantomVolleyTimer = 0;
    this.timeSlowTimer = 0;
    this.parryWindow = 0;
    this.blockWindow = 0;
    this.dodgeTimer = 0;
    this.commandCooldowns.clear();
    this.actionLog = [];
    this.floatingTexts = [];
    this.userYawOffset = 0;

    this.clearEnemies();
    this.clearProjectiles();

    const startBiome: BiomeId = mode === 'endless' ? 'valdoria' : 'valdoria';
    this.loadBiomeScene(startBiome);
    this.physics.setHeroPosition(0, 1.1, 8);
    this.physics.setHeroVelocity(0, 0, 0);
    this.heroYaw = Math.PI;
    this.targetHeroYaw = Math.PI;
    this.manualFacing = false;
    this.phase = 'playing';

    if (mode === 'dojo') {
      this.spawnDojoSquad();
      this.showBanner('TRAINING DOJO', 'Try slash, kick, freeze → kick, aim → snipe, or draw!', '#7dd3fc');
      this.pushLog('Dojo ready — test any command freely!', 'utility', 0, 'standard', 'system');
    } else {
      this.spawnCurrentWave();
      this.showBanner(
        mode === 'endless' ? 'ENDLESS GRIMOIRE' : 'ACT I · VALDORIA',
        mode === 'endless' ? 'Survive escalating waves & bosses!' : 'Type to move, think to conquer.',
        '#f5c76b'
      );
      this.pushLog('Type commands + Enter. Typing slows time!', 'utility', 0, 'standard', 'system');
    }
    this.emitSnapshot();
  }

  public openOverlay(overlay: 'paused' | 'codex' | 'settings'): void {
    if (this.phase === 'playing' || this.phase === 'title') {
      this.previousPhase = this.phase;
    }
    this.isTyping = false;
    this.phase = overlay;
    this.emitSnapshot();
  }

  public closeOverlay(): void {
    this.phase = this.previousPhase === 'title' ? 'title' : 'playing';
    this.emitSnapshot();
  }

  public returnToTitle(): void {
    this.clearEnemies();
    this.clearProjectiles();
    this.loadBiomeScene('valdoria');
    this.physics.setHeroPosition(0, 1.1, 4);
    this.physics.setHeroVelocity(0, 0, 0);
    this.stance = 'idle';
    this.weapon = 'sword';
    this.phase = 'title';
    this.isTyping = false;
    this.emitSnapshot();
  }

  public chooseUpgrade(cardIdOrKeyword: string): void {
    if (this.phase !== 'levelup') return;
    const norm = cardIdOrKeyword.trim().toLowerCase();
    const card = this.upgradeChoices.find(
      (c) => c.id === norm || c.keyword === norm || c.title.toLowerCase().includes(norm)
    );
    if (!card) return;
    card.apply(this.stats);
    this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.25));
    this.mana = this.stats.maxMana;
    this.focus = this.stats.maxFocus;
    this.ammo = this.stats.maxAmmo;
    this.audio.playLevelUp();
    this.vfx.burst(this.physics.getHeroPosition(), 0xfcd34d, 30, 11, 1.2);
    this.showBanner(card.title.toUpperCase(), card.statText, card.color);
    this.upgradeChoices = [];
    this.phase = 'playing';
    this.emitSnapshot();
  }

  private loadBiomeScene(biomeId: BiomeId): void {
    this.currentBiome = biomeId;
    const cfg = BIOME_CONFIGS[biomeId];
    this.scene.background = new THREE.Color(cfg.fogColor);
    this.scene.fog = new THREE.FogExp2(cfg.fogColor, cfg.fogDensity * 0.85);
    this.audio.setBiome(biomeId);

    // Build the entire interconnected 180m open world ONCE for seamless walking between arenas!
    if (!this.world) {
      this.world = buildOpenWorld(
        this.scene,
        this.physics,
        this.save.settings.graphicsQuality !== 'low',
        (mat) => this.csm?.setupMaterial(mat)
      );
      this.refreshEnvReflection();
    }
    this.world.skyMat.uniforms.topColor.value.setHex(cfg.skyTop);
    this.world.skyMat.uniforms.midColor.value.setHex(cfg.skyMid);
    this.world.skyMat.uniforms.horizonColor.value.setHex(cfg.skyHorizon);
  }

  private refreshEnvReflection(): void {
    if (!this.physics.world) return;
    const hPos = this.physics.getHeroPosition();
    const prevAuto = this.renderer.shadowMap.autoUpdate;
    const prevRefVis = this.world?.reflector?.visible ?? false;
    this.hero.root.visible = false;
    if (this.world?.reflector) this.world.reflector.visible = false;
    this.renderer.shadowMap.autoUpdate = false;
    this.cubeCamera.position.set(hPos.x, Math.max(2.2, hPos.y + 1.5), hPos.z);
    try {
      this.cubeCamera.update(this.renderer, this.scene);
      this.hero.setEnvMap(this.cubeRT.texture);
    } catch {
      // Ignore if context lost
    }
    this.renderer.shadowMap.autoUpdate = prevAuto;
    if (this.world?.reflector) this.world.reflector.visible = prevRefVis;
    this.hero.root.visible = true;
  }

  private updateWaypoints(): void {
    if (!this.world) return;
    const hZ = this.physics.world ? this.physics.getHeroPosition().z : 88;
    const courtyardWaiting =
      this.enemies.length > 0 && hZ > 24 && !this.nextZoneWaiting;
    this.world.waypointBeacons.toCourtyard.visible = courtyardWaiting;
    this.world.waypointBeacons.toGrove.visible = this.nextZoneWaiting === 'grove';
    this.world.waypointBeacons.toCitadel.visible = this.nextZoneWaiting === 'citadel';
  }

  private prefersReducedMotion(): boolean {
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  private coordinateCameraImpact(fovKick: number, dollyKick: number, shake: number, roll = 0, hitstop = 0): void {
    const rm = this.prefersReducedMotion();
    if (hitstop > 0) this.hitstopTimer = Math.max(this.hitstopTimer, hitstop);
    if (rm) {
      this.shakeIntensity = Math.max(this.shakeIntensity, shake * 0.25);
      return;
    }
    this.shakeIntensity = Math.max(this.shakeIntensity, shake);
    this.camFovPunch = THREE.MathUtils.clamp(this.camFovPunch + fovKick, -9, 9);
    this.camDollyPunch = THREE.MathUtils.clamp(this.camDollyPunch + dollyKick, -1.6, 1.8);
    this.camRollImpulse = THREE.MathUtils.clamp(this.camRollImpulse + roll, -0.06, 0.06);
  }

  private scheduleSwingRelease(delayMs: number, fn: () => void): void {
    const tid = window.setTimeout(() => {
      const idx = this.pendingSwingTimers.indexOf(tid);
      if (idx !== -1) this.pendingSwingTimers.splice(idx, 1);
      if (this.destroyed || this.phase !== 'playing') return;
      fn();
    }, delayMs);
    this.pendingSwingTimers.push(tid);
  }

  private clearEnemies(): void {
    for (const tid of this.pendingSwingTimers) window.clearTimeout(tid);
    this.pendingSwingTimers = [];
    for (const e of this.enemies) {
      e.visual.dispose();
      this.scene.remove(e.visual.root);
    }
    this.enemies = [];
    for (const dv of this.dyingEnemies) {
      dv.dispose();
      this.scene.remove(dv.root);
    }
    this.dyingEnemies = [];
    this.targetEnemyId = null;
  }

  private clearProjectiles(): void {
    for (const pr of this.projectiles) {
      this.scene.remove(pr.mesh);
      pr.mesh.geometry.dispose();
      (pr.mesh.material as THREE.Material).dispose();
    }
    this.projectiles = [];
  }

  private spawnDojoSquad(): void {
    this.clearEnemies();
    this.spawnEnemy('stalker', -4.5, -5.5);
    this.spawnEnemy('golem', 0, -7.5);
    this.spawnEnemy('wisp', 5.2, -6.5);
    this.spawnEnemy('acolyte', 0, -13.0);
    // Extra generous HP & slower attacks for comfortable dojo practice
    for (const e of this.enemies) {
      e.maxHp = Math.round(e.maxHp * 1.8);
      e.hp = e.maxHp;
      e.attackDamage = Math.max(4, Math.round(e.attackDamage * 0.4));
      e.telegraphDuration = Math.max(1.5, e.telegraphDuration * 1.35);
      e.attackCooldown = 3.2;
    }
    this.ensureTarget();
  }

  private spawnCurrentWave(): void {
    this.clearEnemies();
    if (this.mode === 'campaign') {
      const def = CAMPAIGN_WAVES[this.waveIndex];
      if (!def) {
        this.finishRun(true);
        return;
      }
      if (def.biome !== this.currentBiome) {
        const cfg = BIOME_CONFIGS[def.biome];
        this.pendingTransition = { act: cfg.act, biome: def.biome, biomeName: cfg.name, tagline: cfg.tagline };
        this.transitionTimer = 2.4;
        this.phase = 'transition';
        this.loadBiomeScene(def.biome);
        this.physics.setHeroPosition(0, 1.1, 10);
        this.physics.setHeroVelocity(0, 0, 0);
      }
      def.enemies.forEach((kind, i) => {
        const angle = ((i - (def.enemies.length - 1) * 0.5) * 0.65) - Math.PI * 0.5;
        const dist = kind.startsWith('boss_') ? 11.5 : 10 + (i % 2) * 3.5;
        this.spawnEnemy(kind, Math.cos(angle) * dist, Math.sin(angle) * dist);
      });
      if (def.label) {
        const boss = this.enemies.find((e) => e.isBoss);
        if (boss) {
          this.showBanner(boss.name.toUpperCase(), boss.title ?? def.label, '#f87171');
        }
      } else {
        this.showBanner(`WAVE ${this.waveIndex + 1}`, BIOME_CONFIGS[def.biome].name, '#f5c76b');
      }
    } else {
      // Endless wave scaling
      const w = this.waveIndex + 1;
      const biomeCycle: BiomeId[] = ['valdoria', 'grove', 'citadel'];
      const wantBiome = biomeCycle[Math.floor((w - 1) / 3) % 3];
      if (wantBiome !== this.currentBiome) {
        this.loadBiomeScene(wantBiome);
        this.physics.setHeroPosition(0, 1.1, 10);
      }
      const list: EnemyKind[] = [];
      if (w % 4 === 0) {
        const bossPool: EnemyKind[] = ['boss_warden', 'boss_weaver', 'boss_sovereign'];
        list.push(bossPool[Math.floor(w / 4 - 1) % 3]);
      }
      const count = Math.min(8, 2 + Math.floor(w * 0.85));
      const pool: EnemyKind[] = ['stalker', 'golem', 'wisp', 'acolyte'];
      for (let i = 0; i < count; i++) {
        list.push(pool[(w + i) % pool.length]);
      }
      list.forEach((kind, i) => {
        const a = (i / list.length) * Math.PI * 2;
        const dist = 12 + (i % 2) * 4;
        this.spawnEnemy(kind, Math.cos(a) * dist, Math.sin(a) * dist, 1 + (w - 1) * 0.14);
      });
      this.showBanner(`ENDLESS WAVE ${w}`, `${list.length} foes descend!`, '#c084fc');
    }
    this.ensureTarget();
  }

  private spawnEnemy(kind: EnemyKind, x: number, z: number, hpScale = 1): EnemyEntity {
    const visual = createEnemyVisual(kind);
    const pos = new THREE.Vector3(x, visual.baseY, z);
    visual.root.position.copy(pos);
    this.scene.add(visual.root);
    visual.playSpawnPop();

    const cfg: Record<
      EnemyKind,
      {
        name: string;
        title?: string;
        hp: number;
        shield: number;
        radius: number;
        speed: number;
        range: number;
        dmg: number;
        fly: boolean;
        boss: boolean;
        weak: Discipline;
        weakLabel: string;
        resists?: Discipline[];
        tele: number;
      }
    > = {
      stalker: {
        name: 'Shade Stalker',
        hp: 95,
        shield: 0,
        radius: 0.9,
        speed: 5.4,
        range: 2.6,
        dmg: 14,
        fly: false,
        boss: false,
        weak: 'sword',
        weakLabel: 'SWORD / PARRY',
        tele: 0.95,
      },
      golem: {
        name: 'Stone Golem',
        hp: 190,
        shield: 0,
        radius: 1.45,
        speed: 2.9,
        range: 3.4,
        dmg: 24,
        fly: false,
        boss: false,
        weak: 'martial',
        weakLabel: 'KICK / MAGIC',
        resists: ['sword', 'gun'],
        tele: 1.35,
      },
      wisp: {
        name: 'Arcane Wisp',
        hp: 78,
        shield: 0,
        radius: 1.0,
        speed: 4.1,
        range: 15.0,
        dmg: 13,
        fly: true,
        boss: false,
        weak: 'gun',
        weakLabel: 'GUN / BOLT',
        resists: ['martial'],
        tele: 1.15,
      },
      acolyte: {
        name: 'Runic Acolyte',
        hp: 110,
        shield: 95,
        radius: 1.0,
        speed: 3.1,
        range: 13.5,
        dmg: 16,
        fly: false,
        boss: false,
        weak: 'martial',
        weakLabel: 'PALM / KICK',
        resists: ['magic'],
        tele: 1.2,
      },
      boss_warden: {
        name: 'Varnok',
        title: 'The Iron Warden',
        hp: 580,
        shield: 0,
        radius: 2.1,
        speed: 3.8,
        range: 4.6,
        dmg: 30,
        fly: false,
        boss: true,
        weak: 'magic',
        weakLabel: 'FREEZE → KICK / FIRE',
        resists: ['sword'],
        tele: 1.3,
      },
      boss_weaver: {
        name: 'Sylvara',
        title: 'The Storm Weaver',
        hp: 640,
        shield: 180,
        radius: 2.0,
        speed: 4.6,
        range: 16.5,
        dmg: 26,
        fly: true,
        boss: true,
        weak: 'gun',
        weakLabel: 'SNIPE / FAN / BREAK',
        resists: ['magic'],
        tele: 1.25,
      },
      boss_sovereign: {
        name: 'Malakor',
        title: 'Sovereign of Silence',
        hp: 860,
        shield: 220,
        radius: 2.2,
        speed: 4.9,
        range: 5.5,
        dmg: 34,
        fly: false,
        boss: true,
        weak: 'sword',
        weakLabel: 'MATCH AURA COLOR',
        tele: 1.15,
      },
    };

    const c = cfg[kind];
    const entity: EnemyEntity = {
      id: this.nextEntityId++,
      kind,
      name: c.name,
      title: c.title,
      visual,
      pos,
      vel: new THREE.Vector3(),
      yaw: 0,
      hp: Math.round(c.hp * hpScale),
      maxHp: Math.round(c.hp * hpScale),
      shield: Math.round(c.shield * hpScale),
      maxShield: Math.round(c.shield * hpScale),
      radius: c.radius,
      speed: c.speed,
      attackRange: c.range,
      attackDamage: Math.round(c.dmg * (0.85 + hpScale * 0.15)),
      isFlying: c.fly,
      isBoss: c.boss,
      weakness: c.weak,
      weaknessLabel: c.weakLabel,
      resists: c.resists,
      aiState: 'chase',
      stateTimer: 0,
      attackCooldown: 1.2 + Math.random() * 0.9,
      telegraphDuration: c.tele,
      flashTimer: 0,
      burn: 0,
      burnTick: 0,
      freeze: 0,
      shock: 0,
      stun: 0,
      vulnerable: 0,
      stanceTimer: kind === 'boss_sovereign' ? 12 : undefined,
      stanceIndex: kind === 'boss_sovereign' ? 0 : undefined,
      stanceName: kind === 'boss_sovereign' ? STANCE_ROTATION[0].name : undefined,
      stanceColor: kind === 'boss_sovereign' ? STANCE_ROTATION[0].color : undefined,
    };

    this.enemies.push(entity);
    return entity;
  }

  private ensureTarget(): EnemyEntity | null {
    if (this.enemies.length === 0) {
      this.targetEnemyId = null;
      return null;
    }
    const hPos = this.physics.world ? this.physics.getHeroPosition() : new THREE.Vector3(0, 1, 88);
    // Do NOT lock onto enemies across safe zones (Oakhaven Village / Lantern King's Road)
    if (hPos.z > 24) {
      this.targetEnemyId = null;
      return null;
    }
    const existing = this.enemies.find((e) => e.id === this.targetEnemyId);
    if (existing && existing.pos.distanceTo(hPos) <= 46) return existing;
    let best: EnemyEntity | null = null;
    let bestD = 46 * 46;
    for (const e of this.enemies) {
      const d = e.pos.distanceToSquared(hPos);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    this.targetEnemyId = best ? best.id : null;
    return best;
  }

  private cycleTarget(): void {
    if (this.enemies.length <= 1) return;
    const idx = this.enemies.findIndex((e) => e.id === this.targetEnemyId);
    const next = this.enemies[(idx + 1) % this.enemies.length];
    this.targetEnemyId = next.id;
    this.spawnFloating(next.pos, 'LOCKED', '#fcd34d', 'sm');
  }

  // ==================== COMMAND EXECUTION ====================
  public submitCommand(raw: string, elapsedMs: number, backspaces: number): void {
    this.audio.unlock();
    const trimmed = raw.trim();
    if (!trimmed) return;
    const lower = trimmed.toLowerCase();

    // Global meta commands usable anywhere
    if (lower === 'start' || lower === 'play' || lower === 'campaign') {
      if (this.phase === 'title' || this.phase === 'victory' || this.phase === 'defeat') {
        this.startNewGame('campaign');
        return;
      }
    }
    if (lower === 'endless' || lower === 'arena') {
      if (this.phase === 'title' || this.phase === 'victory' || this.phase === 'defeat') {
        this.startNewGame('endless');
        return;
      }
    }
    if (lower === 'dojo' || lower === 'train' || lower === 'practice') {
      if (this.phase === 'title' || this.phase === 'victory' || this.phase === 'defeat') {
        this.startNewGame('dojo');
        return;
      }
    }
    if (lower === 'codex' || lower === 'grimoire' || lower === 'help' || lower === 'commands') {
      this.openOverlay('codex');
      return;
    }
    if (lower === 'map' || lower === 'world' || lower === 'travel') {
      this.openWorldMap();
      return;
    }
    if (lower === 'hero' || lower === 'character' || lower === 'class' || lower === 'origin') {
      this.openHeroSelect();
      return;
    }
    if (lower === 'quests' || lower === 'quest' || lower === 'journal' || lower === 'log') {
      this.openJournal();
      return;
    }
    if (lower === 'talk' || lower === 'speak' || lower === 'greet' || lower === 'interact') {
      this.talkToNearestNpc();
      return;
    }
    if (lower === 'buy' || lower === 'shop' || lower === 'forge' || lower === 'merchant') {
      this.openShop();
      return;
    }
    if (lower === 'fight' || lower === 'battle' || lower === 'engage' || lower === 'enter battle') {
      if (this.phase === 'playing') {
        this.enterActiveBattle();
        return;
      }
    }
    if (lower === 'dock' || lower === 'list' || lower === 'skills') {
      this.toggleActionDock();
      return;
    }
    if (lower === 'pause' || lower === 'menu') {
      if (this.phase === 'playing') this.openOverlay('paused');
      return;
    }
    if (lower === 'resume') {
      if (this.phase === 'paused' || this.phase === 'codex' || this.phase === 'settings') {
        this.closeOverlay();
      }
      return;
    }

    // Allow typing upgrade card keyword on level-up!
    if (this.phase === 'levelup') {
      this.chooseUpgrade(lower);
      return;
    }

    if (this.phase !== 'playing') return;

    const parsed = parseCommand(trimmed, this.save.settings.typoMode);
    this.commandsTyped += 1;
    this.save.lifetimeCommands += 1;

    if (!parsed) {
      this.audio.playFizzle();
      this.fizzleFlash += 1;
      this.flow = 1;
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)),
        'FIZZLE!',
        '#f87171',
        'sm',
        `"${trimmed}" unknown`
      );
      this.vfx.burst(this.physics.getHeroPosition().add(new THREE.Vector3(0, 1.3, 0)), 0x888899, 8, 3, 0.7, 4, 0.35);
      this.pushLog(trimmed, 'utility', 0, 'standard', 'fizzle', 'Unknown command');
      this.emitSnapshot();
      return;
    }

    const cmd = parsed.command;
    const cd = this.commandCooldowns.get(cmd.id) ?? 0;
    if (cd > 0) {
      this.audio.playFizzle();
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)),
        `COOLDOWN ${cd.toFixed(1)}s`,
        '#94a3b8',
        'sm'
      );
      return;
    }

    if (cmd.manaCost && this.mana < cmd.manaCost) {
      this.audio.playFizzle();
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)),
        'LOW MANA',
        '#c084fc',
        'sm',
        'Type meditate!'
      );
      return;
    }

    if (cmd.ammoCost && this.ammo < cmd.ammoCost) {
      this.audio.playFizzle();
      this.spawnFloating(
        this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)),
        'EMPTY!',
        '#5eead4',
        'sm',
        'Type reload!'
      );
      return;
    }

    // Compute live WPM & Power multiplier
    const wpmRes = computeWpm(trimmed.length, elapsedMs, backspaces, this.stats.wpmCritBonus);
    const fuzzyPenalty = parsed.fuzzyDistance > 0 ? Math.max(0.7, 1 - parsed.fuzzyDistance * 0.14) : 1;
    const powerMult = wpmRes.multiplier * fuzzyPenalty;

    this.lastWpm = wpmRes.wpm;
    this.bestWpm = Math.max(this.bestWpm, wpmRes.wpm);
    this.wpmSamples.push(wpmRes.wpm);
    this.lastTier = wpmRes.tier;

    if (parsed.fuzzyDistance === 0 && wpmRes.clean) {
      this.cleanCommands += 1;
      this.flow = Math.min(5, this.flow + 0.5);
      this.maxFlow = Math.max(this.maxFlow, Math.floor(this.flow));
      this.flowDecayTimer = 6.5;
      this.focus = Math.min(this.stats.maxFocus, this.focus + 6);
    }

    // Spend costs & set cooldown
    if (cmd.manaCost) this.mana = Math.max(0, this.mana - cmd.manaCost);
    if (cmd.ammoCost) this.ammo = Math.max(0, this.ammo - cmd.ammoCost);
    if (cmd.cooldown) this.commandCooldowns.set(cmd.id, cmd.cooldown);
    if (cmd.discipline !== 'move') {
      this.overdrive = Math.min(100, this.overdrive + (wpmRes.tier === 'legendary' ? 14 : wpmRes.tier === 'mastered' ? 10 : 7));
    }

    this.audio.playCommandConfirm(cmd.discipline, wpmRes.tier);
    const tierBadge =
      wpmRes.tier === 'legendary'
        ? 'LEGENDARY!'
        : wpmRes.tier === 'mastered'
          ? 'MASTERED'
          : wpmRes.tier === 'swift'
            ? 'SWIFT'
            : undefined;

    this.pushLog(
      parsed.fuzzyDistance > 0 ? `${trimmed} → ${cmd.primary}` : cmd.primary,
      cmd.discipline,
      wpmRes.wpm,
      wpmRes.tier,
      parsed.fuzzyDistance > 0 ? 'fuzzy' : 'ok',
      tierBadge
    );

    // Visual aura on legendary typing speed!
    if (wpmRes.tier === 'legendary') {
      const hp = this.physics.getHeroPosition();
      this.vfx.shockwave(hp, 0xfcd34d, 4.5, 0.35);
      this.score += 45;
    }

    // Crystal-clear live feedback pill ("WHAT AM I DOING RIGHT NOW?")
    const dm = DISCIPLINE_META[cmd.discipline];
    this.activeAction = {
      id: this.nextActiveActionId++,
      word: cmd.primary.toUpperCase(),
      label: cmd.shortHint,
      discipline: cmd.discipline,
      color: dm.color,
      tier: wpmRes.tier,
      ttl: 1.55,
    };

    this.executeAction(cmd.id, parsed.direction, powerMult, wpmRes.tier);
    this.emitSnapshot();
  }

  private getDirectionVector(dir?: 'left' | 'right' | 'forward' | 'back' | 'around'): THREE.Vector3 {
    const hPos = this.physics.getHeroPosition();
    const target = this.ensureTarget();
    const fwd = target
      ? new THREE.Vector3(target.pos.x - hPos.x, 0, target.pos.z - hPos.z).normalize()
      : new THREE.Vector3(Math.sin(this.heroYaw), 0, Math.cos(this.heroYaw)).normalize();
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    if (dir === 'left') return right.clone().negate();
    if (dir === 'right') return right;
    if (dir === 'back') return fwd.clone().negate();
    return fwd;
  }

  private faceTargetOrDirection(dirVec?: THREE.Vector3): void {
    const hPos = this.physics.getHeroPosition();
    const target = this.ensureTarget();
    if (dirVec && dirVec.lengthSq() > 0.01) {
      this.heroYaw = Math.atan2(dirVec.x, dirVec.z);
      this.targetHeroYaw = this.heroYaw;
    } else if (target && target.pos.distanceTo(hPos) < 28) {
      this.heroYaw = Math.atan2(target.pos.x - hPos.x, target.pos.z - hPos.z);
      this.targetHeroYaw = this.heroYaw;
      this.manualFacing = false;
    }
  }

  private executeAction(
    id: string,
    dir: 'left' | 'right' | 'forward' | 'back' | 'around' | undefined,
    power: number,
    tier: WpmTier
  ): void {
    const hPos = this.physics.getHeroPosition();
    const target = this.ensureTarget();
    const fwd = this.getDirectionVector('forward');
    const dirVec = dir ? this.getDirectionVector(dir) : fwd;
    const isAir = !this.physics.isHeroGrounded() || this.levitateTimer > 0;
    const critColor =
      tier === 'legendary' ? '#fcd34d' : tier === 'mastered' ? '#7dd3fc' : '#ffffff';

    // Handle movement & stance
    switch (id) {
      case 'run':
        this.stance = 'run';
        this.moveOverrideTimer = 0;
        this.audio.playJump();
        this.vfx.burst(hPos, 0xd4c5a9, 8, 4, 0.7);
        return;
      case 'walk':
        this.stance = 'walk';
        this.moveOverrideTimer = 0;
        return;
      case 'sprint':
        this.stance = 'sprint';
        this.vfx.shockwave(hPos, 0x7dd3fc, 3.2, 0.3);
        return;
      case 'stop':
        this.stance = 'idle';
        this.moveOverrideTimer = 0;
        this.physics.setHeroHorizontalVelocity(0, 0);
        return;
      case 'crouch':
        this.stance = 'crouch';
        this.focus = Math.min(this.stats.maxFocus, this.focus + 15);
        return;
      case 'circle':
        this.stance = 'circle';
        this.circleDir *= -1;
        return;
      case 'target':
        this.manualFacing = false;
        this.userYawOffset = 0;
        this.cycleTarget();
        return;
      case 'jump': {
        this.audio.playJump();
        this.hero.triggerJumpLaunch();
        this.physics.setHeroVelocity(
          dirVec.x * (dir ? 9 : 4),
          15.5,
          dirVec.z * (dir ? 9 : 4)
        );
        this.jumpComboReady = true;
        this.vfx.shockwave(hPos, 0x7dd3fc, 2.8, 0.32);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2, 0)), 'JUMP!', '#7dd3fc', 'sm');
        return;
      }
      case 'dodge': {
        const dVec = dir ? this.getDirectionVector(dir) : this.getDirectionVector('left');
        this.dodgeTimer = 0.52;
        this.moveOverrideDir.copy(dVec);
        this.moveOverrideSpeed = 16;
        this.moveOverrideLocksTarget = true;
        this.moveOverrideTimer = 0.34;
        this.physics.setHeroHorizontalVelocity(dVec.x * 16, dVec.z * 16);
        this.hero.triggerAction(dir === 'right' ? 'side_dodge_right' : 'side_dodge_left', 0.42);
        this.vfx.burst(hPos, 0x7dd3fc, 12, 5, 0.8);
        this.audio.playJump();
        return;
      }
      case 'dash': {
        this.dodgeTimer = 0.42;
        this.moveOverrideDir.copy(dirVec);
        this.moveOverrideSpeed = 22;
        this.moveOverrideLocksTarget = false;
        this.moveOverrideTimer = 0.3;
        this.physics.setHeroHorizontalVelocity(dirVec.x * 22, dirVec.z * 22);
        this.phantomVolleyTimer = 4.0;
        this.hero.triggerAction('thrust', 0.32);
        this.vfx.shockwave(hPos, 0x5eead4, 3.6, 0.3);
        this.vfx.burst(hPos, 0x5eead4, 16, 7, 0.8);
        this.audio.playSwordSlash(false);
        return;
      }
      case 'backstep': {
        const bVec = this.getDirectionVector('back');
        this.dodgeTimer = 0.42;
        this.physics.setHeroVelocity(bVec.x * 16, 6.2, bVec.z * 16);
        this.hero.triggerAction('backflip', 0.44);
        this.audio.playJump();
        return;
      }
      case 'left': {
        this.moveOverrideTimer = 0;
        this.moveOverrideLocksTarget = false;
        this.dodgeTimer = 0;
        this.manualFacing = true;
        if (this.stance === 'circle') {
          this.circleDir = -1;
        } else {
          // Idle/crouch turns strictly IN PLACE; walk/run/sprint steers smoothly left while moving!
          this.targetHeroYaw += Math.PI / 2;
          if (this.stance === 'idle' || this.stance === 'crouch') {
            this.physics.setHeroHorizontalVelocity(0, 0);
          }
        }
        this.hero.triggerTurnBank('left');
        this.audio.playKeyClick(true, 1);
        return;
      }
      case 'right': {
        this.moveOverrideTimer = 0;
        this.moveOverrideLocksTarget = false;
        this.dodgeTimer = 0;
        this.manualFacing = true;
        if (this.stance === 'circle') {
          this.circleDir = 1;
        } else {
          // Idle/crouch turns strictly IN PLACE; walk/run/sprint steers smoothly right while moving!
          this.targetHeroYaw -= Math.PI / 2;
          if (this.stance === 'idle' || this.stance === 'crouch') {
            this.physics.setHeroHorizontalVelocity(0, 0);
          }
        }
        this.hero.triggerTurnBank('right');
        this.audio.playKeyClick(true, 1);
        return;
      }
      case 'backward': {
        this.moveOverrideTimer = 0;
        this.moveOverrideLocksTarget = false;
        this.dodgeTimer = 0;
        this.manualFacing = true;
        // Idle/crouch turns 180° strictly IN PLACE; walk/run/sprint reverses heading smoothly!
        this.targetHeroYaw += Math.PI;
        if (this.stance === 'idle' || this.stance === 'crouch') {
          this.physics.setHeroHorizontalVelocity(0, 0);
        }
        this.hero.triggerTurnBank('around');
        this.audio.playKeyClick(true, 1);
        return;
      }
      case 'center': {
        // Re-center camera behind hero, clear manual facing lock, and face target or arena center!
        this.userYawOffset = 0;
        this.manualFacing = false;
        this.moveOverrideTimer = 0;
        this.moveOverrideLocksTarget = false;
        const ac = ARENA_CENTERS[this.currentBiome];
        const toCenterX = ac.x - hPos.x;
        const toCenterZ = ac.z - hPos.z;
        const distFromCenter = Math.hypot(toCenterX, toCenterZ);
        if (target && target.pos.distanceTo(hPos) < 24 && distFromCenter <= 18) {
          this.targetHeroYaw = Math.atan2(target.pos.x - hPos.x, target.pos.z - hPos.z);
        } else if (distFromCenter > 2.5) {
          this.targetHeroYaw = Math.atan2(toCenterX, toCenterZ);
        } else {
          this.targetHeroYaw = Math.PI;
        }
        this.audio.playKeyClick(true, 1);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 'CENTERED', '#7dd3fc', 'sm');
        return;
      }
      case 'forward': {
        // Step smoothly forward in the direction the hero is currently facing!
        this.manualFacing = true;
        const fwdDir = new THREE.Vector3(Math.sin(this.targetHeroYaw), 0, Math.cos(this.targetHeroYaw));
        this.moveOverrideDir.copy(fwdDir);
        this.moveOverrideSpeed =
          this.stance === 'sprint' ? 13.0 : this.stance === 'run' ? 8.2 : 5.4;
        this.moveOverrideTimer = 0.9;
        this.moveOverrideLocksTarget = false;
        return;
      }
      case 'sheathe':
        this.weapon = 'unarmed';
        this.focus = Math.min(this.stats.maxFocus, this.focus + 22);
        this.audio.playSwordDraw();
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.2, 0)), '+22 FOCUS', '#7dd3fc', 'sm');
        return;
    }

    // ==================== SWORDPLAY ====================
    if (['draw', 'slash', 'cleave', 'thrust', 'parry', 'whirlwind', 'slam', 'cross'].includes(id)) {
      this.weapon = 'sword';
      this.faceTargetOrDirection();
      const dmgMult = this.stats.swordPower * power;
      const isIgnited = this.ignitedTimer > 0;

      if (id === 'draw') {
        this.audio.playSwordDraw();
        this.hero.triggerAction('draw', 0.4);
        this.vfx.slashArc(hPos, this.heroYaw, 0xfcd34d, 3.0, 0, 0.32, true);
        this.damageInRadius(hPos, 3.6, 16 * dmgMult, 'sword', 'physical', 9);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'DRAWN!', '#fcd34d', 'md');
        return;
      }

      if (id === 'parry') {
        this.parryWindow = 1.15;
        this.hero.triggerAction('parry', 0.55);
        this.vfx.shockwave(hPos, 0xfcd34d, 2.6, 0.25);
        this.audio.playSwordDraw();
        // Check immediate parry if any enemy is telegraphing nearby!
        const attacker = this.enemies.find(
          (e) => e.aiState === 'windup' && e.pos.distanceTo(hPos) < e.attackRange + 3.2
        );
        if (attacker) {
          this.triggerPerfectParry(attacker);
        }
        return;
      }

      if (id === 'slash' || id === 'cleave') {
        const heavy = id === 'cleave';
        const usedAction = heavy ? (this.hero.triggerAction('cleave', 0.54), 'cleave') : this.hero.triggerNextSlash(0.42);
        const swingStyle: 'left' | 'right' | 'overhead' = heavy ? 'overhead' : usedAction === 'slash_alt' ? 'right' : 'left';

        // Planted back-foot dust + subtle camera pullback anticipation!
        this.vfx.smokeBurst(hPos, 0x9b8b76, heavy ? 3 : 2, heavy ? 1.45 : 1.0);
        if (heavy) this.coordinateCameraImpact(2.0, -0.5, 0.08, 0, 0);

        const releaseMs = heavy ? 112 : 70;
        const releaseYaw = this.heroYaw;
        const releaseFwd = fwd.clone();
        this.scheduleSwingRelease(releaseMs, () => {
          const curPos = this.physics.getHeroPosition();
          this.audio.playSwordSlash(heavy);

          // Real physical body-weight step-in lunge timed precisely with blade release!
          if (target && this.enemies.includes(target) && target.pos.distanceTo(curPos) < 10.5) {
            this.physics.setHeroHorizontalVelocity(releaseFwd.x * (heavy ? 15 : 13), releaseFwd.z * (heavy ? 15 : 13));
          } else {
            this.physics.setHeroHorizontalVelocity(releaseFwd.x * (heavy ? 9.5 : 7.5), releaseFwd.z * (heavy ? 9.5 : 7.5));
          }

          const baseDmg = heavy ? 54 : 34;
          const arcColor = isIgnited ? 0xff6b2b : tier === 'legendary' ? 0xfcd34d : 0x7dd3fc;
          const arcTilt = heavy ? 0.36 : usedAction === 'slash_alt' ? -0.26 : 0.24;
          this.vfx.slashArc(curPos, releaseYaw, arcColor, heavy ? 4.6 : 3.65, arcTilt, heavy ? 0.36 : 0.3);

          const prevStyle = this.lastHitStyle;
          this.lastHitStyle = swingStyle;
          const hitCount = this.damageCone(
            curPos,
            releaseFwd,
            heavy ? 5.3 : 4.6,
            122,
            baseDmg * dmgMult * (isIgnited ? 1.8 : 1),
            'sword',
            isIgnited ? 'fire' : 'physical',
            heavy ? 14 : 7,
            (e) => {
              if (isIgnited || e.burn > 0) {
                e.burn = Math.max(e.burn, 5.5);
                this.triggerCombo('blazing_cleave', 'BLAZING CLEAVE!', '#fb923c', e.pos);
              }
            }
          );
          this.lastHitStyle = prevStyle;

          if (hitCount === 0 && target && this.enemies.includes(target)) {
            this.spawnFloating(curPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm', 'Type run or forward');
          }
          if (isAir && this.jumpComboReady) {
            this.jumpComboReady = false;
            this.physics.setHeroVelocity(releaseFwd.x * 6, -20, releaseFwd.z * 6);
            this.vfx.shockwave(curPos, 0xfcd34d, 6.5, 0.4);
            this.triggerCombo('meteor_drop', 'METEOR DROP!', '#fcd34d', curPos);
          }
          if (hitCount > 0) {
            if (heavy) {
              this.vfx.smokeBurst(curPos.clone().addScaledVector(releaseFwd, 2.6), 0x8f7e68, 4, 1.9);
              this.coordinateCameraImpact(-4.8, 0.78, 0.56, usedAction === 'slash_alt' ? -0.028 : 0.028, 0.068);
            } else {
              this.coordinateCameraImpact(-2.4, 0.34, 0.28, usedAction === 'slash_alt' ? -0.022 : 0.022, 0.042);
            }
          }
        });
        return;
      }

      if (id === 'thrust') {
        this.audio.playSwordSlash(true);
        this.hero.triggerAction('thrust', 0.38);
        this.physics.setHeroHorizontalVelocity(fwd.x * 16, fwd.z * 16);
        const end = hPos.clone().addScaledVector(fwd, 5.8);
        this.vfx.beam(hPos.clone().add(new THREE.Vector3(0, 1.2, 0)), end.clone().add(new THREE.Vector3(0, 1.2, 0)), isIgnited ? 0xff7722 : 0xfcd34d, 0.22, 0.24);
        const tHits = this.damageCone(hPos, fwd, 6.0, 58, 44 * dmgMult * (isIgnited ? 1.45 : 1), 'sword', isIgnited ? 'fire' : 'physical', 9, (e) => {
          if (e.shield > 0) {
            e.shield = Math.max(0, e.shield - 45 * dmgMult);
          }
        });
        if (tHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        return;
      }

      if (id === 'whirlwind') {
        this.audio.playSwordSlash(true);
        this.hero.triggerAction('whirlwind', 0.6);
        this.vfx.slashArc(hPos, this.heroYaw, isIgnited ? 0xff6b2b : 0xfcd34d, 4.4, 0, 0.5, true);
        this.vfx.shockwave(hPos, isIgnited ? 0xff6b2b : 0xfcd34d, 5.2, 0.42);
        const wHits = this.damageInRadius(hPos, 5.0, 50 * dmgMult * (isIgnited ? 1.5 : 1), 'sword', isIgnited ? 'fire' : 'physical', 10);
        if (wHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.36);
        return;
      }

      if (id === 'slam') {
        this.hero.triggerAction('slam', 0.56);
        const airBonus = isAir ? 1.85 : 1.0;
        if (isAir) {
          this.physics.setHeroVelocity(fwd.x * 4, -28, fwd.z * 4);
        }
        this.coordinateCameraImpact(2.6, -0.58, 0.08, 0, 0);
        const releaseFwd = fwd.clone();
        this.scheduleSwingRelease(isAir ? 85 : 125, () => {
          const curPos = this.physics.getHeroPosition();
          this.audio.playImpact(true);
          this.vfx.shockwave(curPos, isIgnited ? 0xff5511 : 0xfcd34d, isAir ? 8.5 : 6.4, 0.5);
          this.vfx.burst(curPos, 0xfcd34d, 26, 12, 1.15);
          this.vfx.smokeBurst(curPos, 0x8a7964, 6, 2.5);
          this.physics.applyRadialImpulse(curPos, 9, 28);
          const prevStyle = this.lastHitStyle;
          this.lastHitStyle = 'overhead';
          this.damageInRadius(curPos, isAir ? 8.2 : 6.5, 58 * dmgMult * airBonus, 'sword', isIgnited ? 'fire' : 'physical', 14, true);
          this.lastHitStyle = prevStyle;
          if (isAir && this.jumpComboReady) {
            this.jumpComboReady = false;
            this.physics.setHeroVelocity(releaseFwd.x * 4, -22, releaseFwd.z * 4);
            this.triggerCombo('meteor_drop', 'METEOR DROP!', '#fcd34d', curPos);
          }
          this.coordinateCameraImpact(-5.6, 0.88, 0.72, 0.015, 0.075);
        });
        return;
      }

      if (id === 'cross') {
        this.audio.playSwordSlash(true);
        this.hero.triggerAction('cleave', 0.44);
        this.vfx.slashArc(hPos, this.heroYaw, 0xc084fc, 4.2, 0.5, 0.35);
        this.vfx.slashArc(hPos, this.heroYaw, 0x5eead4, 4.2, -0.5, 0.35);
        this.spawnProjectile({
          origin: hPos.clone().add(new THREE.Vector3(0, 1.3, 0)),
          dir: fwd,
          speed: 24,
          damage: 60 * dmgMult,
          element: 'arcane',
          discipline: 'sword',
          color: 0xfcd34d,
          radius: 0.75,
          splash: 3.0,
          fromHero: true,
        });
        return;
      }
    }

    // ==================== MARTIAL ARTS ====================
    if (['jab', 'kick', 'roundhouse', 'sweep', 'uppercut', 'palm', 'elbow', 'block', 'flurry', 'dropkick'].includes(id)) {
      this.weapon = 'unarmed';
      this.faceTargetOrDirection();
      const dmgMult = this.stats.martialPower * power;

      if (id === 'block') {
        this.blockWindow = 1.6;
        this.hero.triggerAction('block', 0.7);
        this.vfx.shockwave(hPos, 0xfb923c, 2.2, 0.25);
        const attacker = this.enemies.find(
          (e) => e.aiState === 'windup' && e.pos.distanceTo(hPos) < e.attackRange + 3.0
        );
        if (attacker) {
          this.triggerPerfectParry(attacker);
        }
        return;
      }

      if (id === 'dropkick') {
        this.audio.playImpact(true);
        this.hero.triggerAction('kick', 0.55);
        if (target) {
          this.physics.setHeroVelocity(fwd.x * 20, 7.5, fwd.z * 20);
        }
        this.vfx.burst(hPos, 0xfb923c, 18, 9, 1.0);
        const dkHits = this.damageCone(hPos, fwd, 6.5, 90, 56 * dmgMult, 'martial', 'physical', 18, (e) => {
          this.checkShatterCombo(e, dmgMult);
          e.stun = Math.max(e.stun, 1.1);
        });
        if (dkHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
        return;
      }

      if (id === 'jab' || id === 'elbow') {
        this.audio.playImpact(false);
        this.hero.triggerAction('jab', 0.28);
        if (target && target.pos.distanceTo(hPos) < 5.5) {
          this.physics.setHeroHorizontalVelocity(fwd.x * 8, fwd.z * 8);
        }
        const jHits = this.damageCone(hPos, fwd, 3.8, 100, (id === 'elbow' ? 38 : 26) * dmgMult, 'martial', 'physical', 7, (e) => {
          if (id === 'elbow' && e.aiState === 'windup') {
            e.aiState = 'recover';
            e.stun = Math.max(e.stun, 1.2);
            this.spawnFloating(e.pos, 'INTERRUPT!', '#fb923c', 'md');
          }
        });
        if (jHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm', 'Type run or forward');
        }
        return;
      }

      if (id === 'kick' || id === 'roundhouse') {
        const heavy = id === 'roundhouse';
        this.audio.playImpact(heavy);
        this.hero.triggerAction(heavy ? 'roundhouse' : 'kick', heavy ? 0.48 : 0.36);
        if (target && target.pos.distanceTo(hPos) < 5.8) {
          this.physics.setHeroHorizontalVelocity(fwd.x * 9, fwd.z * 9);
        }
        this.vfx.slashArc(hPos, this.heroYaw, 0xfb923c, heavy ? 3.5 : 2.7, 0.15, 0.3, heavy);
        this.physics.applyRadialImpulse(hPos, 5.5, 24);
        const kHits = this.damageCone(
          hPos,
          fwd,
          heavy ? 4.8 : 4.2,
          heavy ? 360 : 120,
          (heavy ? 50 : 38) * dmgMult,
          'martial',
          'physical',
          heavy ? 18 : 15,
          (e) => {
            this.checkShatterCombo(e, dmgMult);
            if (e.shield > 0) e.shield = Math.max(0, e.shield - 48 * dmgMult);
          }
        );
        if (kHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm', 'Type run or forward');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, heavy ? 0.38 : 0.25);
        return;
      }

      if (id === 'sweep') {
        this.audio.playImpact(false);
        this.hero.triggerAction('sweep', 0.46);
        this.vfx.shockwave(hPos, 0xfb923c, 4.4, 0.32);
        const sHits = this.damageInRadius(hPos, 4.3, 32 * dmgMult, 'martial', 'physical', 9, false, (e) => {
          if (!e.isFlying) {
            e.stun = Math.max(e.stun, 1.9);
            e.aiState = 'recover';
            this.spawnFloating(e.pos, 'TRIPPED!', '#fb923c', 'sm');
          }
        });
        if (sHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        return;
      }

      if (id === 'uppercut') {
        this.audio.playImpact(true);
        this.hero.triggerAction('uppercut', 0.44);
        this.vfx.burst(hPos.clone().addScaledVector(fwd, 1.8), 0xfb923c, 18, 9, 1.0);
        const uHits = this.damageCone(hPos, fwd, 4.1, 100, 46 * dmgMult, 'martial', 'physical', 10, (e) => {
          e.vel.y = 14;
          e.stun = Math.max(e.stun, 1.2);
          this.checkShatterCombo(e, dmgMult);
        });
        if (uHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.32);
        return;
      }

      if (id === 'palm') {
        this.audio.playImpact(true);
        this.hero.triggerAction('palm', 0.42);
        this.vfx.shockwave(hPos.clone().addScaledVector(fwd, 1.8), 0xfcd34d, 4.2, 0.36);
        this.physics.applyRadialImpulse(hPos.clone().addScaledVector(fwd, 2), 6.2, 32);
        const pHits = this.damageCone(hPos, fwd, 5.4, 110, 48 * dmgMult, 'martial', 'physical', 20, (e) => {
          if (e.shield > 0) {
            e.shield = 0;
            e.visual.playStaggerBreak();
            this.spawnFloating(e.pos, 'SHIELD SHATTER!', '#e879f9', 'lg');
            this.vfx.burst(e.pos, 0xe879f9, 26, 12, 1.15);
            this.hitstopTimer = 0.06;
          }
          this.checkShatterCombo(e, dmgMult);
        });
        if (pHits === 0 && target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#94a3b8', 'sm');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
        return;
      }

      if (id === 'flurry') {
        this.audio.playImpact(true);
        this.hero.triggerAction('flurry', 0.65);
        for (let k = 0; k < 5; k++) {
          window.setTimeout(() => {
            if (this.destroyed || this.phase !== 'playing') return;
            this.audio.playImpact(k === 4);
            const hp = this.physics.getHeroPosition();
            this.vfx.burst(hp.clone().addScaledVector(fwd, 2.2).add(new THREE.Vector3((Math.random() - 0.5) * 1.2, 1.2 + Math.random() * 0.7, (Math.random() - 0.5) * 1.2)), 0xfb923c, 7, 6, 0.75);
            this.damageCone(hp, fwd, 4.5, 125, 16 * dmgMult, 'martial', 'physical', k === 4 ? 14 : 3);
          }, k * 75);
        }
        return;
      }
    }

    // ==================== MAGIC ====================
    if (
      [
        'fireball',
        'ignite',
        'freeze',
        'icewall',
        'lightning',
        'blink',
        'heal',
        'shield',
        'nova',
        'meteor',
        'slow',
        'levitate',
        'quake',
        'drain',
      ].includes(id)
    ) {
      this.weapon = 'magic';
      this.faceTargetOrDirection();
      const dmgMult = this.stats.magicPower * power;

      if (id === 'fireball') {
        this.audio.playSpell('fire');
        this.hero.triggerAction('cast', 0.42);
        const aimDir = this.getAimVector(fwd);
        this.spawnProjectile({
          origin: hPos.clone().add(new THREE.Vector3(0, 1.5, 0)),
          dir: aimDir,
          speed: 22,
          damage: 54 * dmgMult,
          element: 'fire',
          discipline: 'magic',
          color: 0xff6b2b,
          radius: 0.62,
          splash: 4.5,
          fromHero: true,
        });
        return;
      }

      if (id === 'ignite') {
        this.audio.playSpell('fire');
        this.hero.triggerAction('cast', 0.45);
        this.ignitedTimer = 12;
        this.vfx.burst(hPos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6b2b, 26, 8, 1.0, 2);
        this.vfx.shockwave(hPos, 0xff6b2b, 4.8, 0.4);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'IGNITED!', '#fb923c', 'md', 'Type slash for Blazing Cleave');
        return;
      }

      if (id === 'freeze') {
        this.audio.playSpell('ice');
        this.hero.triggerAction('cast', 0.4);
        const aimDir = this.getAimVector(fwd);
        this.spawnProjectile({
          origin: hPos.clone().add(new THREE.Vector3(0, 1.4, 0)),
          dir: aimDir,
          speed: 27,
          damage: 42 * dmgMult,
          element: 'ice',
          discipline: 'magic',
          color: 0x67e8f9,
          radius: 0.55,
          splash: 3.4,
          fromHero: true,
        });
        return;
      }

      if (id === 'icewall') {
        this.audio.playSpell('ice');
        this.hero.triggerAction('cast', 0.45);
        const wp = hPos.clone().addScaledVector(fwd, 4.2);
        const wallMesh = new THREE.Mesh(
          new THREE.BoxGeometry(6.8, 3.6, 1.15),
          new THREE.MeshStandardMaterial({
            color: 0x7dd3fc,
            emissive: 0x0ea5e9,
            emissiveIntensity: 0.65,
            transparent: true,
            opacity: 0.82,
            roughness: 0.1,
            metalness: 0.25,
          })
        );
        wallMesh.castShadow = true;
        wallMesh.receiveShadow = true;
        this.scene.add(wallMesh);
        this.physics.addIceWall(wallMesh, wp.x, wp.z, this.heroYaw, 3.4, 1.8, 0.58, 11);
        this.vfx.burst(wp.clone().add(new THREE.Vector3(0, 1.2, 0)), 0x67e8f9, 24, 9, 1.1);
        this.spawnFloating(wp.clone().add(new THREE.Vector3(0, 3.2, 0)), 'ICE WALL', '#67e8f9', 'md');
        return;
      }

      if (id === 'lightning') {
        this.audio.playSpell('lightning');
        this.hero.triggerAction('cast', 0.45);
        if (!target || target.pos.distanceTo(hPos) > 22) {
          this.vfx.lightning(hPos.clone().add(new THREE.Vector3(fwd.x * 10, 18, fwd.z * 10)), hPos.clone().addScaledVector(fwd, 10));
          if (target) {
            this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#a5b4fc', 'sm', 'Max 22m — move closer');
          }
          return;
        }
        const sky = target.pos.clone().add(new THREE.Vector3(0, 19, 0));
        this.vfx.lightning(sky, target.pos.clone().add(new THREE.Vector3(0, 1, 0)), 0xc4b5fd, 8);
        this.vfx.shockwave(target.pos, 0xa5b4fc, 5.2, 0.4);
        const wasFrozen = target.freeze > 0;
        this.applyDamage(target, 62 * dmgMult * (wasFrozen ? 1.75 : 1), 'magic', 'lightning', 8);
        target.shock = 4.5;
        if (wasFrozen) {
          this.triggerCombo('superconduct', 'SUPERCONDUCT!', '#a5b4fc', target.pos);
        }
        // Chain to nearby enemies
        let prev = target;
        const chained = new Set<number>([target.id]);
        for (let c = 0; c < (wasFrozen ? 4 : 2); c++) {
          const next = this.enemies.find((e) => !chained.has(e.id) && e.pos.distanceTo(prev.pos) < 11);
          if (!next) break;
          chained.add(next.id);
          this.vfx.lightning(prev.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), next.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0x818cf8, 5);
          this.applyDamage(next, (wasFrozen ? 48 : 34) * dmgMult, 'magic', 'lightning', 5);
          next.shock = 3.5;
          prev = next;
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.42);
        return;
      }

      if (id === 'blink') {
        this.audio.playSpell('arcane');
        const dist = dir ? 9 : 8.5;
        const dest = hPos.clone().addScaledVector(dirVec, dist);
        // Clamp cleanly inside FULL 7-region open-world bounds (z: +102 to -176) and out of solid props/NPCs!
        this.physics.clampToPlayableBounds(dest, 0.9);
        this.physics.resolveCircleObstacles(dest, 0.55);
        this.vfx.motionGhost(new THREE.Vector3(hPos.x, Math.max(0, hPos.y - 1.0), hPos.z), this.heroYaw, 0xc084fc, 0.35);
        this.vfx.burst(hPos, 0xc084fc, 20, 8, 0.9, 2);
        this.physics.setHeroPosition(dest.x, Math.max(1.2, hPos.y), dest.z);
        this.vfx.burst(dest, 0xc084fc, 22, 8, 0.9, 2);
        this.vfx.shockwave(dest, 0xc084fc, 3.8, 0.32);
        this.phantomVolleyTimer = 4.5;
        this.dodgeTimer = 0.55;
        this.spawnFloating(dest.clone().add(new THREE.Vector3(0, 2.2, 0)), 'BLINK!', '#c084fc', 'sm', 'Next shot = Phantom Volley');
        return;
      }

      if (id === 'heal') {
        this.audio.playSpell('heal');
        this.hero.triggerAction('cast', 0.45);
        const gain = Math.round(this.stats.maxHp * 0.38 * Math.min(1.5, power));
        this.hp = Math.min(this.stats.maxHp, this.hp + gain);
        this.vfx.burst(hPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x4ade80, 26, 6, 0.95, -4);
        this.vfx.shockwave(hPos, 0x4ade80, 4.2, 0.45);
        this.vfx.runePillar(hPos, 0x4ade80, 6.5, 1.6);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), `+${gain} HP`, '#4ade80', 'lg');
        return;
      }

      if (id === 'shield') {
        this.audio.playSpell('arcane');
        this.hero.triggerAction('cast', 0.42);
        this.shieldAmount = Math.round(65 * Math.min(1.6, power));
        this.vfx.shockwave(hPos, 0x7dd3fc, 3.6, 0.38);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), `WARD +${this.shieldAmount}`, '#7dd3fc', 'md');
        return;
      }

      if (id === 'nova') {
        this.audio.playSpell('arcane');
        this.hero.triggerAction('cast', 0.45);
        this.vfx.shockwave(hPos, 0xc084fc, 8.2, 0.48);
        this.vfx.burst(hPos, 0xc084fc, 28, 12, 1.0);
        this.physics.applyRadialImpulse(hPos, 10, 36);
        this.damageInRadius(hPos, 8.0, 44 * dmgMult, 'magic', 'arcane', 22);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.38);
        return;
      }

      if (id === 'meteor') {
        this.audio.playSpell('fire');
        this.hero.triggerAction('cast', 0.55);
        const dropAt =
          target && target.pos.distanceTo(hPos) <= 22
            ? target.pos.clone()
            : hPos.clone().addScaledVector(fwd, 11);
        const origin = dropAt.clone().add(new THREE.Vector3(-6, 22, -4));
        const mDir = dropAt.clone().sub(origin).normalize();
        this.spawnProjectile({
          origin,
          dir: mDir,
          speed: 28,
          damage: 120 * dmgMult,
          element: 'fire',
          discipline: 'magic',
          color: 0xff4518,
          radius: 1.65,
          splash: 8.5,
          fromHero: true,
          isMeteor: true,
          targetPos: dropAt,
        });
        this.showBanner('METEOR INCOMING!', critColor === '#fcd34d' ? 'LEGENDARY CATACLYSM' : 'Brace for impact', '#ff6b2b');
        return;
      }

      if (id === 'slow') {
        this.audio.playSpell('arcane');
        this.timeSlowTimer = 6.5;
        this.vfx.shockwave(hPos, 0x818cf8, 18, 0.7);
        this.showBanner('TIME DILATED', 'Enemies slowed for 6.5s', '#a5b4fc');
        return;
      }

      if (id === 'levitate') {
        this.audio.playSpell('arcane');
        this.levitateTimer = 7.0;
        this.physics.setHeroVelocity(0, 9, 0);
        this.vfx.shockwave(hPos, 0x7dd3fc, 4.0, 0.4);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'LEVITATE', '#7dd3fc', 'md');
        return;
      }

      if (id === 'quake') {
        this.audio.playImpact(true);
        this.hero.triggerAction('slam', 0.52);
        this.vfx.shockwave(hPos, 0xd97706, 11.2, 0.58);
        this.vfx.burst(hPos, 0x92400e, 34, 14, 1.3);
        this.physics.applyRadialImpulse(hPos, 12, 42);
        this.damageInRadius(hPos, 10.6, 74 * dmgMult, 'magic', 'physical', 14, true);
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.75);
        this.hitstopTimer = 0.06;
        return;
      }

      if (id === 'drain') {
        if (!target) return;
        if (target.pos.distanceTo(hPos) > 16) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#f43f5e', 'sm', 'Max 16m — move closer');
          return;
        }
        this.audio.playSpell('arcane');
        this.hero.triggerAction('cast', 0.4);
        this.vfx.beam(hPos.clone().add(new THREE.Vector3(0, 1.4, 0)), target.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xf43f5e, 0.24, 0.4);
        const dmg = 46 * dmgMult;
        this.applyDamage(target, dmg, 'magic', 'arcane', 4);
        const healAmt = Math.round(dmg * 0.6);
        this.hp = Math.min(this.stats.maxHp, this.hp + healAmt);
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), `+${healAmt} DRAIN`, '#f43f5e', 'md');
        return;
      }
    }

    // ==================== ARCANE GUNS ====================
    if (['aim', 'shoot', 'burst', 'fan', 'snipe', 'reload', 'ricochet', 'flare', 'cannon'].includes(id)) {
      this.weapon = 'gun';
      this.faceTargetOrDirection();
      const isPhantom = this.phantomVolleyTimer > 0;
      const isAimed = this.aimedShotTimer > 0;
      const bonus = (isPhantom ? 1.45 : 1) * (isAimed ? 1.65 : 1);
      const dmgMult = this.stats.gunPower * power * bonus;

      if (id === 'aim') {
        this.aimedShotTimer = 7.0;
        this.hero.triggerAction('snipe', 0.4);
        this.audio.playReload();
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'DEADEYE READY', '#5eead4', 'md', '+65% next shot!');
        return;
      }

      if (id === 'reload') {
        this.ammo = this.stats.maxAmmo;
        this.reloadingTimer = 0;
        this.audio.playReload();
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'RELOADED!', '#5eead4', 'md');
        return;
      }

      const muzzle = hPos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(fwd, 1.0);
      const aimDir = this.getAimVector(fwd);

      if (isPhantom) {
        this.phantomVolleyTimer = 0;
        this.triggerCombo('phantom_volley', 'PHANTOM VOLLEY!', '#5eead4', hPos);
      } else if (isAimed) {
        this.aimedShotTimer = 0;
        if (id === 'snipe' || id === 'shoot') {
          this.triggerCombo('deadeye', 'DEADEYE SHOT!', '#34d399', target?.pos ?? hPos);
        }
      }

      if (id === 'shoot') {
        this.audio.playGunshot(false);
        this.hero.triggerAction('shoot', 0.28);
        this.vfx.muzzleFlash(muzzle, 0x5eead4);
        this.spawnProjectile({
          origin: muzzle,
          dir: aimDir,
          speed: 52,
          damage: 40 * dmgMult,
          element: 'silver',
          discipline: 'gun',
          color: 0x5eead4,
          radius: 0.24,
          splash: 0,
          fromHero: true,
        });
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.14);
        return;
      }

      if (id === 'burst') {
        this.hero.triggerAction('shoot', 0.45);
        for (let b = 0; b < 3; b++) {
          window.setTimeout(() => {
            if (this.destroyed || this.phase !== 'playing') return;
            this.audio.playGunshot(false);
            const cur = this.physics.getHeroPosition().add(new THREE.Vector3(0, 1.45, 0));
            const ad = this.getAimVector(fwd);
            this.vfx.muzzleFlash(cur.clone().addScaledVector(ad, 0.9), 0x5eead4);
            this.spawnProjectile({
              origin: cur,
              dir: ad,
              speed: 54,
              damage: 32 * dmgMult,
              element: 'silver',
              discipline: 'gun',
              color: 0x5eead4,
              radius: 0.24,
              splash: 0,
              fromHero: true,
            });
          }, b * 90);
        }
        return;
      }

      if (id === 'fan') {
        const shots = Math.max(4, this.ammo + 2);
        this.ammo = 0;
        this.hero.triggerAction('shoot', 0.55);
        this.audio.playGunshot(true);
        for (let i = 0; i < shots; i++) {
          const spread = ((i / (shots - 1)) - 0.5) * 0.65;
          const sd = aimDir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread);
          this.vfx.muzzleFlash(muzzle, 0xfcd34d);
          this.spawnProjectile({
            origin: muzzle,
            dir: sd,
            speed: 48,
            damage: 28 * dmgMult,
            element: 'silver',
            discipline: 'gun',
            color: 0xfcd34d,
            radius: 0.22,
            splash: 0,
            fromHero: true,
          });
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.34);
        return;
      }

      if (id === 'snipe') {
        this.audio.playGunshot(true);
        this.hero.triggerAction('snipe', 0.45);
        this.vfx.muzzleFlash(muzzle, 0x34d399);
        const inRange = target && target.pos.distanceTo(hPos) <= 30;
        const end = inRange && target
          ? target.pos.clone().add(new THREE.Vector3(0, target.visual.height * 0.5, 0))
          : muzzle.clone().addScaledVector(fwd, 30);
        this.vfx.beam(muzzle, end, 0x5eead4, 0.16, 0.35);
        this.vfx.beam(muzzle, end, 0xffffff, 0.06, 0.24);
        if (inRange && target) {
          this.applyDamage(target, 92 * dmgMult, 'gun', 'silver', 12);
          if (target.isFlying) {
            target.stun = Math.max(target.stun, 1.4);
          }
          this.hitstopTimer = 0.055;
        } else if (target) {
          this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#5eead4', 'sm', 'Max 30m');
        }
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
        return;
      }

      if (id === 'ricochet') {
        this.audio.playGunshot(false);
        this.hero.triggerAction('shoot', 0.35);
        this.vfx.muzzleFlash(muzzle, 0xfcd34d);
        this.spawnProjectile({
          origin: muzzle,
          dir: aimDir,
          speed: 46,
          damage: 48 * dmgMult,
          element: 'silver',
          discipline: 'gun',
          color: 0xfcd34d,
          radius: 0.28,
          splash: 0,
          fromHero: true,
          bouncesLeft: 3,
        });
        return;
      }

      if (id === 'flare') {
        this.audio.playGunshot(false);
        this.hero.triggerAction('shoot', 0.35);
        this.vfx.muzzleFlash(muzzle, 0xffaa33);
        const blast =
          target && target.pos.distanceTo(hPos) <= 22
            ? target.pos.clone()
            : hPos.clone().addScaledVector(fwd, 12);
        this.vfx.beam(muzzle, blast, 0xffdd55, 0.1, 0.25);
        this.vfx.burst(blast, 0xffdd55, 32, 12, 1.2);
        this.vfx.shockwave(blast, 0xffdd55, 9, 0.5);
        this.damageInRadius(blast, 9.0, 36 * dmgMult, 'gun', 'fire', 5, false, (e) => {
          e.stun = Math.max(e.stun, 2.2);
          e.burn = Math.max(e.burn, 4);
        });
        return;
      }

      if (id === 'cannon') {
        this.audio.playGunshot(true);
        this.hero.triggerAction('shoot', 0.45);
        this.vfx.muzzleFlash(muzzle, 0xff6b2b);
        const cDir = aimDir.clone();
        cDir.y += 0.28;
        cDir.normalize();
        this.spawnProjectile({
          origin: muzzle,
          dir: cDir,
          speed: 25,
          damage: 94 * dmgMult,
          element: 'fire',
          discipline: 'gun',
          color: 0xff6b2b,
          radius: 0.58,
          splash: 6.2,
          fromHero: true,
          gravity: 16,
        });
        this.shakeIntensity = Math.max(this.shakeIntensity, 0.45);
        return;
      }
    }

    // ==================== UTILITY ====================
    if (id === 'potion') {
      if (this.potions <= 0) {
        this.audio.playFizzle();
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.2, 0)), 'NO POTIONS', '#f87171', 'sm');
        return;
      }
      this.potions -= 1;
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.55));
      this.mana = Math.min(this.stats.maxMana, this.mana + Math.round(this.stats.maxMana * 0.45));
      this.audio.playSpell('heal');
      this.vfx.burst(hPos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xf472b6, 26, 7, 1.0, -3);
      this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'ELIXIR RESTORED!', '#4ade80', 'lg');
      return;
    }

    if (id === 'meditate') {
      this.audio.playSpell('heal');
      this.mana = Math.min(this.stats.maxMana, this.mana + 44);
      this.focus = Math.min(this.stats.maxFocus, this.focus + 40);
      this.vfx.shockwave(hPos, 0xc084fc, 4.5, 0.48);
      this.vfx.runePillar(hPos, 0xc084fc, 6.2, 1.7);
      this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.4, 0)), '+44 MANA · +40 FOCUS', '#c084fc', 'md');
      return;
    }

    if (id === 'inspect') {
      if (!target || target.pos.distanceTo(hPos) > 26) {
        if (target) this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#fcd34d', 'sm', 'Max 26m');
        return;
      }
      target.vulnerable = 8.0;
      this.audio.playSpell('arcane');
      this.vfx.shockwave(target.pos, 0xfcd34d, 3.6, 0.35);
      this.spawnFloating(target.pos, `WEAK: ${target.weaknessLabel}`, '#fcd34d', 'lg', '+35% DMG TAKEN');
      return;
    }

    if (id === 'overdrive') {
      if (this.overdrive < 100) {
        this.audio.playFizzle();
        this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.2, 0)), `OVERDRIVE ${Math.round(this.overdrive)}%`, '#f9a8d4', 'sm');
        return;
      }
      this.overdrive = 0;
      this.ammo = this.stats.maxAmmo;
      this.mana = this.stats.maxMana;
      this.focus = this.stats.maxFocus;
      this.audio.playComboFanfare();
      this.audio.playSpell('lightning');
      this.vfx.shockwave(hPos, 0xfcd34d, 16, 0.72);
      this.vfx.runePillar(hPos, 0xfcd34d, 12.0, 3.6, 0.95);
      this.vfx.slashArc(hPos, this.heroYaw, 0xfcd34d, 7.5, 0, 0.7, true);
      this.vfx.burst(hPos, 0xc084fc, 48, 16, 1.35);
      this.physics.applyRadialImpulse(hPos, 16, 48);
      this.damageInRadius(hPos, 15.5, 175 * power, 'utility', 'arcane', 24, true, (e) => {
        e.shield = 0;
        e.stun = Math.max(e.stun, 2.6);
        e.burn = Math.max(e.burn, 5);
        this.vfx.lightning(e.pos.clone().add(new THREE.Vector3(0, 18, 0)), e.pos, 0xfcd34d, 7);
      });
      this.showBanner('LEXICON OVERDRIVE!', 'All four disciplines unleashed!', '#fcd34d');
      this.coordinateCameraImpact(-7.5, 1.35, 0.92, 0.032, 0.095);
      return;
    }

    // ==================== STUDIO EXPANSION: 9 NEW DETAILED ATTACKS ====================
    const choreo = getAttackChoreo(id) ?? {
      color: 0xfcd34d,
      accentColor: 0x7dd3fc,
      arcCount: 1,
      slashRadius: 4.8,
      sparkCount: 18,
      smokeCount: 4,
      cameraShake: 0.35,
      hitstop: 0.04,
      soundFlavor: 'arcane' as const,
      heatHaze: 0.25,
      style: 'slash' as const,
      duration: 0.4,
    };
    if (id === 'tempest') {
      this.weapon = 'sword';
      this.faceTargetOrDirection();
      this.audio.playSwordSlash(true);
      this.audio.playSpell('lightning');
      this.hero.triggerAction('tempest', 0.68);
      this.vfx.slashArc(hPos, this.heroYaw, choreo.color, choreo.slashRadius, 0.1, 0.5, true);
      this.vfx.slashArc(hPos, this.heroYaw + Math.PI * 0.5, choreo.accentColor, choreo.slashRadius * 0.85, -0.25, 0.45, true);
      this.vfx.shockwave(hPos, choreo.accentColor, 6.8, 0.48);
      this.physics.applySwirlImpulse(hPos, 9, 28, 12, 6);
      this.damageInRadius(hPos, 6.4, 72 * this.stats.swordPower * power, 'sword', 'lightning', 10, false, (e) => {
        this.vfx.lightning(e.pos.clone().add(new THREE.Vector3(0, 14, 0)), e.pos, choreo.accentColor, 6);
        if (e.shock > 0) this.triggerCombo('storm_sovereign', 'STORM SOVEREIGN!', '#a5b4fc', e.pos);
        e.shock = 4.5;
      });
      this.coordinateCameraImpact(-4.2, 0.68, choreo.cameraShake, 0.03, choreo.hitstop);
      this.emitQuestEvent('sword_strike', id);
      return;
    }

    if (id === 'execute') {
      this.weapon = 'sword';
      this.faceTargetOrDirection();
      this.hero.triggerAction('execute', 0.58);
      this.vfx.smokeBurst(hPos, 0x6e2a35, 3, 1.5);
      this.coordinateCameraImpact(2.8, -0.68, 0.08, -0.015, 0);
      const releaseYaw = this.heroYaw;
      const releaseFwd = fwd.clone();
      this.scheduleSwingRelease(138, () => {
        const curPos = this.physics.getHeroPosition();
        this.audio.playSwordSlash(true);
        this.physics.setHeroHorizontalVelocity(releaseFwd.x * 16, releaseFwd.z * 16);
        this.vfx.slashArc(curPos, releaseYaw, 0xf43f5e, 5.4, 0.42, 0.42);
        this.vfx.burst(curPos.clone().addScaledVector(releaseFwd, 2.4), 0xf43f5e, choreo.sparkCount, 12, 1.15);
        this.vfx.smokeBurst(curPos.clone().addScaledVector(releaseFwd, 2.6), 0x4b2028, 4, 2.1);
        const prevStyle = this.lastHitStyle;
        this.lastHitStyle = 'overhead';
        const hitCount = this.damageCone(curPos, releaseFwd, 6.4, 110, 76 * this.stats.swordPower * power, 'sword', 'physical', 16, (e) => {
          const lowHp = e.hp / e.maxHp < 0.42 || e.stun > 0;
          if (lowHp) {
            this.applyDamage(e, 75 * power, 'sword', 'arcane', 18);
            this.spawnFloating(e.pos, 'EXECUTED!', '#f43f5e', 'lg');
            this.triggerCombo('crimson_eclipse', 'CRIMSON ECLIPSE!', '#f43f5e', e.pos);
          }
        });
        this.lastHitStyle = prevStyle;
        this.coordinateCameraImpact(
          hitCount > 0 ? -6.4 : -2.6,
          hitCount > 0 ? 1.12 : 0.42,
          hitCount > 0 ? Math.max(0.7, choreo.cameraShake) : 0.25,
          0.036,
          hitCount > 0 ? Math.max(0.088, choreo.hitstop) : 0
        );
      });
      this.emitQuestEvent('sword_strike', id);
      return;
    }

    if (id === 'dragon_kick') {
      this.weapon = 'unarmed';
      this.faceTargetOrDirection();
      this.audio.playImpact(true);
      this.audio.playSpell('fire');
      this.hero.triggerAction('dragon_kick', 0.56);
      this.physics.setHeroVelocity(fwd.x * 18, 7.5, fwd.z * 18);
      this.vfx.motionGhost(hPos, this.heroYaw, 0xff6b2b, 0.32);
      this.vfx.slashArc(hPos, this.heroYaw, 0xff6b2b, 5.0, 0.2, 0.45, true);
      this.vfx.smokeBurst(hPos, 0x5c3020, 5, 2.2);
      this.damageCone(hPos, fwd, 7.0, 140, 72 * this.stats.martialPower * power, 'martial', 'fire', 22, (e) => {
        e.vel.y = 13;
        if (e.freeze > 0) this.triggerCombo('shattered_sky', 'SHATTERED SKY!', '#67e8f9', e.pos);
        this.checkShatterCombo(e, power);
      });
      this.heatBurst = Math.max(this.heatBurst, choreo.heatHaze);
      this.shakeIntensity = Math.max(this.shakeIntensity, choreo.cameraShake);
      return;
    }

    if (id === 'grapple') {
      if (!target || target.pos.distanceTo(hPos) > 18) {
        if (target) this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#fb923c', 'sm', 'Max 18m');
        return;
      }
      this.weapon = 'unarmed';
      this.faceTargetOrDirection();
      this.hero.triggerAction('grapple', 0.48);
      this.audio.playSwordDraw();
      this.vfx.beam(hPos.clone().add(new THREE.Vector3(0, 1.3, 0)), target.pos.clone().add(new THREE.Vector3(0, 1.3, 0)), 0xfb923c, 0.14, 0.32);
      const pullTo = hPos.clone().addScaledVector(fwd, 3.0);
      this.physics.clampToPlayableBounds(pullTo, target.radius + 0.5);
      this.physics.resolveCircleObstacles(pullTo, target.radius);
      target.pos.set(pullTo.x, target.pos.y, pullTo.z);
      target.stun = Math.max(target.stun, 1.8);
      this.applyDamage(target, 30 * this.stats.martialPower * power, 'martial', 'physical', 0);
      this.spawnFloating(target.pos, 'GRAPPLED!', '#fb923c', 'md');
      return;
    }

    if (id === 'frost_nova') {
      this.weapon = 'magic';
      this.audio.playSpell('ice');
      this.hero.triggerAction('cast', 0.46);
      this.vfx.shockwave(hPos, 0x67e8f9, 8.8, 0.56);
      this.vfx.burst(hPos, 0x7dd3fc, 34, 12, 1.15);
      this.damageInRadius(hPos, 8.6, 56 * this.stats.magicPower * power, 'magic', 'ice', 10, false, (e) => {
        e.freeze = 5.0;
      });
      this.shakeIntensity = Math.max(this.shakeIntensity, choreo.cameraShake);
      return;
    }

    if (id === 'meteor_rain') {
      this.weapon = 'magic';
      this.audio.playSpell('fire');
      this.hero.triggerAction('cast', 0.58);
      const center = target && target.pos.distanceTo(hPos) <= 26 ? target.pos.clone() : hPos.clone().addScaledVector(fwd, 12);
      for (let m = 0; m < 3; m++) {
        window.setTimeout(() => {
          if (this.destroyed || this.phase !== 'playing') return;
          const dropAt = center.clone().add(new THREE.Vector3((m - 1) * 4.2, 0, (Math.random() - 0.5) * 4));
          const origin = dropAt.clone().add(new THREE.Vector3(-5, 22, -4));
          this.spawnProjectile({
            origin,
            dir: dropAt.clone().sub(origin).normalize(),
            speed: 28,
            damage: 64 * this.stats.magicPower * power,
            element: 'fire',
            discipline: 'magic',
            color: 0xff4518,
            radius: 1.35,
            splash: 7.2,
            fromHero: true,
            isMeteor: true,
            targetPos: dropAt,
          });
        }, m * 240);
      }
      this.showBanner('METEOR RAIN!', 'Three starfalls descending', '#ff6b2b');
      return;
    }

    if (id === 'sanctuary') {
      this.weapon = 'magic';
      this.audio.playSpell('heal');
      const healAmt = Math.round(this.stats.maxHp * 0.45);
      this.hp = Math.min(this.stats.maxHp, this.hp + healAmt);
      this.shieldAmount = Math.max(this.shieldAmount, 85);
      this.vfx.shockwave(hPos, 0xfcd34d, 8.5, 0.72);
      this.vfx.runePillar(hPos, 0xfcd34d, 8.5, 2.8);
      this.vfx.burst(hPos.clone().add(new THREE.Vector3(0, 1.0, 0)), 0x4ade80, 32, 7, 1.1, -4);
      this.emitQuestEvent('use_heal', id);
      this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.5, 0)), `SANCTUARY +${healAmt}`, '#fcd34d', 'lg', 'Ward +85');
      return;
    }

    if (id === 'railgun') {
      this.weapon = 'gun';
      this.faceTargetOrDirection();
      this.audio.playGunshot(true);
      this.hero.triggerAction('railgun', 0.56);
      const muzzle = hPos.clone().add(new THREE.Vector3(0, 1.45, 0)).addScaledVector(fwd, 1.0);
      const end = muzzle.clone().addScaledVector(fwd, 48);
      this.vfx.muzzleFlash(muzzle, 0x5eead4);
      this.vfx.beam(muzzle, end, 0x5eead4, 0.34, 0.42);
      this.vfx.beam(muzzle, end, 0xffffff, 0.14, 0.3);
      for (const e of [...this.enemies]) {
        const toE = e.pos.clone().sub(hPos);
        const proj = toE.dot(fwd);
        if (proj > 0 && proj < 48) {
          const perp = toE.clone().addScaledVector(fwd, -proj).length();
          if (perp < e.radius + 1.8) {
            this.applyDamage(e, 118 * this.stats.gunPower * power, 'gun', 'silver', 18);
          }
        }
      }
      this.shakeIntensity = Math.max(this.shakeIntensity, choreo.cameraShake);
      this.hitstopTimer = choreo.hitstop;
      return;
    }

    if (id === 'shadow_step') {
      if (!target || target.pos.distanceTo(hPos) > 22) {
        if (target) this.spawnFloating(hPos.clone().add(new THREE.Vector3(0, 2.3, 0)), 'OUT OF RANGE', '#c084fc', 'sm');
        return;
      }
      this.faceTargetOrDirection();
      this.vfx.motionGhost(new THREE.Vector3(hPos.x, Math.max(0, hPos.y - 1.0), hPos.z), this.heroYaw, 0xc084fc, 0.4);
      const behind = target.pos.clone().addScaledVector(
        new THREE.Vector3(hPos.x - target.pos.x, 0, hPos.z - target.pos.z).normalize(),
        -3.2
      );
      this.physics.clampToPlayableBounds(behind, 0.9);
      this.physics.resolveCircleObstacles(behind, 0.55);
      this.physics.setHeroPosition(behind.x, Math.max(1.2, hPos.y), behind.z);
      this.aimedShotTimer = 6.0;
      this.dodgeTimer = 0.55;
      this.hero.triggerAction('shadow_step', 0.44);
      this.vfx.shockwave(behind, 0xc084fc, 4.2, 0.35);
      this.audio.playSpell('arcane');
      this.spawnFloating(behind.clone().add(new THREE.Vector3(0, 2.3, 0)), 'SHADOW STEP!', '#c084fc', 'md', 'Crit Ready');
      return;
    }

    if (id === 'talk') { this.talkToNearestNpc(); return; }
    if (id === 'buy') { this.openShop(); return; }
    if (id === 'quests') { this.openJournal(); return; }
    if (id === 'fight') { this.enterActiveBattle(); return; }
  }

  private getAimVector(fallbackFwd: THREE.Vector3): THREE.Vector3 {
    const hPos = this.physics.getHeroPosition().add(new THREE.Vector3(0, 1.4, 0));
    const target = this.ensureTarget();
    if (!target) return fallbackFwd.clone();
    const tp = target.pos.clone().add(new THREE.Vector3(0, target.visual.height * 0.45, 0));
    return tp.sub(hPos).normalize();
  }

  private triggerPerfectParry(attacker: EnemyEntity): void {
    attacker.aiState = 'recover';
    attacker.stateTimer = 2.6;
    attacker.stun = 2.6;
    attacker.vulnerable = 4.5;
    this.parryWindow = 0;
    this.parries += 1;
    this.parryFlash = 1;
    this.hitstopTimer = 0.09;
    this.shakeIntensity = 0.55;
    this.mana = Math.min(this.stats.maxMana, this.mana + 25);
    this.focus = Math.min(this.stats.maxFocus, this.focus + 35);
    this.audio.playParry();
    attacker.visual.playStaggerBreak();
    this.vfx.shockwave(this.physics.getHeroPosition(), 0xfcd34d, 6.2, 0.42);
    this.vfx.burst(attacker.pos.clone().add(new THREE.Vector3(0, 1.6, 0)), 0xfcd34d, 28, 12, 1.1);
    this.triggerCombo('riposte', 'PERFECT PARRY!', '#f472b6', attacker.pos);
    this.emitQuestEvent('parry');
  }

  private checkShatterCombo(e: EnemyEntity, dmgMult: number): void {
    if (e.freeze <= 0) return;
    e.freeze = 0;
    this.audio.playSpell('ice');
    this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0x67e8f9, 34, 13, 1.2);
    this.vfx.shockwave(e.pos, 0x67e8f9, 7.2, 0.45);
    this.applyDamage(e, 95 * dmgMult, 'martial', 'ice', 18);
    this.triggerCombo('shatter', 'SHATTER!', '#67e8f9', e.pos);
    this.hitstopTimer = 0.07;
  }

  private triggerCombo(id: string, title: string, color: string, pos: THREE.Vector3): void {
    this.combosCount += 1;
    this.save.lifetimeCombos += 1;
    this.cleanStreak += 1;
    this.emitQuestEvent('combo');
    if (!this.save.discoveredCombos.includes(id)) {
      this.save.discoveredCombos.push(id);
      persistSave(this.save);
    }
    this.score += Math.round(140 * this.flow);
    this.overdrive = Math.min(100, this.overdrive + 15);
    this.audio.playComboFanfare();
    this.showBanner(title, `Combo ×${Math.floor(this.flow)}`, color);
    this.spawnFloating(pos.clone().add(new THREE.Vector3(0, 2.6, 0)), title, color, 'lg');
  }

  private damageCone(
    origin: THREE.Vector3,
    fwd: THREE.Vector3,
    range: number,
    angleDeg: number,
    damage: number,
    discipline: Discipline,
    element: ElementType,
    knockback: number,
    onHit?: (e: EnemyEntity) => void
  ): number {
    const cosLimit = Math.cos((angleDeg * Math.PI) / 360);
    let hits = 0;
    for (const e of [...this.enemies]) {
      const to = new THREE.Vector3(e.pos.x - origin.x, 0, e.pos.z - origin.z);
      const dist = to.length();
      if (dist > range + e.radius) continue;
      if (angleDeg < 350 && dist > 0.2) {
        to.normalize();
        if (to.dot(fwd) < cosLimit) continue;
      }
      this.applyDamage(e, damage, discipline, element, knockback);
      onHit?.(e);
      hits += 1;
    }
    this.damagePropsInRadius(origin, range, damage * 0.9);
    return hits;
  }

  private damageInRadius(
    origin: THREE.Vector3,
    radius: number,
    damage: number,
    discipline: Discipline,
    element: ElementType,
    knockback: number,
    launch = false,
    onHit?: (e: EnemyEntity) => void
  ): number {
    let hits = 0;
    for (const e of [...this.enemies]) {
      const dist = Math.hypot(e.pos.x - origin.x, e.pos.z - origin.z);
      if (dist > radius + e.radius) continue;
      this.applyDamage(e, damage, discipline, element, knockback, launch);
      onHit?.(e);
      hits += 1;
    }
    this.damagePropsInRadius(origin, radius, damage);
    return hits;
  }

  private damagePropsInRadius(origin: THREE.Vector3, radius: number, damage: number): void {
    for (const p of [...this.physics.props]) {
      if (p.kind !== 'crate' && p.kind !== 'barrel') continue;
      const t = p.body.translation();
      const d = Math.hypot(t.x - origin.x, t.z - origin.z);
      if (d < radius + p.radius) {
        p.hp -= damage;
        if (p.hp <= 0) {
          this.shatterProp(p, origin);
        }
      }
    }
  }

  private shatterProp(prop: typeof this.physics.props[number], impactOrigin: THREE.Vector3): void {
    const t = prop.body.translation();
    const center = new THREE.Vector3(t.x, t.y, t.z);
    this.physics.removeProp(prop, this.scene);
        this.audio.playWoodBreak();
    this.vfx.burst(center, 0x9c6b3f, 10, 7, 0.9);
    this.vfx.smokeBurst(center, 0x8a7560, 4, 1.8);
    // Spawn 4 physical flying wood plank debris chunks!
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x7c5333, roughness: 0.9 });
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.16, 0.65), plankMat);
      m.castShadow = true;
      this.scene.add(m);
      const out = center.clone().sub(impactOrigin).normalize();
      const vel = new THREE.Vector3(
        out.x * (5 + Math.random() * 5) + (Math.random() - 0.5) * 6,
        5 + Math.random() * 5,
        out.z * (5 + Math.random() * 5) + (Math.random() - 0.5) * 6
      );
      this.physics.addDebris(m, center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4)), vel, 0.25, 2.8);
    }
  }

  private applyDamage(
    e: EnemyEntity,
    baseDamage: number,
    discipline: Discipline,
    element: ElementType,
    knockback = 0,
    launch = false
  ): void {
    let mult = 1;
    let label: string | undefined;

    if (e.weakness === discipline) {
      mult *= 1.45;
      label = 'WEAKNESS!';
    } else if (e.resists?.includes(discipline)) {
      mult *= 0.6;
      label = 'RESIST';
    }
    if (e.vulnerable > 0) mult *= 1.35;
    if (e.shock > 0) mult *= 1.2;

    let dmg = Math.max(1, Math.round(baseDamage * mult));

    // Elemental status applications
    if (element === 'fire') e.burn = Math.max(e.burn, 4.5);
    if (element === 'ice') e.freeze = Math.max(e.freeze, 4.2);
    if (element === 'lightning') e.shock = Math.max(e.shock, 4.0);

    // Shield absorption (martial breaks shields faster!)
    if (e.shield > 0) {
      const shieldDmg = discipline === 'martial' ? dmg * 1.9 : element === 'silver' ? dmg * 1.4 : dmg;
      if (shieldDmg >= e.shield) {
        dmg = Math.round(shieldDmg - e.shield);
        e.shield = 0;
        e.visual.playStaggerBreak();
        this.spawnFloating(e.pos.clone().add(new THREE.Vector3(0, 2.4, 0)), 'SHIELD BROKEN!', '#e879f9', 'lg');
        this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.5, 0)), 0xe879f9, 24, 10, 1.1);
      } else {
        e.shield -= shieldDmg;
        this.spawnFloating(e.pos.clone().add(new THREE.Vector3(0, 1.9, 0)), `-${Math.round(shieldDmg)}`, '#c084fc', 'sm', 'SHIELD');
        e.flashTimer = 0.14;
        return;
      }
    }

    e.hp -= dmg;
    e.flashTimer = 0.16;
    e.visual.playHitRecoil(
      e.isBoss ? 0.72 : dmg >= 65 ? 1.4 : dmg >= 35 ? 1.05 : 0.75,
      this.lastHitStyle
    );

    // Lifesteal
    if (this.stats.lifesteal > 0) {
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(dmg * this.stats.lifesteal));
    }

    // Physics knockback / launch away from hero
    const hPos = this.physics.getHeroPosition();
    const kbDir = new THREE.Vector3(e.pos.x - hPos.x, 0, e.pos.z - hPos.z);
    if (kbDir.lengthSq() > 0.01) kbDir.normalize();
    const massScale = e.isBoss ? 0.25 : e.kind === 'golem' ? 0.55 : 1.0;
    e.vel.addScaledVector(kbDir, knockback * massScale);
    if (launch && !e.isBoss) e.vel.y = Math.max(e.vel.y, 10.5 * massScale);

    // VFX & Floating number
    const fxColor =
      element === 'fire'
        ? 0xff6b2b
        : element === 'ice'
          ? 0x67e8f9
          : element === 'lightning'
            ? 0xa5b4fc
            : element === 'silver'
              ? 0x5eead4
              : 0xfcd34d;
    this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, e.visual.height * 0.45, 0)), fxColor, 10, 7, 0.85);
    this.spawnFloating(
      e.pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, e.visual.height * 0.85, (Math.random() - 0.5) * 0.9)),
      `${dmg}`,
      label === 'WEAKNESS!' ? '#fcd34d' : label === 'RESIST' ? '#94a3b8' : '#ffffff',
      dmg >= 75 ? 'lg' : dmg >= 40 ? 'md' : 'sm',
      label
    );

    if (e.hp <= 0) {
      this.killEnemy(e);
    }
  }

  private killEnemy(e: EnemyEntity): void {
    const idx = this.enemies.indexOf(e);
    if (idx === -1) return;
    this.enemies.splice(idx, 1);
    const dyingVis = e.visual;
    this.dyingEnemies.push(dyingVis);
    dyingVis.playDeathDissolve(() => {
      this.scene.remove(dyingVis.root);
      dyingVis.dispose();
      const di = this.dyingEnemies.indexOf(dyingVis);
      if (di !== -1) this.dyingEnemies.splice(di, 1);
    }, e.isBoss);

    this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, e.visual.height * 0.5, 0)), 0xfcd34d, e.isBoss ? 52 : 24, e.isBoss ? 15 : 10, e.isBoss ? 1.45 : 1.05);
    this.vfx.smokeBurst(e.pos.clone().add(new THREE.Vector3(0, e.visual.height * 0.35, 0)), e.isBoss ? 0x3b2220 : 0x453b4a, e.isBoss ? 8 : 4, e.isBoss ? 3.4 : 2.1);
    this.vfx.shockwave(e.pos, e.isBoss ? 0xfcd34d : 0xfb923c, e.isBoss ? 13 : 5.5, e.isBoss ? 0.72 : 0.52);
    this.audio.playImpact(true);
    this.coordinateCameraImpact(
      e.isBoss ? -7.2 : -3.4,
      e.isBoss ? 1.25 : 0.45,
      e.isBoss ? 0.88 : 0.36,
      e.isBoss ? 0.03 : 0.015,
      e.isBoss ? 0.16 : 0.062
    );

    this.kills += 1;
    this.save.lifetimeKills += 1;
    const style = getStyleRank(Math.floor(this.flow), this.getAvgWpm(), this.cleanStreak);
    const pts = Math.round((e.isBoss ? 1200 : e.kind === 'golem' ? 220 : 140) * Math.floor(this.flow) * style.scoreMult);
    this.score += pts;
    const goldGain = computeKillGoldReward(e.kind, style);
    this.gold += goldGain;
    this.xp += e.isBoss ? 150 : e.kind === 'golem' ? 55 : 38;
    this.mana = Math.min(this.stats.maxMana, this.mana + 18);
    this.emitQuestEvent('kill_enemy', e.kind);

    this.ensureTarget();

    // Dojo respawns cleanly!
    if (this.mode === 'dojo' && this.enemies.length === 0) {
      this.dojoRespawnTimer = 1.6;
      return;
    }

    // Level-up check
    if (this.xp >= this.xpToNext && this.mode !== 'dojo') {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.38);
      this.triggerLevelUp();
      return;
    }

    // Wave cleared!
    if (this.enemies.length === 0 && this.mode !== 'dojo') {
      // Persist world map unlock progression!
      if (this.mode === 'campaign' && this.currentNodeId) {
        const node = WORLD_MAP_NODES.find((n) => n.id === this.currentNodeId);
        if (node) {
          if (!this.save.completedNodes.includes(node.id)) {
            this.save.completedNodes.push(node.id);
          }
          for (const nextId of node.connections) {
            if (!this.save.unlockedNodes.includes(nextId)) {
              this.save.unlockedNodes.push(nextId);
            }
          }
          persistSave(this.save);
        }
      }

      this.waveIndex += 1;
      this.potions = Math.min(5, this.potions + (this.waveIndex % 3 === 0 ? 1 : 0));
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.28));
      this.mana = this.stats.maxMana;
      this.ammo = this.stats.maxAmmo;

      if (this.mode === 'campaign') {
        const justCleared = WORLD_MAP_NODES.find((n) => n.id === this.currentNodeId);
        // Seamless Open-World Walking! After Act I Courtyard/Warden -> walk across Mirror River Bridge to Grove!
        // After Act II Grove/Weaver -> walk across Ashen Causeway to Citadel!
        const nextBiomeWalk: 'grove' | 'citadel' | null =
          this.currentBiome === 'valdoria'
            ? 'grove'
            : this.currentBiome === 'grove'
              ? 'citadel'
              : null;

        if (this.waveIndex >= WORLD_MAP_NODES.length) {
          this.finishRun(true);
        } else if (nextBiomeWalk && (justCleared?.isBoss || this.currentNodeId === 'act1_courtyard' || this.currentNodeId === 'act2_path')) {
          const openPath = () => {
            this.arenaClearedForTravel = true;
            this.nextZoneWaiting = nextBiomeWalk;
            this.nextWaypointZ = nextBiomeWalk === 'grove' ? -56 : -134;
            this.nextWaypointLabel = nextBiomeWalk === 'grove' ? 'Mirror Bridge → Grove' : 'Ashen Causeway → Citadel';
            this.updateWaypoints();
            this.phase = 'playing';
            this.showBanner(
              'PATH UNLOCKED!',
              `Type "run" to walk across to ${nextBiomeWalk === 'grove' ? 'Whispering Grove' : 'Ashen Citadel'}`,
              nextBiomeWalk === 'grove' ? '#4ade80' : '#ff6b35'
            );
            this.pushLog(`Bridge open! Walk north (type run) to ${nextBiomeWalk}`, 'move', 0, 'standard', 'system');
            this.emitSnapshot();
          };
          if (justCleared?.outroStory?.length) this.playStory(justCleared.outroStory, openPath);
          else openPath();
        } else {
          const afterOutro = () => {
            this.audio.playLevelUp();
            this.openWorldMap();
          };
          if (justCleared?.outroStory?.length) this.playStory(justCleared.outroStory, afterOutro);
          else {
            window.setTimeout(() => {
              if (!this.destroyed && this.phase === 'playing') afterOutro();
            }, 950);
          }
        }
      } else {
        this.audio.playLevelUp();
        window.setTimeout(() => {
          if (!this.destroyed && (this.phase === 'playing' || this.phase === 'transition')) {
            this.spawnCurrentWave();
          }
        }, 1200);
      }
    }
  }

  private triggerLevelUp(): void {
    this.audio.playLevelUp();
    const shuffled = [...UPGRADE_POOL].sort(() => Math.random() - 0.5);
    this.upgradeChoices = shuffled.slice(0, 3);
    this.phase = 'levelup';
    this.isTyping = false;
    this.emitSnapshot();
  }

  private finishRun(victory: boolean): void {
    this.phase = victory ? 'victory' : 'defeat';
    this.isTyping = false;
    const avgWpm = this.getAvgWpm();
    const rank = this.computeRank(victory, avgWpm);
    this.save = recordHighScore(this.save, {
      id: `${Date.now()}`,
      date: new Date().toLocaleDateString(),
      mode: this.mode,
      score: Math.round(this.score),
      wave: this.waveIndex + 1,
      bestWpm: this.bestWpm,
      maxFlow: this.maxFlow,
      rank,
      victory,
    });
    if (victory) {
      this.audio.playLevelUp();
      this.showBanner('REALM LIBERATED!', `Final Rank: ${rank}`, '#fcd34d');
    }
    this.emitSnapshot();
  }

  private computeRank(victory: boolean, avgWpm: number): string {
    const acc = this.commandsTyped > 0 ? this.cleanCommands / this.commandsTyped : 0;
    let pts = avgWpm * 1.1 + acc * 40 + this.maxFlow * 6 + (victory ? 45 : 0);
    if (pts >= 165) return 'S+';
    if (pts >= 135) return 'S';
    if (pts >= 108) return 'A';
    if (pts >= 80) return 'B';
    return 'C';
  }

  private getAvgWpm(): number {
    if (this.wpmSamples.length === 0) return 0;
    return Math.round(this.wpmSamples.reduce((a, b) => a + b, 0) / this.wpmSamples.length);
  }

  // ==================== PROJECTILES ====================
  private spawnProjectile(opts: {
    origin: THREE.Vector3;
    dir: THREE.Vector3;
    speed: number;
    damage: number;
    element: ElementType;
    discipline?: Discipline;
    color: number;
    radius: number;
    splash: number;
    fromHero: boolean;
    gravity?: number;
    bouncesLeft?: number;
    isMeteor?: boolean;
    targetPos?: THREE.Vector3;
  }): void {
    const geo = opts.isMeteor
      ? new THREE.DodecahedronGeometry(opts.radius, 1)
      : new THREE.SphereGeometry(opts.radius, 12, 10);
    const mat = new THREE.MeshBasicMaterial({ color: opts.color });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.copy(opts.origin);
    this.scene.add(mesh);

    this.projectiles.push({
      mesh,
      pos: opts.origin.clone(),
      vel: opts.dir.clone().normalize().multiplyScalar(opts.speed),
      radius: opts.radius,
      damage: opts.damage,
      element: opts.element,
      fromHero: opts.fromHero,
      life: opts.isMeteor ? 3.5 : 3.2,
      gravity: opts.gravity ?? 0,
      splashRadius: opts.splash,
      color: opts.color,
      hitIds: new Set(),
      bouncesLeft: opts.bouncesLeft,
      isMeteor: opts.isMeteor,
      discipline: opts.discipline,
      targetPos: opts.targetPos,
      trailTimer: 0,
    });
  }

  private updateProjectiles(dt: number): void {
    const hPos = this.physics.getHeroPosition().add(new THREE.Vector3(0, 1.15, 0));

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      p.mesh.position.copy(p.pos);
      if (p.isMeteor) {
        p.mesh.rotation.x += dt * 4;
        p.mesh.rotation.z += dt * 3;
      }
      if (
        p.isMeteor ||
        p.element === 'fire' ||
        p.element === 'ice' ||
        p.element === 'arcane' ||
        p.splashRadius > 0
      ) {
        p.trailTimer -= dt;
        if (p.trailTimer <= 0) {
          p.trailTimer = p.isMeteor ? 0.025 : 0.035;
          this.vfx.projectileTrail(p.pos, p.color, p.element);
        }
      }

      let remove = p.life <= 0 || p.pos.y <= (p.isMeteor ? 0.6 : 0.1);

      // Check ice wall collision blocking enemy projectiles!
      if (!p.fromHero && !remove) {
        for (const prop of this.physics.props) {
          if (prop.kind !== 'icewall') continue;
          const t = prop.body.translation();
          if (Math.hypot(p.pos.x - t.x, p.pos.z - t.z) < 3.4 && p.pos.y < 3.8) {
            this.vfx.burst(p.pos, 0x67e8f9, 12, 6, 0.8);
            this.spawnFloating(p.pos, 'BLOCKED!', '#67e8f9', 'sm');
            remove = true;
            break;
          }
        }
      }

      if (p.fromHero && !remove) {
        for (const e of [...this.enemies]) {
          if (p.hitIds.has(e.id)) continue;
          const center = e.pos.clone().add(new THREE.Vector3(0, e.visual.height * 0.45, 0));
          if (center.distanceTo(p.pos) < e.radius + p.radius + 0.5) {
            p.hitIds.add(e.id);
            if (p.splashRadius > 0) {
              this.detonateProjectile(p);
              remove = true;
              break;
            } else {
              this.applyDamage(e, p.damage, p.discipline ?? 'gun', p.element, 6);
              if (p.bouncesLeft && p.bouncesLeft > 0) {
                p.bouncesLeft -= 1;
                const next = this.enemies.find((other) => !p.hitIds.has(other.id) && other.pos.distanceTo(p.pos) < 16);
                if (next) {
                  const np = next.pos.clone().add(new THREE.Vector3(0, next.visual.height * 0.45, 0));
                  const spd = p.vel.length();
                  p.vel.copy(np.sub(p.pos).normalize().multiplyScalar(spd));
                  this.vfx.beam(p.pos, next.pos.clone().add(new THREE.Vector3(0, 1.2, 0)), 0xfcd34d, 0.08, 0.2);
                } else {
                  remove = true;
                }
              } else {
                remove = true;
              }
              break;
            }
          }
        }
      } else if (!p.fromHero && !remove) {
        if (p.pos.distanceTo(hPos) < 1.15 + p.radius) {
          this.damageHero(p.damage, p.pos);
          remove = true;
        }
      }

      if (remove) {
        if (p.splashRadius > 0 && p.fromHero) {
          this.detonateProjectile(p);
        }
        this.scene.remove(p.mesh);
        p.mesh.geometry.dispose();
        (p.mesh.material as THREE.Material).dispose();
        this.projectiles.splice(i, 1);
      }
    }
  }

  private detonateProjectile(p: Projectile): void {
    const impact = p.pos.clone();
    impact.y = Math.max(0.2, impact.y);
    this.vfx.burst(impact, p.color, p.isMeteor ? 46 : 24, p.isMeteor ? 16 : 11, p.isMeteor ? 1.5 : 1.0);
    this.vfx.smokeBurst(impact, p.element === 'fire' ? 0x4b3228 : 0x6b7280, p.isMeteor ? 8 : 5, p.isMeteor ? 3.2 : 2.1);
    this.heatBurst = Math.max(this.heatBurst, p.isMeteor ? 1.0 : p.element === 'fire' ? 0.65 : 0.25);
    this.vfx.shockwave(impact, p.color, p.splashRadius, p.isMeteor ? 0.65 : 0.4);
    this.audio.playImpact(true);
    this.physics.applyRadialImpulse(impact, p.splashRadius + 2, p.isMeteor ? 46 : 24);
    this.damageInRadius(
      impact,
      p.splashRadius,
      p.damage,
      p.discipline ?? 'magic',
      p.element,
      p.isMeteor ? 18 : 10,
      p.isMeteor
    );
    this.shakeIntensity = Math.max(this.shakeIntensity, p.isMeteor ? 0.85 : 0.34);
    p.splashRadius = 0; // prevent double detonation
  }

  private damageHero(rawDmg: number, sourcePos: THREE.Vector3): void {
    if (this.dodgeTimer > 0) {
      this.spawnFloating(this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)), 'DODGED!', '#7dd3fc', 'sm');
      return;
    }
    if (this.parryWindow > 0) {
      const attacker = this.enemies.find((e) => e.pos.distanceTo(sourcePos) < 4);
      if (attacker) {
        this.triggerPerfectParry(attacker);
      } else {
        this.audio.playParry();
        this.spawnFloating(this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)), 'PARRIED!', '#fcd34d', 'md');
      }
      return;
    }

    let dmg = rawDmg * (1 - this.stats.armor);
    if (this.blockWindow > 0) {
      dmg *= 0.22;
      this.audio.playImpact(false);
      this.spawnFloating(this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)), `BLOCKED -${Math.round(dmg)}`, '#fb923c', 'sm');
    } else {
      this.audio.playEnemyHit();
      this.damageVignette = 0.85;
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.4);
    }

    if (this.shieldAmount > 0) {
      if (dmg <= this.shieldAmount) {
        this.shieldAmount -= dmg;
        this.spawnFloating(this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.2, 0)), 'WARD ABSORB', '#7dd3fc', 'sm');
        return;
      }
      dmg -= this.shieldAmount;
      this.shieldAmount = 0;
    }

    const finalDmg = Math.max(1, Math.round(dmg));
    if (this.mode === 'dojo') {
      this.hp = Math.max(20, this.hp - finalDmg);
    } else {
      this.hp = Math.max(0, this.hp - finalDmg);
    }
    this.flow = Math.max(1, this.flow - 1);
    this.spawnFloating(this.physics.getHeroPosition().add(new THREE.Vector3(0, 2.1, 0)), `-${finalDmg}`, '#f87171', 'md');

    if (this.hp <= 0 && this.mode !== 'dojo') {
      this.finishRun(false);
    }
  }

  // ==================== MAIN SIMULATION LOOP ====================
  private loop = (now: number): void => {
    if (this.destroyed || this.contextLost) return;
    this.rafId = requestAnimationFrame(this.loop);
    if (!this.physics.world) return;

    const realDt = Math.min(0.05, Math.max(0.001, (now - this.lastNow) / 1000));
    this.lastNow = now;
    this.elapsedReal += realDt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= realDt;
      this.composer.render();
      return;
    }

    // Focus slow-mo calculation
    const wantSlow =
      this.phase === 'playing' &&
      this.save.settings.slowMoEnabled &&
      this.isTyping &&
      this.focus > 4;
    const targetScale =
      this.phase !== 'playing'
        ? 1.0
        : this.timeSlowTimer > 0
          ? 0.35
          : wantSlow
            ? Math.min(this.stats.focusSlowScale, this.save.settings.slowMoStrength)
            : 1.0;

    this.timeScale = THREE.MathUtils.lerp(this.timeScale, targetScale, Math.min(1, realDt * 12));
    this.audio.setSlowMo(wantSlow || this.timeSlowTimer > 0);
    this.audio.tick(realDt);

    const simDt =
      this.phase === 'playing' || this.phase === 'transition'
        ? realDt * this.timeScale
        : realDt;
    this.elapsedSim += simDt;

    // Update Open World shaders, water caustics, volumetric smoke, god rays, leaves & beacons!
    if (this.world) {
      const hPos = this.physics.getHeroPosition();
      this.world.update(this.elapsedReal, realDt, hPos.z);
      const zone = getZoneAtZ(hPos.z);

      // Update heat haze distortion pass (volcanic gorge + Citadel + explosions + focus grading!)
      this.heatBurst = Math.max(0, this.heatBurst - realDt * 0.9);
      this.heatPass.uniforms.uTime.value = this.elapsedReal;
      this.heatPass.uniforms.uHeat.value = Math.min(1.0, Math.max(zone.heatLevel, this.heatBurst));
      this.heatPass.uniforms.uSlowMo.value = wantSlow || this.timeSlowTimer > 0 ? 1.0 : 0.0;

      // Seamless Open-World Zone Transition as player physically walks across bridges!
      if (zone.id !== this.currentZoneId && this.phase === 'playing') {
        this.currentZoneId = zone.id;
        this.emitQuestEvent('enter_zone', zone.id);
        if (zone.id === 'courtyard' && this.enemies.length > 0 && !this.nextZoneWaiting) {
          this.nextWaypointZ = null;
          this.nextWaypointLabel = null;
          this.updateWaypoints();
          this.showBanner('VALDORIA BATTLE!', 'Defeat the shades ahead!', '#f5c76b');
        }
        if (zone.biome !== this.currentBiome) {
          this.loadBiomeScene(zone.biome);
          this.refreshEnvReflection();
        }
        // Trigger next arena encounter when crossing into Grove or Citadel!
        if (this.nextZoneWaiting && zone.id === this.nextZoneWaiting) {
          const targetBiome = this.nextZoneWaiting;
          this.nextZoneWaiting = null;
          this.arenaClearedForTravel = false;
          this.nextWaypointZ = null;
          this.nextWaypointLabel = null;
          this.updateWaypoints();
          const targetNode =
            targetBiome === 'grove'
              ? WORLD_MAP_NODES.find((n) => n.id === 'act2_path')
              : WORLD_MAP_NODES.find((n) => n.id === 'act3_bridge');
          if (targetNode) {
            this.currentNodeId = targetNode.id;
            const ac = ARENA_CENTERS[targetNode.biome];
            targetNode.enemies.forEach((kind, i) => {
              const angle = (i - (targetNode.enemies.length - 1) * 0.5) * 0.65 - Math.PI * 0.5;
              const dist = kind.startsWith('boss_') ? 11.5 : 10 + (i % 2) * 3.5;
              this.spawnEnemy(kind, ac.x + Math.cos(angle) * dist, ac.z + Math.sin(angle) * dist, targetNode.hpScale);
            });
            this.ensureTarget();
            this.showBanner(targetNode.name.toUpperCase(), targetNode.tip, targetBiome === 'grove' ? '#4ade80' : '#ff6b35');
            if (targetNode.introStory.length > 0) {
              this.playStory(targetNode.introStory, () => {
                this.phase = 'playing';
                this.emitSnapshot();
              });
            }
          }
        }
      }

      // Turn nearby living NPCs smoothly toward the player when within conversation range!
      for (const npc of this.world.npcs) {
        const dNpc = Math.hypot(hPos.x - npc.pos.x, hPos.z - npc.pos.z);
        if (dNpc < 16) {
          npc.visual.faceToward(hPos.x, hPos.z, npc.pos.x, npc.pos.z, realDt);
        }
      }

      // Emit interactive water ripples when running/jumping across Mirror River Bridge!
      const hVel = this.physics.getHeroVelocity();
      const speed = Math.hypot(hVel.x, hVel.z);
      if (hPos.z < -20 && hPos.z > -58 && speed > 0.8) {
        this.rippleTimer -= realDt;
        if (this.rippleTimer <= 0) {
          this.rippleTimer = 0.22;
          this.world.addWaterRipple(hPos.x + (Math.random() - 0.5) * 6, hPos.z, this.elapsedReal);
        }
      }

      // CubeCamera refreshes ONLY on initial load & biome changes (no recurring mid-fight 6-face stutter!)

      // Per-object Motion Blur afterimage ghosts while sprinting / dashing / dodging!
      if ((this.stance === 'sprint' || this.dodgeTimer > 0) && speed > 4.5 && this.phase === 'playing') {
        this.ghostTimer -= realDt;
        if (this.ghostTimer <= 0) {
          this.ghostTimer = 0.065;
          this.vfx.motionGhost(
            new THREE.Vector3(hPos.x, Math.max(0, hPos.y - 1.05), hPos.z),
            this.heroYaw,
            this.getSelectedOrigin().eyeHex,
            0.24
          );
        }
      }
    }

    // Update Cascaded Shadow Maps!
    this.csm?.update();

    if (this.phase === 'transition') {
      this.transitionTimer -= realDt;
      if (this.transitionTimer <= 0) {
        this.phase = 'playing';
        this.pendingTransition = null;
        this.emitSnapshot();
      }
    }

    if (this.phase === 'playing') {
      this.runDuration += realDt;
      this.updatePlayer(simDt, realDt, wantSlow);
      this.updateEnemies(simDt);
      this.updateProjectiles(simDt);
      this.physics.step(simDt, this.scene);
      if (this.dojoRespawnTimer > 0) {
        this.dojoRespawnTimer -= realDt;
        if (this.dojoRespawnTimer <= 0) this.spawnDojoSquad();
      }
    } else if (this.phase === 'title') {
      const tPos = this.physics.getHeroPosition();
      this.hero.root.position.set(tPos.x, Math.max(0, tPos.y - 1.0), tPos.z);
      this.hero.update(realDt, this.elapsedReal, 0, 'idle', 'sword', true, true, false, false, false);
    }

    this.vfx.update(simDt);
    this.updateCamera(realDt);
    this.updateFloatingTexts(realDt);
    this.updateTargetMarker();

    this.damageVignette = Math.max(0, this.damageVignette - realDt * 2.2);
    this.parryFlash = Math.max(0, this.parryFlash - realDt * 2.8);
    if (this.banner) {
      this.banner.ttl -= realDt;
      if (this.banner.ttl <= 0) this.banner = null;
    }
    if (this.activeAction) {
      this.activeAction.ttl -= realDt;
      if (this.activeAction.ttl <= 0) this.activeAction = null;
    }

    this.composer.render();

    // Smooth React snapshot cadence (20 Hz active combat, 12 Hz calm exploration)
    this.snapshotAccum += realDt;
    const snapInterval = this.phase === 'playing' && this.enemies.length > 0 && this.enemies.some((e) => e.pos.distanceTo(this.physics.getHeroPosition()) < 28) ? 0.055 : 0.095;
    if (this.snapshotAccum >= snapInterval) {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }
  };

  private updatePlayer(simDt: number, realDt: number, wantSlow: boolean): void {
    // Cooldowns & timers
    for (const [k, v] of this.commandCooldowns) {
      if (v - realDt <= 0) this.commandCooldowns.delete(k);
      else this.commandCooldowns.set(k, v - realDt);
    }
    this.dodgeTimer = Math.max(0, this.dodgeTimer - simDt);
    this.parryWindow = Math.max(0, this.parryWindow - realDt);
    this.blockWindow = Math.max(0, this.blockWindow - realDt);
    this.ignitedTimer = Math.max(0, this.ignitedTimer - simDt);
    this.levitateTimer = Math.max(0, this.levitateTimer - simDt);
    this.aimedShotTimer = Math.max(0, this.aimedShotTimer - realDt);
    this.phantomVolleyTimer = Math.max(0, this.phantomVolleyTimer - realDt);
    this.timeSlowTimer = Math.max(0, this.timeSlowTimer - realDt);

    if (this.flowDecayTimer > 0) {
      this.flowDecayTimer -= realDt;
    } else if (this.flow > 1) {
      this.flow = Math.max(1, this.flow - realDt * 0.4);
    }

    // Regen mana & focus
    this.mana = Math.min(this.stats.maxMana, this.mana + this.stats.manaRegen * realDt);
    if (wantSlow) {
      this.focus = Math.max(0, this.focus - realDt * 22);
    } else {
      const bonus = this.stance === 'crouch' ? 1.6 : 1;
      this.focus = Math.min(this.stats.maxFocus, this.focus + this.stats.focusRegen * bonus * realDt);
    }

    const hPos = this.physics.getHeroPosition();
    const target = this.ensureTarget();

    // Levitate hover buoyancy
    if (this.levitateTimer > 0) {
      const targetY = 3.2;
      const curVel = this.physics.getHeroVelocity();
      this.physics.setHeroVelocity(curVel.x, (targetY - hPos.y) * 5, curVel.z);
    }

    // Continuous stance-driven locomotion
    let desiredVel = new THREE.Vector3();
    if (this.moveOverrideTimer > 0) {
      this.moveOverrideTimer -= simDt;
      desiredVel.copy(this.moveOverrideDir).multiplyScalar(this.moveOverrideSpeed * this.stats.moveSpeedMult);
      this.physics.setHeroHorizontalVelocity(desiredVel.x, desiredVel.z);
      if (this.moveOverrideLocksTarget && target) {
        this.heroYaw = Math.atan2(target.pos.x - hPos.x, target.pos.z - hPos.z);
      }
      if (this.moveOverrideTimer <= 0) {
        this.moveOverrideLocksTarget = false;
      }
    } else if (this.stance !== 'idle' && this.stance !== 'crouch') {
      const spdMap: Record<MoveStance, number> = {
        idle: 0,
        walk: 4.5,
        run: 9.2,
        sprint: 14.5,
        crouch: 0,
        circle: 8.6,
      };
      const spd = spdMap[this.stance] * this.stats.moveSpeedMult;
      if (this.stance === 'sprint') {
        this.focus = Math.max(0, this.focus - realDt * 6);
        if (this.focus <= 1) this.stance = 'run';
      }

      const closeCombatTarget = target && target.pos.distanceTo(hPos) < 20 ? target : null;
      if (closeCombatTarget && !this.manualFacing) {
        const toTarget = new THREE.Vector3(closeCombatTarget.pos.x - hPos.x, 0, closeCombatTarget.pos.z - hPos.z);
        const dist = toTarget.length();
        if (dist > 0.2) toTarget.normalize();

        if (this.stance === 'circle') {
          const tang = new THREE.Vector3(-toTarget.z * this.circleDir, 0, toTarget.x * this.circleDir);
          if (dist > 9) tang.addScaledVector(toTarget, 0.4);
          if (dist < 5) tang.addScaledVector(toTarget, -0.45);
          desiredVel.copy(tang.normalize().multiplyScalar(spd));
        } else if (dist > 3.1) {
          desiredVel.copy(toTarget.multiplyScalar(spd));
        }
        this.targetHeroYaw = Math.atan2(closeCombatTarget.pos.x - hPos.x, closeCombatTarget.pos.z - hPos.z);
      } else {
        // Walk/run straight in the direction the hero is CURRENTLY FACING!
        desiredVel.set(Math.sin(this.targetHeroYaw) * spd, 0, Math.cos(this.targetHeroYaw) * spd);
      }
      this.physics.setHeroHorizontalVelocity(desiredVel.x, desiredVel.z);
    } else {
      const v = this.physics.getHeroVelocity();
      this.physics.setHeroHorizontalVelocity(v.x * 0.78, v.z * 0.78);
      if (target && target.pos.distanceTo(hPos) < 18 && !this.manualFacing) {
        this.targetHeroYaw = Math.atan2(target.pos.x - hPos.x, target.pos.z - hPos.z);
      }
    }

    // Smooth shortest-angle turn interpolation so left/right/backward turns feel silky!
    let yawDiff = this.targetHeroYaw - this.heroYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.heroYaw += yawDiff * Math.min(1, realDt * 9.5);

    const grounded = this.physics.isHeroGrounded();
    if (!this.wasGrounded && grounded) {
      this.jumpComboReady = false;
      this.hero.triggerLandBounce();
      this.vfx.shockwave(hPos, 0xd4c5a9, 2.2, 0.24);
    }
    this.wasGrounded = grounded;

    const vel = this.physics.getHeroVelocity();
    const hSpeed = Math.hypot(vel.x, vel.z);

    this.hero.root.position.set(hPos.x, Math.max(0, hPos.y - 1.0), hPos.z);
    this.hero.root.rotation.y = this.heroYaw;
    this.hero.update(
      realDt,
      this.elapsedReal,
      hSpeed,
      this.stance,
      this.weapon,
      grounded,
      this.ignitedTimer > 0,
      this.shieldAmount > 0,
      wantSlow,
      this.levitateTimer > 0,
      vel.y
    );
  }

  private updateEnemies(dt: number): void {
    const hPos = this.physics.getHeroPosition();

    for (const e of [...this.enemies]) {
      // Status ticks
      if (e.burn > 0) {
        e.burn -= dt;
        e.burnTick += dt;
        if (e.burnTick >= 0.65) {
          e.burnTick = 0;
          e.hp -= 8;
          this.vfx.burst(e.pos.clone().add(new THREE.Vector3(0, 1.4, 0)), 0xff6b2b, 3, 3, 0.65);
          if (e.hp <= 0) {
            this.killEnemy(e);
            continue;
          }
        }
      }
      if (e.freeze > 0) e.freeze -= dt;
      if (e.shock > 0) e.shock -= dt;
      if (e.stun > 0) e.stun -= dt;
      if (e.vulnerable > 0) e.vulnerable -= dt;

      // Malakor Sovereign stance shift!
      if (e.kind === 'boss_sovereign' && e.stanceTimer !== undefined) {
        e.stanceTimer -= dt;
        if (e.stanceTimer <= 0) {
          e.stanceIndex = ((e.stanceIndex ?? 0) + 1) % STANCE_ROTATION.length;
          const st = STANCE_ROTATION[e.stanceIndex];
          e.weakness = st.disc;
          e.stanceName = st.name;
          e.stanceColor = st.color;
          e.stanceTimer = 13;
          if (e.visual.auraMesh) {
            (e.visual.auraMesh.material as THREE.MeshBasicMaterial).color.setHex(st.hex);
          }
          e.visual.playBossPhaseBurst();
          this.showBanner('MALAKOR SHIFTS STANCE', st.name, st.color);
          this.vfx.shockwave(e.pos, st.hex, 9, 0.5);
          this.vfx.runePillar(e.pos, st.hex, 11.0, 3.4);
        }
      }

      // Gravity & knockback velocity integration
      if (!e.isFlying) {
        e.vel.y -= 24 * dt;
        e.pos.y += e.vel.y * dt;
        if (e.pos.y < e.visual.baseY) {
          e.pos.y = e.visual.baseY;
          e.vel.y = 0;
        }
      }
      e.pos.x += e.vel.x * dt;
      e.pos.z += e.vel.z * dt;
      e.vel.x *= Math.pow(0.08, dt);
      e.vel.z *= Math.pow(0.08, dt);

      // Push away from ice walls!
      for (const prop of this.physics.props) {
        if (prop.kind !== 'icewall') continue;
        const t = prop.body.translation();
        const dx = e.pos.x - t.x;
        const dz = e.pos.z - t.z;
        const d = Math.hypot(dx, dz);
        if (d < 3.1 && d > 0.01) {
          e.pos.x += (dx / d) * (3.1 - d) * 0.5;
          e.pos.z += (dz / d) * (3.1 - d) * 0.5;
        }
      }

      // Keep inside active open-world arena centered on ARENA_CENTERS[this.currentBiome]
      const ac = ARENA_CENTERS[this.currentBiome];
      const dxC = e.pos.x - ac.x;
      const dzC = e.pos.z - ac.z;
      const r = Math.hypot(dxC, dzC);
      const localLimit = 20.5;
      if (r > localLimit) {
        e.pos.x = ac.x + (dxC / r) * localLimit;
        e.pos.z = ac.z + (dzC / r) * localLimit;
      }

      const toHero = new THREE.Vector3(hPos.x - e.pos.x, 0, hPos.z - e.pos.z);
      const dist = toHero.length();
      // Hold position peacefully while hero is still in a safe village/road zone (> 24m north of Valdoria)
      const heroInSafeZone = hPos.z > 24 || dist > 44;
      if (!heroInSafeZone && dist > 0.1) e.yaw = Math.atan2(toHero.x, toHero.z);

      const frozen = e.freeze > 0 || e.stun > 0;
      let moving = false;

      if (!frozen && !heroInSafeZone) {
        e.attackCooldown = Math.max(0, e.attackCooldown - dt);
        if (e.aiState === 'chase') {
          if (dist > e.attackRange * 0.9) {
            toHero.normalize();
            e.pos.addScaledVector(toHero, e.speed * dt);
            moving = true;
          } else if (e.attackCooldown <= 0) {
            e.aiState = 'windup';
            e.stateTimer = e.telegraphDuration;
          }
        } else if (e.aiState === 'windup') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            this.performEnemyAttack(e, hPos);
            e.aiState = 'recover';
            e.stateTimer = e.isBoss ? 0.9 : 1.1;
            e.attackCooldown = e.isBoss ? 2.1 : 2.6;
          }
        } else {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.aiState = 'chase';
          }
        }
      }

      // Separate from static pillars, NPCs, fountain, shrine, cottages & stalls!
      this.physics.resolveCircleObstacles(e.pos, e.radius);

      // Solid Hero <-> Enemy body collision (neither hero nor enemy clips inside each other!)
      const hdx = e.pos.x - hPos.x;
      const hdz = e.pos.z - hPos.z;
      const hDist = Math.hypot(hdx, hdz);
      const minHeroDist = e.radius + 0.56;
      if (hDist < minHeroDist && !e.isFlying && Math.abs(hPos.y - 1.0) < 2.2) {
        const nx = hDist > 0.001 ? hdx / hDist : 0;
        const nz = hDist > 0.001 ? hdz / hDist : -1;
        const overlap = minHeroDist - hDist;
        e.pos.x += nx * overlap * 0.65;
        e.pos.z += nz * overlap * 0.65;
        const nudgedHero = hPos.clone();
        nudgedHero.x -= nx * overlap * 0.35;
        nudgedHero.z -= nz * overlap * 0.35;
        this.physics.clampToPlayableBounds(nudgedHero, 0.55);
        this.physics.resolveCircleObstacles(nudgedHero, 0.48);
        this.physics.setHeroPosition(nudgedHero.x, hPos.y, nudgedHero.z);
      }

      // Separate from other enemies
      for (const other of this.enemies) {
        if (other.id <= e.id) continue;
        const dx = other.pos.x - e.pos.x;
        const dz = other.pos.z - e.pos.z;
        const d = Math.hypot(dx, dz);
        const minD = e.radius + other.radius + 0.4;
        if (d < minD && d > 0.01) {
          const push = (minD - d) * 0.5;
          e.pos.x -= (dx / d) * push;
          e.pos.z -= (dz / d) * push;
          other.pos.x += (dx / d) * push;
          other.pos.z += (dz / d) * push;
          this.physics.resolveCircleObstacles(e.pos, e.radius);
          this.physics.resolveCircleObstacles(other.pos, other.radius);
        }
      }

      // Sync visual
      e.visual.root.position.copy(e.pos);
      e.visual.root.rotation.y = e.yaw;
      e.visual.updateAnim(this.elapsedSim, moving, e.aiState === 'windup', e.hp / e.maxHp, e.stun > 0, e.freeze > 0);

      // Telegraph danger ring
      const tr = e.visual.telegraphRing.material as THREE.MeshBasicMaterial;
      if (e.aiState === 'windup') {
        const prog = 1 - Math.max(0, e.stateTimer / e.telegraphDuration);
        tr.opacity = 0.35 + prog * 0.65;
        e.visual.telegraphRing.scale.setScalar(1.3 - prog * 0.35);
      } else {
        tr.opacity = 0;
      }

      // Shield dome
      (e.visual.shieldDome.material as THREE.MeshBasicMaterial).opacity =
        e.shield > 0 ? 0.3 + Math.sin(this.elapsedReal * 4) * 0.08 : 0;

      // Freeze block
      (e.visual.freezeBlock.material as THREE.MeshStandardMaterial).opacity =
        e.freeze > 0 ? 0.52 : 0;

      // Hit flash
      if (e.flashTimer > 0) {
        e.flashTimer -= dt;
        e.visual.hitFlashMats.forEach((m) => m.emissive.setHex(0xffffff));
      } else {
        e.visual.hitFlashMats.forEach((m, idx) =>
          m.emissive.copy(e.visual.hitFlashBaseEmissive[idx])
        );
      }
    }
  }

  private performEnemyAttack(e: EnemyEntity, hPos: THREE.Vector3): void {
    e.visual.playAttackSnap();
    const dist = Math.hypot(hPos.x - e.pos.x, hPos.z - e.pos.z);
    if (e.kind === 'wisp' || e.kind === 'acolyte' || e.kind === 'boss_weaver') {
      const origin = e.pos.clone().add(new THREE.Vector3(0, e.visual.height * 0.55, 0));
      const aim = hPos.clone().add(new THREE.Vector3(0, 1.0, 0)).sub(origin).normalize();
      const count = e.kind === 'boss_weaver' ? 3 : 1;
      for (let i = 0; i < count; i++) {
        const spread = count === 1 ? 0 : (i - 1) * 0.22;
        this.spawnProjectile({
          origin,
          dir: aim.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), spread),
          speed: e.isBoss ? 19 : 15,
          damage: e.attackDamage,
          element: 'arcane',
          color: e.kind === 'boss_weaver' ? 0x5efcb0 : 0xff4477,
          radius: e.isBoss ? 0.45 : 0.34,
          splash: 0,
          fromHero: false,
        });
      }
    } else {
      // Melee shockwave / cleave
      this.vfx.shockwave(e.pos, 0xff4455, e.attackRange + 0.8, 0.36);
      this.audio.playImpact(e.isBoss);
      if (dist <= e.attackRange + 1.25 && this.levitateTimer <= 0) {
        this.damageHero(e.attackDamage, e.pos);
      }
    }
  }

  private updateCamera(dt: number): void {
    const hPos = this.physics.getHeroPosition();
    const target = this.ensureTarget();

    if (this.phase === 'title') {
      const a = this.elapsedReal * 0.18;
      const desired = new THREE.Vector3(
        hPos.x + Math.sin(a) * 9.8,
        5.9 + Math.sin(a * 0.7) * 0.6,
        hPos.z + Math.cos(a) * 9.8
      );
      this.camPos.lerp(desired, Math.min(1, dt * 3));
      this.camLook.lerp(new THREE.Vector3(hPos.x, 1.8, hPos.z), Math.min(1, dt * 4));
    } else {
      const distMult =
        this.save.settings.cameraDistance === 'close'
          ? 0.78
          : this.save.settings.cameraDistance === 'wide'
            ? 1.3
            : 1.0;
      const portraitDistMult = this.camera.aspect < 1 ? 1 + (1 - this.camera.aspect) * 0.28 : 1;
      const baseDist = 13.5 * distMult * portraitDistMult;
      const baseHeight = 7.2 * distMult * (this.camera.aspect < 1 ? 1.08 : 1);

      const closeTarget = !this.manualFacing && target && target.pos.distanceTo(hPos) < 20 ? target : null;
      // Smooth camera behind hero's facing direction (so left/right/backward turns rotate view naturally!)
      let angle = this.heroYaw + Math.PI + this.userYawOffset;
      if (closeTarget) {
        angle = Math.atan2(hPos.x - closeTarget.pos.x, hPos.z - closeTarget.pos.z) + this.userYawOffset;
      }

      const desiredPos = new THREE.Vector3(
        hPos.x + Math.sin(angle) * baseDist,
        Math.max(3.2, hPos.y + baseHeight),
        hPos.z + Math.cos(angle) * baseDist
      );
      const lookMid = closeTarget
        ? new THREE.Vector3().lerpVectors(hPos, closeTarget.pos, 0.34).add(new THREE.Vector3(0, 1.3, 0))
        : new THREE.Vector3(
            hPos.x + Math.sin(this.heroYaw) * 5.0,
            hPos.y + 1.4,
            hPos.z + Math.cos(this.heroYaw) * 5.0
          );

      this.camPos.lerp(desiredPos, Math.min(1, dt * 5.2));
      this.camLook.lerp(lookMid, Math.min(1, dt * 6.5));
    }

    // Dynamic FOV punch during slow-mo, sprint, and heavy combat impacts (+ gentle portrait mobile widening)
    const portraitFovBoost = this.camera.aspect < 1 ? Math.min(12, (1 - this.camera.aspect) * 20) : 0;
    const baseFov = (this.timeScale < 0.7 ? 51 : this.stance === 'sprint' ? 63 : 56) + portraitFovBoost;
    this.camFovPunch *= Math.pow(0.015, dt);
    if (Math.abs(this.camFovPunch) < 0.05) this.camFovPunch = 0;
    const targetFov = THREE.MathUtils.clamp(baseFov + this.camFovPunch, 44, 78);
    if (Math.abs(this.camera.fov - targetFov) > 0.08) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 11));
      this.camera.updateProjectionMatrix();
    }

    // Subtle dolly push/pull kick coordinated with anticipation coil & impact release!
    this.camDollyPunch *= Math.pow(0.012, dt);
    if (Math.abs(this.camDollyPunch) < 0.01) this.camDollyPunch = 0;
    this.camera.position.copy(this.camPos);
    if (this.camDollyPunch !== 0) {
      const lookDir = this.camLook.clone().sub(this.camPos).normalize();
      this.camera.position.addScaledVector(lookDir, this.camDollyPunch);
    }

    if (this.shakeIntensity > 0.01) {
      this.camera.position.x += (Math.random() - 0.5) * this.shakeIntensity;
      this.camera.position.y += (Math.random() - 0.5) * this.shakeIntensity;
      this.shakeIntensity *= Math.pow(0.02, dt);
    } else {
      this.shakeIntensity = 0;
    }
    this.camera.lookAt(this.camLook);

    // Restrained Dutch-angle roll impulse on heavy blade arcs
    this.camRollImpulse *= Math.pow(0.008, dt);
    if (Math.abs(this.camRollImpulse) < 0.0008) this.camRollImpulse = 0;
    this.camera.rotation.z += this.camRollImpulse;
  }

  private updateTargetMarker(): void {
    const t = this.ensureTarget();
    if (!t || this.phase !== 'playing') {
      this.targetMarker.visible = false;
      return;
    }
    this.targetMarker.visible = true;
    this.targetMarker.position.set(t.pos.x, 0.12, t.pos.z);
    this.targetMarker.rotation.z = this.elapsedReal * 1.9;
    this.targetMarker.scale.setScalar(t.radius * 1.05 + Math.sin(this.elapsedReal * 5) * 0.06);
  }

  private spawnFloating(
    worldPos: THREE.Vector3,
    text: string,
    color: string,
    size: 'sm' | 'md' | 'lg',
    subtext?: string
  ): void {
    const proj = this.project(worldPos);
    this.floatingTexts.push({
      id: this.nextFloatId++,
      worldPos: worldPos.clone(),
      text,
      subtext,
      color,
      size,
      x: proj.x,
      y: proj.y,
      ttl: 1.0,
    });
    if (this.floatingTexts.length > 18) this.floatingTexts.shift();
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const f = this.floatingTexts[i];
      f.ttl -= dt;
      f.worldPos.y += dt * 1.1;
      const p = this.project(f.worldPos);
      f.x = p.x;
      f.y = p.y;
      if (f.ttl <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private showBanner(title: string, subtitle: string, color: string): void {
    this.banner = { id: this.nextBannerId++, title, subtitle, color, ttl: 1.75 };
  }

  private pushLog(
    text: string,
    discipline: Discipline,
    wpm: number,
    tier: WpmTier,
    status: ActionLogEntry['status'],
    detail?: string
  ): void {
    this.actionLog.unshift({
      id: this.nextLogId++,
      text,
      discipline,
      wpm,
      tier,
      status,
      detail,
    });
    if (this.actionLog.length > 4) this.actionLog.length = 4;
  }

  private project(worldPos: THREE.Vector3): { x: number; y: number; visible: boolean } {
    const v = worldPos.clone().project(this.camera);
    const visible = v.z >= -1 && v.z <= 1;
    return {
      x: (v.x * 0.5 + 0.5) * 100,
      y: (-v.y * 0.5 + 0.5) * 100,
      visible,
    };
  }

  private buildHints(): ContextualHint[] {
    const hints: ContextualHint[] = [];
    const target = this.ensureTarget();
    const hPos = this.physics.getHeroPosition();

    // Urgent reactive defense / heal hints
    const windup = this.enemies.find((e) => e.aiState === 'windup' && e.pos.distanceTo(hPos) < e.attackRange + 3.5);
    if (windup) {
      hints.push({ command: 'parry', label: 'Counter!', discipline: 'sword', urgent: true });
      hints.push({ command: 'dodge', label: 'Evade!', discipline: 'move', urgent: true });
    }
    if (this.hp / this.stats.maxHp < 0.42) {
      hints.push({ command: this.mana >= 28 ? 'heal' : 'potion', label: 'Low HP!', discipline: 'magic', urgent: true });
    }
    if (this.ammo === 0) {
      hints.push({ command: 'reload', label: 'Empty clip', discipline: 'gun', urgent: true });
    }
    if (this.overdrive >= 100) {
      hints.push({ command: 'overdrive', label: 'READY!', discipline: 'utility', urgent: true });
    }

    // Target-weakness smart tips
    if (target) {
      if (target.freeze > 0) {
        hints.push({ command: 'kick', label: 'SHATTER!', discipline: 'martial', urgent: true });
      } else if (target.shield > 0) {
        hints.push({ command: 'palm', label: 'Break shield', discipline: 'martial' });
      } else if (target.weakness === 'gun') {
        hints.push({ command: 'snipe', label: 'Weak: Gun', discipline: 'gun' });
      } else if (target.weakness === 'martial') {
        hints.push({ command: 'kick', label: 'Weak: Martial', discipline: 'martial' });
      } else if (target.weakness === 'magic') {
        hints.push({ command: 'fireball', label: 'Weak: Magic', discipline: 'magic' });
      } else {
        hints.push({ command: 'slash', label: 'Weak: Sword', discipline: 'sword' });
      }
    }

    // Always fill up to 5 crisp chips across disciplines
    const defaults: ContextualHint[] = [
      { command: 'run', label: 'Move', discipline: 'move' },
      { command: 'jump', label: 'Leap', discipline: 'move' },
      { command: 'slash', label: 'Blade', discipline: 'sword' },
      { command: 'kick', label: 'Martial', discipline: 'martial' },
      { command: 'freeze', label: 'Magic', discipline: 'magic' },
      { command: 'shoot', label: 'Gun', discipline: 'gun' },
    ];
    for (const d of defaults) {
      if (hints.length >= 5) break;
      if (!hints.some((h) => h.command === d.command)) hints.push(d);
    }
    return hints.slice(0, 5);
  }

  private emitSnapshot(): void {
    const target = this.ensureTarget();
    const boss = this.enemies.find((e) => e.isBoss);
    const enemiesHud: ProjectedEnemyHUD[] = this.enemies
      .filter((e) => e.isBoss || e.pos.distanceTo(this.physics.getHeroPosition()) < 42)
      .map((e) => {
      const top = e.pos.clone().add(new THREE.Vector3(0, e.visual.height + 0.55, 0));
      const p = this.project(top);
      return {
        id: e.id,
        name: e.name,
        kind: e.kind,
        x: p.x,
        y: p.y,
        visible: p.visible && p.x > -5 && p.x < 105 && p.y > -5 && p.y < 105,
        hp: Math.max(0, Math.round(e.hp)),
        maxHp: e.maxHp,
        shield: Math.max(0, Math.round(e.shield)),
        maxShield: e.maxShield,
        isTargeted: e.id === this.targetEnemyId,
        isTelegraphing: e.aiState === 'windup',
        telegraphProgress:
          e.aiState === 'windup' ? Math.max(0, Math.min(1, 1 - e.stateTimer / e.telegraphDuration)) : 0,
        weaknessLabel: e.weaknessLabel,
        weaknessDiscipline: e.weakness,
        statuses: {
          burn: e.burn,
          freeze: e.freeze,
          shock: e.shock,
          stun: e.stun,
          vulnerable: e.vulnerable,
        },
        isBoss: e.isBoss,
        stanceColor: e.stanceColor,
      };
    });

    const bCfg = BIOME_CONFIGS[this.currentBiome];
    const origin = this.getSelectedOrigin();
    const curNode = WORLD_MAP_NODES.find((n) => n.id === this.currentNodeId);
    const cooldownObj: Record<string, number> = {};
    this.commandCooldowns.forEach((v, k) => {
      if (v > 0.05) cooldownObj[k] = Number(v.toFixed(1));
    });

    this.onSnapshot({
      phase: this.phase,
      mode: this.mode,
      biome: this.currentBiome,
      biomeName: bCfg.name,
      actNumber: bCfg.act,
      wave: this.waveIndex + 1,
      totalWaves: this.mode === 'campaign' ? CAMPAIGN_WAVES.length : 0,
      enemiesRemaining: this.enemies.length,
      hp: Math.round(this.hp),
      maxHp: this.stats.maxHp,
      mana: Math.round(this.mana),
      maxMana: this.stats.maxMana,
      focus: Math.round(this.focus),
      maxFocus: this.stats.maxFocus,
      ammo: this.ammo,
      maxAmmo: this.stats.maxAmmo,
      reloading: this.reloadingTimer > 0,
      overdrive: Math.round(this.overdrive),
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      score: Math.round(this.score),
      flow: Math.floor(this.flow),
      maxFlow: this.maxFlow,
      lastWpm: this.lastWpm,
      avgWpm: this.getAvgWpm(),
      bestWpm: this.bestWpm,
      lastTier: this.lastTier,
      stance: this.stance,
      weapon: this.weapon,
      isSlowMo: this.timeScale < 0.72,
      timeScale: this.timeScale,
      isAirborne: !this.physics.isHeroGrounded(),
      hasShield: this.shieldAmount > 0,
      shieldAmount: Math.round(this.shieldAmount),
      isIgnitedBlade: this.ignitedTimer > 0,
      isLevitation: this.levitateTimer > 0,
      targetName: target?.name ?? null,
      targetWeakness: target?.weaknessLabel ?? null,
      boss: boss
        ? {
            name: boss.name,
            title: boss.title ?? '',
            hp: Math.max(0, Math.round(boss.hp)),
            maxHp: boss.maxHp,
            shield: Math.max(0, Math.round(boss.shield)),
            maxShield: boss.maxShield,
            weakness: boss.weaknessLabel,
            stanceName: boss.stanceName,
            stanceColor: boss.stanceColor,
            isTelegraphing: boss.aiState === 'windup',
          }
        : null,
      enemiesHud,
      floatingTexts: this.floatingTexts.map(({ id, text, subtext, x, y, color, size }) => ({
        id,
        text,
        subtext,
        x,
        y,
        color,
        size,
      })),
      actionLog: [...this.actionLog],
      hints: this.save.settings.showHints ? this.buildHints() : [],
      banner: this.banner ? { id: this.banner.id, title: this.banner.title, subtitle: this.banner.subtitle, color: this.banner.color } : null,
      transitionInfo: this.pendingTransition
        ? {
            act: this.pendingTransition.act,
            biomeName: this.pendingTransition.biomeName,
            tagline: this.pendingTransition.tagline,
          }
        : null,
      upgradeChoices: [...this.upgradeChoices],
      kills: this.kills,
      combosCount: this.combosCount,
      commandsTyped: this.commandsTyped,
      cleanCommands: this.cleanCommands,
      parries: this.parries,
      durationSec: Math.round(this.runDuration),
      rank: this.computeRank(this.phase === 'victory', this.getAvgWpm()),
      fizzleFlash: this.fizzleFlash,
      potions: this.potions,
      damageVignette: this.damageVignette,
      parryFlash: this.parryFlash,
      selectedOrigin: origin.id,
      heroName: origin.name,
      heroTitle: origin.title,
      currentNodeId: this.currentNodeId,
      currentNodeName: curNode?.name ?? bCfg.name,
      unlockedNodes: [...this.save.unlockedNodes],
      completedNodes: [...this.save.completedNodes],
      storyLines: this.storyLines,
      activeAction: this.activeAction
        ? {
            id: this.activeAction.id,
            word: this.activeAction.word,
            label: this.activeAction.label,
            discipline: this.activeAction.discipline,
            color: this.activeAction.color,
            tier: this.activeAction.tier,
          }
        : null,
      cooldowns: cooldownObj,
      isParrying: this.parryWindow > 0,
      isBlocking: this.blockWindow > 0,
      isAimed: this.aimedShotTimer > 0,
      showActionDock: this.save.settings.showActionDock,
      worldHeroX: this.physics.world ? this.physics.getHeroPosition().x : 0,
      worldHeroZ: this.physics.world ? this.physics.getHeroPosition().z : 0,
      worldHeroYaw: this.heroYaw,
      openZoneName: this.physics.world ? getZoneAtZ(this.physics.getHeroPosition().z).name : bCfg.name,
      worldEnemyPositions: this.enemies.map((e) => ({ x: e.pos.x, z: e.pos.z })),
      nextWaypointZ: this.nextWaypointZ,
      nextWaypointLabel: this.nextWaypointLabel,
      gold: this.gold,
      virtues: { ...this.virtues },
      styleRank: getStyleRank(Math.floor(this.flow), this.getAvgWpm(), this.cleanStreak).id,
      styleTitle: getStyleRank(Math.floor(this.flow), this.getAvgWpm(), this.cleanStreak).title,
      questState: this.questState,
      worldNpcs: NPCS.map((n) => ({ id: n.id, name: n.name, x: n.x, z: n.z, hasQuest: Boolean(n.questId) })),
      nearbyNpc: this.phase === 'playing' ? this.getNearbyNpc() : null,
      shopNpcId: this.shopNpcId,
      purchasedItems: { ...this.purchasedItems },
      storyChoices: this.storyChoices,
    });
  }

  public dispose(): void {
    this.destroyed = true;
    for (const tid of this.pendingSwingTimers) window.clearTimeout(tid);
    this.pendingSwingTimers = [];
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.hero.dispose();
    for (const e of this.enemies) e.visual.dispose();
    for (const dv of this.dyingEnemies) dv.dispose();
    this.world?.dispose();
    this.csm?.dispose();
    this.cubeRT.dispose();
    this.vfx.dispose();
    this.audio.dispose();
    this.physics.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

export { DISCIPLINE_META, COMMANDS };
