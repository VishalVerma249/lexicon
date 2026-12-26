import { BiomeId, Discipline, EnemyKind, PlayerStats, WpmTier } from './types';

// ============================================================================
// 1. Gold Economy & Vendor / Blacksmith / Apothecary Upgrades
// ============================================================================

export type ShopNpcId = 'torin' | 'mira' | 'vance';

export interface ShopNpcDef {
  id: ShopNpcId;
  name: string;
  title: string;
  greeting: string;
  accentColor: string;
}

export const SHOP_NPCS: Record<ShopNpcId, ShopNpcDef> = {
  torin: {
    id: 'torin',
    name: 'Torin',
    title: 'Master Blacksmith',
    greeting: 'Bring coin and steel. I forge edges that answer the spoken word.',
    accentColor: '#f59e0b',
  },
  mira: {
    id: 'mira',
    name: 'Mira',
    title: 'Apothecary',
    greeting: 'Draughts for breath, blood, and focus. Silence kills slower than haste.',
    accentColor: '#4ade80',
  },
  vance: {
    id: 'vance',
    name: 'Vance',
    title: 'Archive Scholar',
    greeting: 'A sharper sigil and a swifter quill turn ink into thunder.',
    accentColor: '#c084fc',
  },
};

export interface ShopItemDef {
  id: string;
  keyword: string;
  npcId: ShopNpcId;
  title: string;
  cost: number;
  effectText: string;
  discipline: Discipline | 'all';
  /** Optional potion count granted immediately upon purchase (handled by caller). */
  potionsDelta?: number;
  /** Maximum times this item can be purchased per run (omit for default of 3). */
  maxPurchases?: number;
  apply: (stats: PlayerStats) => void;
}

export const SHOP_ITEMS: ShopItemDef[] = [
  // Blacksmith Torin
  {
    id: 'torin_temper_blade',
    keyword: 'temper',
    npcId: 'torin',
    title: 'Temper Blade',
    cost: 65,
    effectText: '+20% sword damage',
    discipline: 'sword',
    maxPurchases: 3,
    apply: (stats) => {
      stats.swordPower = Number((stats.swordPower + 0.2).toFixed(2));
    },
  },
  {
    id: 'torin_reinforce_gauntlets',
    keyword: 'gauntlets',
    npcId: 'torin',
    title: 'Reinforce Gauntlets',
    cost: 65,
    effectText: '+22% martial damage',
    discipline: 'martial',
    maxPurchases: 3,
    apply: (stats) => {
      stats.martialPower = Number((stats.martialPower + 0.22).toFixed(2));
    },
  },
  {
    id: 'torin_silver_rifling',
    keyword: 'rifling',
    npcId: 'torin',
    title: 'Silver Rifling',
    cost: 70,
    effectText: '+22% gun damage',
    discipline: 'gun',
    maxPurchases: 3,
    apply: (stats) => {
      stats.gunPower = Number((stats.gunPower + 0.22).toFixed(2));
    },
  },
  {
    id: 'torin_plate_armor',
    keyword: 'plate',
    npcId: 'torin',
    title: 'Plate Armor',
    cost: 80,
    effectText: '+10% armor mitigation',
    discipline: 'utility',
    maxPurchases: 3,
    apply: (stats) => {
      stats.armor = Math.min(0.65, Number((stats.armor + 0.1).toFixed(2)));
    },
  },

  // Apothecary Mira
  {
    id: 'mira_crimson_elixir',
    keyword: 'elixir',
    npcId: 'mira',
    title: 'Crimson Elixir',
    cost: 40,
    effectText: '+1 healing potion',
    discipline: 'utility',
    potionsDelta: 1,
    maxPurchases: 9,
    apply: () => {
      // Inventory potion count lives outside PlayerStats; caller applies potionsDelta.
    },
  },
  {
    id: 'mira_mana_draft',
    keyword: 'draft',
    npcId: 'mira',
    title: 'Mana Draft',
    cost: 55,
    effectText: '+25 max mana',
    discipline: 'magic',
    maxPurchases: 4,
    apply: (stats) => {
      stats.maxMana += 25;
    },
  },
  {
    id: 'mira_focus_tea',
    keyword: 'tea',
    npcId: 'mira',
    title: 'Focus Tea',
    cost: 55,
    effectText: '+20% focus regen',
    discipline: 'utility',
    maxPurchases: 3,
    apply: (stats) => {
      stats.focusRegen = Number((stats.focusRegen * 1.2).toFixed(2));
    },
  },
  {
    id: 'mira_vitality_tonic',
    keyword: 'tonic',
    npcId: 'mira',
    title: 'Vitality Tonic',
    cost: 60,
    effectText: '+30 max HP',
    discipline: 'utility',
    maxPurchases: 4,
    apply: (stats) => {
      stats.maxHp += 30;
    },
  },

  // Scholar Vance
  {
    id: 'vance_arcane_sigil',
    keyword: 'sigil',
    npcId: 'vance',
    title: 'Arcane Sigil',
    cost: 70,
    effectText: '+22% magic damage',
    discipline: 'magic',
    maxPurchases: 3,
    apply: (stats) => {
      stats.magicPower = Number((stats.magicPower + 0.22).toFixed(2));
    },
  },
  {
    id: 'vance_quick_quill',
    keyword: 'quill',
    npcId: 'vance',
    title: 'Quick-Quill Scroll',
    cost: 85,
    effectText: '+20% WPM crit bonus',
    discipline: 'all',
    maxPurchases: 3,
    apply: (stats) => {
      stats.wpmCritBonus = Number((stats.wpmCritBonus + 0.2).toFixed(2));
    },
  },
];

export const GOLD_CONFIG = {
  baseKillGold: {
    stalker: 14,
    golem: 24,
    wisp: 18,
    acolyte: 26,
    boss_warden: 120,
    boss_weaver: 160,
    boss_sovereign: 250,
  } satisfies Record<EnemyKind, number>,
  waveClearBonus: 25,
  parryBonus: 6,
  staggerBreakBonus: 8,
} as const;

export function getShopItemsByNpc(npcId: ShopNpcId): ShopItemDef[] {
  return SHOP_ITEMS.filter((item) => item.npcId === npcId);
}

export function findShopItemByKeyword(
  rawKeyword: string,
  npcId?: ShopNpcId,
): ShopItemDef | undefined {
  const normalized = rawKeyword.trim().toLowerCase();
  if (!normalized) return undefined;
  return SHOP_ITEMS.find(
    (item) =>
      (npcId === undefined || item.npcId === npcId) &&
      item.keyword.toLowerCase() === normalized,
  );
}

export function getShopItemCost(item: ShopItemDef, purchasedCount: number): number {
  const scale = 1 + Math.max(0, purchasedCount) * 0.25;
  return Math.round((item.cost * scale) / 5) * 5;
}

export function canPurchaseShopItem(
  item: ShopItemDef,
  gold: number,
  purchasedCount = 0,
): { ok: boolean; cost: number; reason?: 'maxed' | 'insufficient_gold' } {
  const limit = item.maxPurchases ?? 3;
  const cost = getShopItemCost(item, purchasedCount);
  if (purchasedCount >= limit) {
    return { ok: false, cost, reason: 'maxed' };
  }
  if (gold < cost) {
    return { ok: false, cost, reason: 'insufficient_gold' };
  }
  return { ok: true, cost };
}

export function applyShopItem(
  item: ShopItemDef,
  stats: PlayerStats,
): { potionsDelta: number } {
  item.apply(stats);
  return { potionsDelta: item.potionsDelta ?? 0 };
}

export function computeKillGoldReward(
  kind: EnemyKind,
  styleRank: StyleRank,
  virtueGoldMult = 1,
): number {
  const base = GOLD_CONFIG.baseKillGold[kind];
  return Math.max(1, Math.round(base * styleRank.goldMult * virtueGoldMult));
}

// ============================================================================
// 2. Enemy Posture / Stagger Break System
// ============================================================================

export const POSTURE_CONFIG = {
  staggerDurationSec: 3.2,
  finisherDamageMult: 1.8,
  regenDelaySec: 2.2,
  regenPerSec: 14,
  weaknessMatchMult: 1.4,
  perfectParryBonus: 36,
  maxPostureByKind: {
    stalker: 55,
    golem: 95,
    wisp: 45,
    acolyte: 70,
    boss_warden: 170,
    boss_weaver: 155,
    boss_sovereign: 210,
  } satisfies Record<EnemyKind, number>,
  /** Base posture damage dealt by signature commands and stance breakers. */
  commandPosture: {
    palm: 28,
    kick: 32,
    roundhouse: 38,
    uppercut: 42,
    cleave: 30,
    parry: 48,
    snipe: 34,
    slash: 12,
    thrust: 16,
    punch: 14,
    fireball: 18,
    freeze: 14,
    lightning: 20,
    meteor: 45,
    shoot: 10,
  } as Readonly<Record<string, number>>,
  /** Fallback posture damage by discipline when command is not listed above. */
  disciplineFallback: {
    move: 0,
    sword: 12,
    martial: 22,
    magic: 14,
    gun: 10,
    utility: 0,
  } satisfies Record<Discipline, number>,
  tierMult: {
    standard: 1.0,
    swift: 1.15,
    mastered: 1.35,
    legendary: 1.6,
  } satisfies Record<WpmTier, number>,
} as const;

export interface PostureDamageInput {
  commandId: string;
  discipline: Discipline;
  enemyKind: EnemyKind;
  currentPosture: number;
  maxPosture?: number;
  wpmTier?: WpmTier;
  isWeaknessMatch?: boolean;
  isEnemyTelegraphing?: boolean;
  isAlreadyStaggered?: boolean;
  postureMult?: number;
}

export interface PostureDamageResult {
  postureDamage: number;
  newPosture: number;
  maxPosture: number;
  /** True on the exact hit that breaks enemy stance into STAGGERED. */
  triggeredStagger: boolean;
  isStaggered: boolean;
  staggerDurationSec: number;
  /** Damage multiplier to apply (1.8x during STAGGERED vulnerability window). */
  damageMult: number;
}

export function getMaxPosture(enemyKind: EnemyKind): number {
  return POSTURE_CONFIG.maxPostureByKind[enemyKind];
}

export function computePostureDamage(input: PostureDamageInput): PostureDamageResult {
  const maxPosture = input.maxPosture ?? getMaxPosture(input.enemyKind);
  const clampedCurrent = Math.max(0, Math.min(maxPosture, input.currentPosture));

  if (input.isAlreadyStaggered) {
    return {
      postureDamage: 0,
      newPosture: maxPosture,
      maxPosture,
      triggeredStagger: false,
      isStaggered: true,
      staggerDurationSec: POSTURE_CONFIG.staggerDurationSec,
      damageMult: POSTURE_CONFIG.finisherDamageMult,
    };
  }

  const key = input.commandId.trim().toLowerCase();
  const base =
    POSTURE_CONFIG.commandPosture[key] ??
    POSTURE_CONFIG.disciplineFallback[input.discipline] ??
    0;

  const tierFactor = input.wpmTier ? POSTURE_CONFIG.tierMult[input.wpmTier] : 1;
  const weaknessFactor = input.isWeaknessMatch ? POSTURE_CONFIG.weaknessMatchMult : 1;
  const counterFactor =
    input.isEnemyTelegraphing && (key === 'parry' || key === 'palm' || key === 'uppercut')
      ? 1.35
      : 1;
  const externalFactor = input.postureMult ?? 1;

  const parryBonus =
    key === 'parry' && input.isEnemyTelegraphing ? POSTURE_CONFIG.perfectParryBonus : 0;

  const postureDamage = Math.round(
    (base * tierFactor * weaknessFactor * counterFactor + parryBonus) * externalFactor,
  );
  const newPosture = Math.min(maxPosture, clampedCurrent + postureDamage);
  const triggeredStagger = postureDamage > 0 && newPosture >= maxPosture;

  return {
    postureDamage,
    newPosture,
    maxPosture,
    triggeredStagger,
    isStaggered: triggeredStagger,
    staggerDurationSec: triggeredStagger ? POSTURE_CONFIG.staggerDurationSec : 0,
    damageMult: triggeredStagger ? POSTURE_CONFIG.finisherDamageMult : 1,
  };
}

export function tickPostureRegen(
  currentPosture: number,
  timeSinceLastHitSec: number,
  deltaSec: number,
  isStaggered: boolean,
): number {
  if (isStaggered || currentPosture <= 0 || timeSinceLastHitSec < POSTURE_CONFIG.regenDelaySec) {
    return Math.max(0, currentPosture);
  }
  return Math.max(0, currentPosture - POSTURE_CONFIG.regenPerSec * Math.max(0, deltaSec));
}

// ============================================================================
// 3. Combo Flow Style Ranks
// ============================================================================

export type StyleRankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'S+';

export interface StyleRank {
  id: StyleRankId;
  title: string;
  label: string;
  minRating: number;
  color: string;
  glowColor: string;
  scoreMult: number;
  goldMult: number;
  regenMult: number;
  postureMult: number;
}

/** Ordered from highest to lowest for threshold lookup. */
export const STYLE_RANKS: readonly StyleRank[] = [
  {
    id: 'S+',
    title: 'Lexicon Sovereign',
    label: 'S+ — Lexicon Sovereign',
    minRating: 115,
    color: '#fde047',
    glowColor: 'rgba(253, 224, 71, 0.55)',
    scoreMult: 2.25,
    goldMult: 1.85,
    regenMult: 1.5,
    postureMult: 1.35,
  },
  {
    id: 'S',
    title: 'Archmage',
    label: 'S — Archmage',
    minRating: 88,
    color: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.45)',
    scoreMult: 1.8,
    goldMult: 1.55,
    regenMult: 1.38,
    postureMult: 1.25,
  },
  {
    id: 'A',
    title: 'Spellblade',
    label: 'A — Spellblade',
    minRating: 64,
    color: '#fb923c',
    glowColor: 'rgba(251, 146, 60, 0.4)',
    scoreMult: 1.5,
    goldMult: 1.35,
    regenMult: 1.25,
    postureMult: 1.18,
  },
  {
    id: 'B',
    title: 'Scribe',
    label: 'B — Scribe',
    minRating: 42,
    color: '#5eead4',
    glowColor: 'rgba(94, 234, 212, 0.35)',
    scoreMult: 1.25,
    goldMult: 1.2,
    regenMult: 1.16,
    postureMult: 1.1,
  },
  {
    id: 'C',
    title: 'Apprentice',
    label: 'C — Apprentice',
    minRating: 22,
    color: '#93c5fd',
    glowColor: 'rgba(147, 197, 253, 0.3)',
    scoreMult: 1.1,
    goldMult: 1.1,
    regenMult: 1.08,
    postureMult: 1.05,
  },
  {
    id: 'D',
    title: 'Silent',
    label: 'D — Silent',
    minRating: 0,
    color: '#94a3b8',
    glowColor: 'rgba(148, 163, 184, 0.2)',
    scoreMult: 1.0,
    goldMult: 1.0,
    regenMult: 1.0,
    postureMult: 1.0,
  },
];

export function computeStyleRating(
  flow: number,
  avgWpm: number,
  cleanStreak: number,
): number {
  const flowPts = Math.max(0, flow) * 2.2;
  const wpmPts = Math.max(0, avgWpm - 20) * 0.65;
  const streakPts = Math.min(25, Math.max(0, cleanStreak)) * 1.4;
  return Math.round(flowPts + wpmPts + streakPts);
}

export function getStyleRank(
  flow: number,
  avgWpm: number,
  cleanStreak: number,
): StyleRank {
  const rating = computeStyleRating(flow, avgWpm, cleanStreak);
  for (const rank of STYLE_RANKS) {
    if (rating >= rank.minRating) {
      return rank;
    }
  }
  return STYLE_RANKS[STYLE_RANKS.length - 1];
}

// ============================================================================
// 4. Fast-Travel Waystone Definitions
// ============================================================================

export type WaystoneId = 'oakhaven' | 'courtyard' | 'grove' | 'citadel';

export interface WaystoneUnlockContext {
  completedNodes?: readonly string[];
  unlockedNodes?: readonly string[];
  actNumber?: number;
  discoveredWaystones?: readonly WaystoneId[];
}

export interface WaystoneDef {
  id: WaystoneId;
  keyword: string;
  name: string;
  biome: BiomeId;
  actNumber: number;
  worldX: number;
  worldZ: number;
  cost: number;
  accentColor: string;
  description: string;
  unlockRule: string;
  requiredNodeId?: string;
  requiredAct?: number;
  isUnlocked: (ctx: WaystoneUnlockContext) => boolean;
}

export const WAYSTONES: readonly WaystoneDef[] = [
  {
    id: 'oakhaven',
    keyword: 'oakhaven',
    name: 'Oakhaven Square',
    biome: 'valdoria',
    actNumber: 1,
    worldX: 0,
    worldZ: 24,
    cost: 0,
    accentColor: '#fcd34d',
    description: 'Sanctuary town where Torin, Mira, and Vance tend the hearth.',
    unlockRule: 'Unlocked by default',
    isUnlocked: () => true,
  },
  {
    id: 'courtyard',
    keyword: 'courtyard',
    name: 'Shattered Courtyard',
    biome: 'valdoria',
    actNumber: 1,
    worldX: 0,
    worldZ: -20,
    cost: 10,
    accentColor: '#f5c76b',
    description: 'Mute bell-stones marking the first seal of Valdoria.',
    unlockRule: 'Unlocked after entering the Courtyard or Act I start',
    requiredNodeId: 'act1_courtyard',
    requiredAct: 1,
    isUnlocked: (ctx) =>
      Boolean(
        ctx.discoveredWaystones?.includes('courtyard') ||
          ctx.unlockedNodes?.includes('act1_courtyard') ||
          ctx.completedNodes?.includes('act1_courtyard') ||
          (ctx.actNumber ?? 1) >= 1,
      ),
  },
  {
    id: 'grove',
    keyword: 'grove',
    name: 'Whispering Grove',
    biome: 'grove',
    actNumber: 2,
    worldX: 0,
    worldZ: -110,
    cost: 35,
    accentColor: '#4ade80',
    description: 'Lantern-lit roots beside the Mirror River, humming with stormlight.',
    unlockRule: 'Defeat Varnok (act1_warden) or reach Act II',
    requiredNodeId: 'act1_warden',
    requiredAct: 2,
    isUnlocked: (ctx) =>
      Boolean(
        ctx.discoveredWaystones?.includes('grove') ||
          ctx.completedNodes?.includes('act1_warden') ||
          ctx.unlockedNodes?.includes('act2_path') ||
          (ctx.actNumber ?? 1) >= 2,
      ),
  },
  {
    id: 'citadel',
    keyword: 'citadel',
    name: 'Ashen Citadel',
    biome: 'citadel',
    actNumber: 3,
    worldX: 0,
    worldZ: -210,
    cost: 65,
    accentColor: '#fb7185',
    description: 'Black glass battlements beneath the eclipsed throne of Malakor.',
    unlockRule: 'Defeat Sylvara (act2_weaver) or reach Act III',
    requiredNodeId: 'act2_weaver',
    requiredAct: 3,
    isUnlocked: (ctx) =>
      Boolean(
        ctx.discoveredWaystones?.includes('citadel') ||
          ctx.completedNodes?.includes('act2_weaver') ||
          ctx.unlockedNodes?.includes('act3_bridge') ||
          (ctx.actNumber ?? 1) >= 3,
      ),
  },
];

export function getWaystoneById(id: WaystoneId): WaystoneDef {
  return WAYSTONES.find((w) => w.id === id) ?? WAYSTONES[0];
}

export function findWaystoneByKeyword(rawKeyword: string): WaystoneDef | undefined {
  const normalized = rawKeyword.trim().toLowerCase();
  if (!normalized) return undefined;
  return WAYSTONES.find(
    (w) => w.keyword === normalized || w.id === normalized,
  );
}

export function canTravelToWaystone(
  waystone: WaystoneDef,
  ctx: WaystoneUnlockContext,
  gold: number,
  currentWaystoneId?: WaystoneId,
): { ok: boolean; reason?: 'already_here' | 'locked' | 'insufficient_gold' } {
  if (currentWaystoneId === waystone.id) {
    return { ok: false, reason: 'already_here' };
  }
  if (!waystone.isUnlocked(ctx)) {
    return { ok: false, reason: 'locked' };
  }
  if (gold < waystone.cost) {
    return { ok: false, reason: 'insufficient_gold' };
  }
  return { ok: true };
}

// ============================================================================
// 5. Reputation / Virtue Traits
// ============================================================================

export type VirtueId = 'courage' | 'wisdom' | 'mercy' | 'defiance';

export type VirtueState = Record<VirtueId, number>;

export interface VirtueBuff {
  critChanceBonus: number;
  manaRegenMult: number;
  focusRegenMult: number;
  potionHealMult: number;
  armorBonus: number;
  staggerDamageMult: number;
  goldMult: number;
  lowHpDamageMult: number;
}

export interface VirtueDef {
  id: VirtueId;
  name: string;
  title: string;
  color: string;
  description: string;
  buffSummary: string;
  pointsPerRank: number;
  maxRank: number;
  getBuffForRank: (rank: number) => Partial<VirtueBuff>;
}

export const VIRTUES: Record<VirtueId, VirtueDef> = {
  courage: {
    id: 'courage',
    name: 'Courage',
    title: 'Heart of the Vanguard',
    color: '#fbbf24',
    description: 'Stood fast before blades and terror when others knelt.',
    buffSummary: '+5% crit chance & +6% posture break per rank',
    pointsPerRank: 2,
    maxRank: 5,
    getBuffForRank: (rank) => ({
      critChanceBonus: Number((rank * 0.05).toFixed(2)),
      staggerDamageMult: Number((1 + rank * 0.06).toFixed(2)),
    }),
  },
  wisdom: {
    id: 'wisdom',
    name: 'Wisdom',
    title: 'Voice of the Archive',
    color: '#a78bfa',
    description: 'Sought truth, restraint, and hidden grammar beneath the conflict.',
    buffSummary: '+10% mana regen & +6% focus regen per rank',
    pointsPerRank: 2,
    maxRank: 5,
    getBuffForRank: (rank) => ({
      manaRegenMult: Number((1 + rank * 0.1).toFixed(2)),
      focusRegenMult: Number((1 + rank * 0.06).toFixed(2)),
    }),
  },
  mercy: {
    id: 'mercy',
    name: 'Mercy',
    title: 'Keeper of the Lantern',
    color: '#4ade80',
    description: 'Spared the broken and sheltered the frightened along the road.',
    buffSummary: '+15% potion healing & +4% armor per rank',
    pointsPerRank: 2,
    maxRank: 5,
    getBuffForRank: (rank) => ({
      potionHealMult: Number((1 + rank * 0.15).toFixed(2)),
      armorBonus: Number((rank * 0.04).toFixed(2)),
    }),
  },
  defiance: {
    id: 'defiance',
    name: 'Defiance',
    title: 'Breaker of Silence',
    color: '#fb7185',
    description: 'Met tyrants eye to eye and answered chains with fire.',
    buffSummary: '+10% damage below 40% HP & +8% gold gain per rank',
    pointsPerRank: 2,
    maxRank: 5,
    getBuffForRank: (rank) => ({
      lowHpDamageMult: Number((1 + rank * 0.1).toFixed(2)),
      goldMult: Number((1 + rank * 0.08).toFixed(2)),
    }),
  },
};

export interface VirtueChoiceOption {
  id: string;
  keyword: string;
  label: string;
  virtue: VirtueId;
  delta: number;
  responseLine: string;
}

/** Sample branching choice definitions ready to wire into story beats. */
export const VIRTUE_CHOICE_PRESETS: Record<string, VirtueChoiceOption[]> = {
  gatehouse_echo: [
    {
      id: 'rally_watch',
      keyword: 'rally',
      label: 'Swear to hold the gatehouse',
      virtue: 'courage',
      delta: 2,
      responseLine: 'Your oath rings across the cracked stone like a waking bell.',
    },
    {
      id: 'study_wards',
      keyword: 'study',
      label: 'Trace the fallen sentinel’s rune notes',
      virtue: 'wisdom',
      delta: 2,
      responseLine: 'Lines of silver ink bloom in your memory — mana flows cleaner.',
    },
  ],
  grove_spirit: [
    {
      id: 'mend_roots',
      keyword: 'mend',
      label: 'Bind the wounded lantern-roots',
      virtue: 'mercy',
      delta: 2,
      responseLine: 'Warm emerald sap steadies your pulse and blesses your flasks.',
    },
    {
      id: 'challenge_storm',
      keyword: 'defy',
      label: 'Dare the Storm Weaver to answer',
      virtue: 'defiance',
      delta: 2,
      responseLine: 'Thunder rolls low in approval. The sky knows you will not bow.',
    },
  ],
};

export function createEmptyVirtues(): VirtueState {
  return { courage: 0, wisdom: 0, mercy: 0, defiance: 0 };
}

export function addVirtuePoints(
  state: VirtueState,
  virtue: VirtueId,
  delta: number,
): VirtueState {
  return {
    ...state,
    [virtue]: Math.max(0, state[virtue] + delta),
  };
}

export function getVirtueRank(state: VirtueState, virtue: VirtueId): number {
  const def = VIRTUES[virtue];
  return Math.min(def.maxRank, Math.floor(Math.max(0, state[virtue]) / def.pointsPerRank));
}

export function getDominantVirtue(state: VirtueState): VirtueId | null {
  const ids: VirtueId[] = ['courage', 'wisdom', 'mercy', 'defiance'];
  let best: VirtueId | null = null;
  let bestScore = 0;
  for (const id of ids) {
    if (state[id] > bestScore) {
      bestScore = state[id];
      best = id;
    }
  }
  return best;
}

export function getAggregateVirtueBuffs(state: VirtueState): VirtueBuff {
  const total: VirtueBuff = {
    critChanceBonus: 0,
    manaRegenMult: 1,
    focusRegenMult: 1,
    potionHealMult: 1,
    armorBonus: 0,
    staggerDamageMult: 1,
    goldMult: 1,
    lowHpDamageMult: 1,
  };

  for (const id of ['courage', 'wisdom', 'mercy', 'defiance'] as VirtueId[]) {
    const rank = getVirtueRank(state, id);
    if (rank <= 0) continue;
    const partial = VIRTUES[id].getBuffForRank(rank);
    if (partial.critChanceBonus) total.critChanceBonus += partial.critChanceBonus;
    if (partial.armorBonus) total.armorBonus += partial.armorBonus;
    if (partial.manaRegenMult) total.manaRegenMult *= partial.manaRegenMult;
    if (partial.focusRegenMult) total.focusRegenMult *= partial.focusRegenMult;
    if (partial.potionHealMult) total.potionHealMult *= partial.potionHealMult;
    if (partial.staggerDamageMult) total.staggerDamageMult *= partial.staggerDamageMult;
    if (partial.goldMult) total.goldMult *= partial.goldMult;
    if (partial.lowHpDamageMult) total.lowHpDamageMult *= partial.lowHpDamageMult;
  }

  return {
    critChanceBonus: Number(total.critChanceBonus.toFixed(2)),
    manaRegenMult: Number(total.manaRegenMult.toFixed(2)),
    focusRegenMult: Number(total.focusRegenMult.toFixed(2)),
    potionHealMult: Number(total.potionHealMult.toFixed(2)),
    armorBonus: Number(Math.min(0.25, total.armorBonus).toFixed(2)),
    staggerDamageMult: Number(total.staggerDamageMult.toFixed(2)),
    goldMult: Number(total.goldMult.toFixed(2)),
    lowHpDamageMult: Number(total.lowHpDamageMult.toFixed(2)),
  };
}
