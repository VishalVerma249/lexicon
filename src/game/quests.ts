export type QuestCategory = 'main' | 'side';

export type QuestStatus = 'locked' | 'available' | 'active' | 'completed';

export type QuestEventType =
  | 'talk_npc'
  | 'kill_enemy'
  | 'enter_zone'
  | 'sword_strike'
  | 'forge_weapon'
  | 'use_heal'
  | 'combo'
  | 'parry';

export interface QuestReward {
  xp: number;
  gold: number;
  bonusText?: string;
}

export interface QuestObjectiveRule {
  eventType: QuestEventType;
  /** Optional substring/token matcher for string event payloads (npc id, enemy kind, zone id). */
  match?: string | string[];
  /** If true, this single event immediately finishes the quest (e.g. alternate completion path). */
  completesQuest?: boolean;
}

export interface QuestDef {
  id: string;
  category: QuestCategory;
  order: number;
  title: string;
  /** Ultra-concise objective line for the compact HUD tracker. */
  objective: string;
  /** Richer fantasy description for the Quest Journal. */
  description: string;
  region: string;
  target: number;
  reward: QuestReward;
  /** Optional suggested command chip to nudge typing-RPG players. */
  commandHint?: string;
  /** Optional NPC id associated with this quest. */
  npcId?: string;
  /** Optional prerequisite quest id (used to unlock main-story chain sequentially). */
  prerequisiteId?: string;
  /** Quest IDs automatically set to 'active' when this quest completes. */
  unlocksOnComplete?: string[];
  /** Zone entry that promotes an 'available' quest into 'active' (for side quests discovered in new zones). */
  activateOnZone?: string[];
  /** Matching rules used by advanceQuestEvent(). */
  rules: QuestObjectiveRule[];
}

export interface QuestProgress {
  questId: string;
  status: QuestStatus;
  progress: number;
  target: number;
  completedAt?: number;
}

export type QuestState = Record<string, QuestProgress>;

export interface AdvanceQuestResult {
  next: QuestState;
  completedQuests: QuestDef[];
}

export const MAIN_QUESTS: QuestDef[] = [
  {
    id: 'mq_speak_seris',
    category: 'main',
    order: 1,
    title: 'Oath of Oakhaven',
    objective: 'Speak to Elder Seris in Oakhaven Village',
    description:
      'Silence creeps down from the northern citadel. Seek Elder Seris beside the hearthstone of Oakhaven Village to receive your first spoken vow.',
    region: 'Oakhaven Village',
    target: 1,
    reward: { xp: 80, gold: 30, bonusText: 'Opens Valdoria Road' },
    commandHint: 'talk seris',
    npcId: 'seris',
    unlocksOnComplete: ['mq_clear_courtyard'],
    rules: [
      {
        eventType: 'talk_npc',
        match: ['seris', 'elder'],
        completesQuest: true,
      },
    ],
  },
  {
    id: 'mq_clear_courtyard',
    category: 'main',
    order: 2,
    title: 'Break the Courtyard',
    objective: 'Defend Valdoria Courtyard (defeat 2 Stalkers)',
    description:
      "Walk King's Road into the Shattered Courtyard of Valdoria City and banish the Shade Stalkers prowling beneath its mute bells.",
    region: 'Valdoria City',
    target: 2,
    reward: { xp: 140, gold: 60 },
    commandHint: 'slash',
    prerequisiteId: 'mq_speak_seris',
    unlocksOnComplete: ['mq_defeat_warden'],
    rules: [
      {
        eventType: 'kill_enemy',
        match: ['stalker'],
      },
    ],
  },
  {
    id: 'mq_defeat_warden',
    category: 'main',
    order: 3,
    title: 'Shatter the Anvil',
    objective: 'Topple Varnok, The Iron Warden',
    description:
      'Varnok guards the eastern gate with furnace-forged armor and a bell-metal axe. Freeze his stride or parry his red wind-up to bring him low.',
    region: 'Valdoria City',
    target: 1,
    reward: { xp: 240, gold: 120, bonusText: 'Act I Seal' },
    commandHint: 'parry',
    prerequisiteId: 'mq_clear_courtyard',
    unlocksOnComplete: ['mq_reach_grove'],
    rules: [
      {
        eventType: 'kill_enemy',
        match: ['boss_warden', 'warden', 'varnok'],
        completesQuest: true,
      },
    ],
  },
  {
    id: 'mq_reach_grove',
    category: 'main',
    order: 4,
    title: 'Beyond the Mirror River',
    objective: 'Cross Mirror River Bridge into Whispering Grove',
    description:
      'With the Iron Warden fallen, push north across the Mirror River Bridge and step beneath the bioluminescent boughs of Whispering Grove.',
    region: 'Mirror River Bridge',
    target: 1,
    reward: { xp: 160, gold: 75 },
    commandHint: 'run',
    prerequisiteId: 'mq_defeat_warden',
    unlocksOnComplete: ['mq_defeat_weaver'],
    rules: [
      {
        eventType: 'enter_zone',
        match: ['grove', 'whispering'],
        completesQuest: true,
      },
    ],
  },
  {
    id: 'mq_defeat_weaver',
    category: 'main',
    order: 5,
    title: 'Silence the Storm',
    objective: 'Silence Sylvara, The Storm Weaver',
    description:
      'Floating above emerald spires, Sylvara weaves thunder into glass bolts. Aim carefully, break her poise, and claim the second seal.',
    region: 'Whispering Grove',
    target: 1,
    reward: { xp: 340, gold: 180, bonusText: 'Act II Seal' },
    commandHint: 'snipe',
    prerequisiteId: 'mq_reach_grove',
    unlocksOnComplete: ['mq_defeat_sovereign'],
    rules: [
      {
        eventType: 'kill_enemy',
        match: ['boss_weaver', 'weaver', 'sylvara'],
        completesQuest: true,
      },
    ],
  },
  {
    id: 'mq_defeat_sovereign',
    category: 'main',
    order: 6,
    title: 'Crown of the Lexicon',
    objective: 'Vanquish Malakor upon the Obsidian Throne',
    description:
      'Cross the Ashen Causeway into the volcanic sanctum of the Ashen Citadel. Read Malakor’s shifting stance and reclaim every silenced voice.',
    region: 'Ashen Citadel',
    target: 1,
    reward: { xp: 600, gold: 350, bonusText: 'Crown of the Lexicon' },
    commandHint: 'overdrive',
    prerequisiteId: 'mq_defeat_weaver',
    rules: [
      {
        eventType: 'kill_enemy',
        match: ['boss_sovereign', 'sovereign', 'malakor'],
        completesQuest: true,
      },
    ],
  },
];

export const SIDE_QUESTS: QuestDef[] = [
  {
    id: 'sq_torin_forge',
    category: 'side',
    order: 1,
    title: 'Embers of the Forge',
    objective: 'Visit Torin or cast 5 sword strikes',
    description:
      'Blacksmith Torin keeps his anvil glowing in Oakhaven Village. Temper your steel at his forge — or prove your edge with five swift sword strikes.',
    region: 'Oakhaven Village',
    target: 5,
    reward: { xp: 100, gold: 55, bonusText: 'Tempered Edge' },
    commandHint: 'slash',
    npcId: 'torin',
    rules: [
      {
        eventType: 'talk_npc',
        match: ['torin', 'blacksmith', 'smith'],
        completesQuest: true,
      },
      {
        eventType: 'forge_weapon',
        completesQuest: true,
      },
      {
        eventType: 'sword_strike',
      },
    ],
  },
  {
    id: 'sq_mira_herbs',
    category: 'side',
    order: 2,
    title: "Mira's Crimson Tonic",
    objective: 'Check Mira or use 1 potion / heal',
    description:
      'Apothecary Mira fears the roads ahead are stained with shadow. Speak with her about her tonic request, or test a healing draught or spell in battle.',
    region: 'Oakhaven Village',
    target: 1,
    reward: { xp: 85, gold: 45, bonusText: '+1 Tonic Note' },
    commandHint: 'heal',
    npcId: 'mira',
    rules: [
      {
        eventType: 'talk_npc',
        match: ['mira', 'apothecary'],
        completesQuest: true,
      },
      {
        eventType: 'use_heal',
        completesQuest: true,
      },
    ],
  },
  {
    id: 'sq_combo_scribe',
    category: 'side',
    order: 3,
    title: 'Grammar of War',
    objective: 'Unleash 3 Synergy Combos',
    description:
      'Weave disciplines together: chain freeze→kick, ignite→slash, or aim→snipe three times to master the spoken rhythm of battle.',
    region: 'Any Region',
    target: 3,
    reward: { xp: 175, gold: 95, bonusText: 'Combo Mastery' },
    commandHint: 'freeze',
    rules: [
      {
        eventType: 'combo',
      },
    ],
  },
  {
    id: 'sq_iron_parry',
    category: 'side',
    order: 4,
    title: 'Mirror of Steel',
    objective: 'Land 2 Perfect Parries on red telegraphs',
    description:
      'Wait for a foe’s crimson danger telegraph to close in, then speak "parry" at the exact instant to shatter their guard and stun them.',
    region: 'Any Region',
    target: 2,
    reward: { xp: 165, gold: 90, bonusText: 'Iron Reflex' },
    commandHint: 'parry',
    rules: [
      {
        eventType: 'parry',
      },
    ],
  },
  {
    id: 'sq_grove_oracle',
    category: 'side',
    order: 5,
    title: 'Roots That Listen',
    objective: 'Speak with Oracle Elowen in Whispering Grove',
    description:
      'Sylvan Oracle Elowen tends the lantern-roots inside Whispering Grove. Hear her counsel before ascending against the Storm Weaver.',
    region: 'Whispering Grove',
    target: 1,
    reward: { xp: 150, gold: 80, bonusText: 'Grove Blessing' },
    commandHint: 'talk elowen',
    npcId: 'elowen',
    activateOnZone: ['bridge1', 'grove'],
    rules: [
      {
        eventType: 'talk_npc',
        match: ['elowen', 'oracle'],
        completesQuest: true,
      },
    ],
  },
  {
    id: 'sq_citadel_scholar',
    category: 'side',
    order: 6,
    title: 'Ashes of the Archive',
    objective: 'Consult Scholar Vance at Ashen Citadel gates',
    description:
      'Exiled from the obsidian halls, Outcast Scholar Vance waits near the Ashen Causeway with forbidden notes on Malakor’s shifting aura.',
    region: 'Ashen Causeway',
    target: 1,
    reward: { xp: 190, gold: 110, bonusText: 'Sovereign Lore' },
    commandHint: 'talk vance',
    npcId: 'vance',
    activateOnZone: ['bridge2', 'citadel'],
    rules: [
      {
        eventType: 'talk_npc',
        match: ['vance', 'scholar'],
        completesQuest: true,
      },
    ],
  },
];

export const ALL_QUESTS: QuestDef[] = [...MAIN_QUESTS, ...SIDE_QUESTS];

const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(
  ALL_QUESTS.map((q) => [q.id, q])
);

export function getQuestDef(questId: string): QuestDef | undefined {
  return QUEST_BY_ID[questId];
}

export function createInitialQuestState(): QuestState {
  const state: QuestState = {};
  for (const q of MAIN_QUESTS) {
    state[q.id] = {
      questId: q.id,
      status: q.order === 1 ? 'active' : 'locked',
      progress: 0,
      target: q.target,
    };
  }
  for (const q of SIDE_QUESTS) {
    // Early village & combat side quests are immediately active; later zone NPC quests stay 'available'
    // until discovered in their zone (and can still be completed immediately on direct NPC conversation).
    const startAvailableOnly = Boolean(q.activateOnZone && q.activateOnZone.length > 0);
    state[q.id] = {
      questId: q.id,
      status: startAvailableOnly ? 'available' : 'active',
      progress: 0,
      target: q.target,
    };
  }
  return state;
}

function matchesRuleValue(match: string | string[] | undefined, value?: string | number): boolean {
  if (!match) return true;
  if (value === undefined || value === null) return false;
  const normalized = String(value).trim().toLowerCase();
  if (!normalized) return false;
  const patterns = Array.isArray(match) ? match : [match];
  return patterns.some((p) => {
    const token = p.toLowerCase();
    return normalized === token || normalized.includes(token);
  });
}

function incrementAmount(value?: string | number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return Math.floor(value);
  }
  return 1;
}

/**
 * Pure, immutable quest progression helper.
 * Call from the game engine whenever an NPC talk, enemy kill, zone entry, sword strike,
 * forge visit, heal/potion use, synergy combo, or perfect parry occurs.
 */
export function advanceQuestEvent(
  state: QuestState,
  eventType: QuestEventType,
  value?: string | number
): AdvanceQuestResult {
  let changed = false;
  let next: QuestState = state;
  const completedQuests: QuestDef[] = [];

  const ensureCopy = () => {
    if (!changed) {
      next = { ...state };
      changed = true;
    }
  };

  for (const quest of ALL_QUESTS) {
    const entry = next[quest.id];
    if (!entry || entry.status === 'completed') continue;

    // Auto-activate zone-gated side quests when entering their region
    if (
      eventType === 'enter_zone' &&
      entry.status === 'available' &&
      quest.activateOnZone &&
      matchesRuleValue(quest.activateOnZone, value)
    ) {
      ensureCopy();
      next[quest.id] = { ...entry, status: 'active' };
    }

    const currentEntry = next[quest.id];
    if (currentEntry.status === 'locked') continue;
    // Only main quests require strictly 'active' status; 'available' side quests can also complete
    // if the player directly meets the NPC or performs the objective.
    if (quest.category === 'main' && currentEntry.status !== 'active') continue;

    let matchedRule: QuestObjectiveRule | null = null;
    for (const rule of quest.rules) {
      if (rule.eventType !== eventType) continue;
      if (matchesRuleValue(rule.match, value)) {
        matchedRule = rule;
        break;
      }
    }
    if (!matchedRule) continue;

    const delta = matchedRule.completesQuest ? currentEntry.target : incrementAmount(value);
    const updatedProgress = Math.min(currentEntry.target, currentEntry.progress + delta);
    const didComplete = Boolean(matchedRule.completesQuest) || updatedProgress >= currentEntry.target;

    if (
      updatedProgress === currentEntry.progress &&
      !didComplete &&
      currentEntry.status === 'active'
    ) {
      continue;
    }

    ensureCopy();
    next[quest.id] = {
      ...currentEntry,
      status: didComplete ? 'completed' : 'active',
      progress: didComplete ? currentEntry.target : updatedProgress,
      completedAt: didComplete ? Date.now() : undefined,
    };

    if (didComplete) {
      completedQuests.push(quest);
      if (quest.unlocksOnComplete) {
        for (const unlockId of quest.unlocksOnComplete) {
          const targetEntry = next[unlockId];
          if (targetEntry && targetEntry.status === 'locked') {
            next[unlockId] = { ...targetEntry, status: 'active' };
          }
        }
      }
    }
  }

  return { next, completedQuests };
}

/** Returns the currently active main quest (or null if the story is complete). */
export function getActiveMainQuest(
  state: QuestState
): { def: QuestDef; progress: QuestProgress } | null {
  for (const def of MAIN_QUESTS) {
    const progress = state[def.id];
    if (progress && progress.status === 'active') {
      return { def, progress };
    }
  }
  return null;
}

/** Returns the highest-priority active side quest (preferring in-progress quests first). */
export function getActiveSideQuest(
  state: QuestState
): { def: QuestDef; progress: QuestProgress } | null {
  let firstActive: { def: QuestDef; progress: QuestProgress } | null = null;
  for (const def of SIDE_QUESTS) {
    const progress = state[def.id];
    if (!progress || progress.status !== 'active') continue;
    if (progress.progress > 0) return { def, progress };
    if (!firstActive) firstActive = { def, progress };
  }
  return firstActive;
}

/** Returns aggregate completion counts for journal headers and badges. */
export function getQuestSummary(state: QuestState): {
  mainDone: number;
  mainTotal: number;
  sideDone: number;
  sideTotal: number;
  totalDone: number;
  totalQuests: number;
} {
  let mainDone = 0;
  for (const q of MAIN_QUESTS) {
    if (state[q.id]?.status === 'completed') mainDone++;
  }
  let sideDone = 0;
  for (const q of SIDE_QUESTS) {
    if (state[q.id]?.status === 'completed') sideDone++;
  }
  return {
    mainDone,
    mainTotal: MAIN_QUESTS.length,
    sideDone,
    sideTotal: SIDE_QUESTS.length,
    totalDone: mainDone + sideDone,
    totalQuests: ALL_QUESTS.length,
  };
}
