export type Discipline =
  | 'move'
  | 'sword'
  | 'martial'
  | 'magic'
  | 'gun'
  | 'utility';

import { HeroOriginId, StoryLine } from './story';
import type { StoryChoice } from '../components/StoryOverlay';
import type { QuestState } from './quests';
import type { NPCId } from './lore';

export type GameMode = 'campaign' | 'endless' | 'dojo';

export type GamePhase =
  | 'title'
  | 'hero_select'
  | 'world_map'
  | 'story'
  | 'playing'
  | 'levelup'
  | 'paused'
  | 'codex'
  | 'journal'
  | 'shop'
  | 'settings'
  | 'transition'
  | 'victory'
  | 'defeat';

export type BiomeId = 'valdoria' | 'grove' | 'citadel';

export type MoveStance = 'idle' | 'walk' | 'run' | 'sprint' | 'crouch' | 'circle';

export type ActiveWeapon = 'unarmed' | 'sword' | 'magic' | 'gun';

export type WpmTier = 'standard' | 'swift' | 'mastered' | 'legendary';

export type ElementType = 'physical' | 'fire' | 'ice' | 'lightning' | 'arcane' | 'silver';

export type EnemyKind =
  | 'stalker'
  | 'golem'
  | 'wisp'
  | 'acolyte'
  | 'boss_warden'
  | 'boss_weaver'
  | 'boss_sovereign';

export interface CommandDef {
  id: string;
  primary: string;
  synonyms: string[];
  discipline: Discipline;
  description: string;
  shortHint: string;
  manaCost?: number;
  ammoCost?: number;
  cooldown?: number;
  range?: number;
  damage?: number;
  element?: ElementType;
  requiresTarget?: boolean;
  isInstantMove?: boolean;
  unlockLevel?: number;
}

export interface ParsedCommand {
  command: CommandDef;
  raw: string;
  matchedTerm: string;
  direction?: 'left' | 'right' | 'forward' | 'back' | 'around';
  fuzzyDistance: number;
  confidence: number;
}

export interface WpmResult {
  wpm: number;
  tier: WpmTier;
  multiplier: number;
  clean: boolean;
}

export interface UpgradeCard {
  id: string;
  keyword: string;
  title: string;
  discipline: Discipline | 'all';
  description: string;
  statText: string;
  color: string;
  apply: (stats: PlayerStats) => void;
}

export interface PlayerStats {
  maxHp: number;
  maxMana: number;
  maxFocus: number;
  maxAmmo: number;
  swordPower: number;
  martialPower: number;
  magicPower: number;
  gunPower: number;
  moveSpeedMult: number;
  wpmCritBonus: number;
  focusSlowScale: number; // lower = slower time
  manaRegen: number;
  focusRegen: number;
  lifesteal: number;
  armor: number;
}

export interface GameSettings {
  inputMode: 'instant' | 'enter';
  typoMode: 'forgiving' | 'strict';
  slowMoEnabled: boolean;
  slowMoStrength: number; // 0.25 .. 0.65
  masterVolume: number; // 0 .. 1
  musicVolume: number; // 0 .. 1
  graphicsQuality: 'high' | 'medium' | 'low';
  cameraDistance: 'close' | 'normal' | 'wide';
  showHints: boolean;
  showActionDock: boolean;
}

export interface HighScoreEntry {
  id: string;
  date: string;
  mode: GameMode;
  score: number;
  wave: number;
  bestWpm: number;
  maxFlow: number;
  rank: string;
  victory: boolean;
}

export interface SaveData {
  settings: GameSettings;
  leaderboard: HighScoreEntry[];
  lifetimeCommands: number;
  lifetimeKills: number;
  lifetimeCombos: number;
  bestWpmEver: number;
  bestScoreEver: number;
  discoveredCombos: string[];
  campaignsWon: number;
  selectedOrigin: HeroOriginId;
  unlockedNodes: string[];
  completedNodes: string[];
}

export interface ProjectedEnemyHUD {
  id: number;
  name: string;
  kind: EnemyKind;
  x: number; // viewport %
  y: number; // viewport %
  visible: boolean;
  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  isTargeted: boolean;
  isTelegraphing: boolean;
  telegraphProgress: number;
  weaknessLabel: string;
  weaknessDiscipline: Discipline;
  statuses: {
    burn: number;
    freeze: number;
    shock: number;
    stun: number;
    vulnerable: number;
  };
  isBoss: boolean;
  stanceColor?: string;
}

export interface FloatingTextHUD {
  id: number;
  text: string;
  subtext?: string;
  x: number; // viewport %
  y: number; // viewport %
  color: string;
  size: 'sm' | 'md' | 'lg';
}

export interface ActionLogEntry {
  id: number;
  text: string;
  discipline: Discipline;
  wpm: number;
  tier: WpmTier;
  status: 'ok' | 'fuzzy' | 'combo' | 'fizzle' | 'system';
  detail?: string;
}

export interface ContextualHint {
  command: string;
  label: string;
  discipline: Discipline;
  urgent?: boolean;
}

export interface GameSnapshot {
  phase: GamePhase;
  mode: GameMode;
  biome: BiomeId;
  biomeName: string;
  actNumber: number;
  wave: number;
  totalWaves: number;
  enemiesRemaining: number;
  hp: number;
  maxHp: number;
  mana: number;
  maxMana: number;
  focus: number;
  maxFocus: number;
  ammo: number;
  maxAmmo: number;
  reloading: boolean;
  overdrive: number; // 0..100
  level: number;
  xp: number;
  xpToNext: number;
  score: number;
  flow: number;
  maxFlow: number;
  lastWpm: number;
  avgWpm: number;
  bestWpm: number;
  lastTier: WpmTier;
  stance: MoveStance;
  weapon: ActiveWeapon;
  isSlowMo: boolean;
  timeScale: number;
  isAirborne: boolean;
  hasShield: boolean;
  shieldAmount: number;
  isIgnitedBlade: boolean;
  isLevitation: boolean;
  targetName: string | null;
  targetWeakness: string | null;
  boss: {
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    shield: number;
    maxShield: number;
    weakness: string;
    stanceName?: string;
    stanceColor?: string;
    isTelegraphing: boolean;
  } | null;
  enemiesHud: ProjectedEnemyHUD[];
  floatingTexts: FloatingTextHUD[];
  actionLog: ActionLogEntry[];
  hints: ContextualHint[];
  banner: { id: number; title: string; subtitle: string; color: string } | null;
  transitionInfo: { act: number; biomeName: string; tagline: string } | null;
  upgradeChoices: UpgradeCard[];
  kills: number;
  combosCount: number;
  commandsTyped: number;
  cleanCommands: number;
  parries: number;
  durationSec: number;
  rank: string;
  fizzleFlash: number; // incremented on typo
  potions: number;
  damageVignette: number; // 0..1
  parryFlash: number; // 0..1
  // Chapter 2: World Map, Character, Story & Live Action Dock clarity
  selectedOrigin: HeroOriginId;
  heroName: string;
  heroTitle: string;
  currentNodeId: string | null;
  currentNodeName: string;
  unlockedNodes: string[];
  completedNodes: string[];
  storyLines: StoryLine[];
  activeAction: {
    id: number;
    word: string;
    label: string;
    discipline: Discipline;
    color: string;
    tier: WpmTier;
  } | null;
  cooldowns: Record<string, number>;
  isParrying: boolean;
  isBlocking: boolean;
  isAimed: boolean;
  showActionDock: boolean;
  // Open-world minimap & seamless zone travel
  worldHeroX?: number;
  worldHeroZ?: number;
  worldHeroYaw?: number;
  openZoneName?: string;
  worldEnemyPositions?: { x: number; z: number }[];
  nextWaypointZ?: number | null;
  nextWaypointLabel?: string | null;
  // Studio RPG Expansion: NPCs, Quests, Economy, Branching Story, Style Rank
  gold?: number;
  virtues?: Record<string, number>;
  styleRank?: string;
  styleTitle?: string;
  questState?: QuestState;
  worldNpcs?: { id: string; name: string; x: number; z: number; hasQuest?: boolean }[];
  nearbyNpc?: { id: NPCId; name: string; role: string; hasShop: boolean; dist: number } | null;
  shopNpcId?: NPCId | null;
  purchasedItems?: Record<string, number>;
  storyChoices?: StoryChoice[];
}
