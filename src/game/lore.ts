export type Virtue = 'courage' | 'wisdom' | 'mercy' | 'defiance';

export type NPCId = 'seris' | 'torin' | 'mira' | 'garret' | 'elowen' | 'vance';

export type ZoneId = 'oakhaven' | 'courtyard' | 'grove' | 'citadel';

export type BossId = 'varnok' | 'sylvara' | 'malakor';

export interface DialogueChoice {
  id: string;
  keyword: string;
  label: string;
  virtue: Virtue;
  responseSpeaker: string;
  responseText: string;
  rewardGold?: number;
  rewardXp?: number;
  rewardPotion?: number;
  questTriggerId?: string;
}

export interface DialogueNode {
  speaker: string;
  role: string;
  color: string;
  text: string;
  choices?: DialogueChoice[];
}

export interface NPCProfile {
  id: NPCId;
  name: string;
  role: string;
  zoneId: ZoneId;
  color: string;
  greeting: string;
  x: number;
  z: number;
  dialogue: DialogueNode[];
  shopHint?: string;
  questId?: string;
}

export interface BossLoreEntry {
  id: BossId;
  name: string;
  title: string;
  zoneId: ZoneId;
  color: string;
  intro: DialogueNode[];
  phaseTwoLine: string;
  tauntLines: string[];
  defeat: DialogueNode[];
}

export interface CodexEntry {
  id: string;
  title: string;
  zoneLabel: string;
  color: string;
  epitaph: string;
  excerpt: string;
  discoveredByDefault?: boolean;
}

export const NPCS: NPCProfile[] = [
  {
    id: 'seris',
    name: 'Elder Seris',
    role: 'Keeper of the Archive',
    zoneId: 'oakhaven',
    color: '#e6c27a',
    greeting: 'Ink remembers what iron forgets, Scribeborn.',
    x: 0,
    z: 68,
    questId: 'quest_reclaim_lexicon',
    dialogue: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#e6c27a',
        text: 'The ash reached our hearth before dawn. Malakor has torn another hymn from the First Lexicon, and the valley is forgetting its own name.',
      },
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#e6c27a',
        text: 'Swords shatter against what was never meant to bleed. Only a tongue sharp enough to name a shadow can unmake it. Why do you stand before the road north?',
        choices: [
          {
            id: 'seris_pledge',
            keyword: 'pledge',
            label: 'Pledge to reclaim the stolen pages',
            virtue: 'courage',
            responseSpeaker: 'Elder Seris',
            responseText: 'Then bear the lantern of Oakhaven. Break the siege of Valdoria, cross the Mirror River, and finish the sentence Malakor dared begin.',
            rewardXp: 40,
            questTriggerId: 'quest_reclaim_lexicon',
          },
          {
            id: 'seris_wisdom',
            keyword: 'wisdom',
            label: 'Ask how a word kills an immortal',
            virtue: 'wisdom',
            responseSpeaker: 'Elder Seris',
            responseText: 'A lie survives only until spoken plainly. Strike with rhythm, let no letter tremble, and even a tyrant’s crown reads like dust.',
            rewardXp: 55,
            questTriggerId: 'quest_reclaim_lexicon',
          },
          {
            id: 'seris_defy',
            keyword: 'defy',
            label: 'Swear you will rewrite fate itself',
            virtue: 'defiance',
            responseSpeaker: 'Elder Seris',
            responseText: 'Dangerous pride… yet the old ink favors the bold. Go, then, and carve your margin deep into Malakor’s bone.',
            rewardGold: 25,
            questTriggerId: 'quest_reclaim_lexicon',
          },
        ],
      },
    ],
  },
  {
    id: 'torin',
    name: 'Blacksmith Torin',
    role: 'Forgemaster',
    zoneId: 'oakhaven',
    color: '#e07a5f',
    greeting: 'Hear that ringing? Steel loves a clean cadence.',
    x: -8,
    z: 78,
    shopHint: 'Type forge or browse upgrades to temper your blade and ink-guard.',
    questId: 'quest_varnok_crest',
    dialogue: [
      {
        speaker: 'Blacksmith Torin',
        role: 'Forgemaster',
        color: '#e07a5f',
        text: 'Three hammers cracked this week. Not from cold iron—from the silence drifting down off Valdoria’s wall. Even the anvil sounds afraid.',
      },
      {
        speaker: 'Blacksmith Torin',
        role: 'Forgemaster',
        color: '#e07a5f',
        text: 'Varnok used to drink at my fire before the ash took his helm. If you meet him in the courtyard, what will you owe a soldier who forgot his oath?',
        choices: [
          {
            id: 'torin_mercy',
            keyword: 'mercy',
            label: 'Grant him the peace of a clean end',
            virtue: 'mercy',
            responseSpeaker: 'Blacksmith Torin',
            responseText: 'Aye. Better a quiet grave than eternal sentry duty for a dead king. Take a handful of coin—sharpen yourself before you strike.',
            rewardGold: 35,
            questTriggerId: 'quest_varnok_crest',
          },
          {
            id: 'torin_strike',
            keyword: 'strike',
            label: 'Promise to shatter his corrupted shield',
            virtue: 'courage',
            responseSpeaker: 'Blacksmith Torin',
            responseText: 'Hah! That’s the spirit that keeps bellows roaring. Hit him on the breath between swings and send his iron howling.',
            rewardXp: 45,
            questTriggerId: 'quest_varnok_crest',
          },
          {
            id: 'torin_forge',
            keyword: 'forge',
            label: 'Ask what metal survives the Citadel',
            virtue: 'wisdom',
            responseSpeaker: 'Blacksmith Torin',
            responseText: 'No ore on earth beats a steady hand. Spend your gold wisely here, and leave the rest to grit and spark.',
            rewardGold: 20,
          },
        ],
      },
    ],
  },
  {
    id: 'mira',
    name: 'Apothecary Mira',
    role: 'Herbweaver',
    zoneId: 'oakhaven',
    color: '#6ec59b',
    greeting: 'Breathe deep. Sage still outlives ash.',
    x: 8,
    z: 78,
    shopHint: 'Stock crimson draughts and focus tonics before leaving Oakhaven.',
    questId: 'quest_whispering_bloom',
    dialogue: [
      {
        speaker: 'Apothecary Mira',
        role: 'Herbweaver',
        color: '#6ec59b',
        text: 'The Mirror River runs bitter tonight. My frost-leaf vials turned black at the rim—Sylvara’s lullaby is creeping south through the reeds.',
      },
      {
        speaker: 'Apothecary Mira',
        role: 'Herbweaver',
        color: '#6ec59b',
        text: 'A weary scribe misses a single letter and pays in blood. Tell me truthfully: how do you keep your pulse steady when the dark leans close?',
        choices: [
          {
            id: 'mira_calm',
            keyword: 'calm',
            label: 'Listen to breath, not fear',
            virtue: 'wisdom',
            responseSpeaker: 'Apothecary Mira',
            responseText: 'Good answer. Panic tastes like copper and fogs the tongue. Tuck this draught inside your cloak—you’ll need its warmth.',
            rewardPotion: 1,
            questTriggerId: 'quest_whispering_bloom',
          },
          {
            id: 'mira_mend',
            keyword: 'mend',
            label: 'Remember who you fight to protect',
            virtue: 'mercy',
            responseSpeaker: 'Apothecary Mira',
            responseText: 'Love is the oldest ward we own. Carry a vial from my shelf, and bring the grove’s voice back to waking light.',
            rewardPotion: 1,
            rewardXp: 30,
            questTriggerId: 'quest_whispering_bloom',
          },
          {
            id: 'mira_burn',
            keyword: 'burn',
            label: 'Turn terror into wildfire',
            virtue: 'defiance',
            responseSpeaker: 'Apothecary Mira',
            responseText: 'Fierce—just don’t scorch your own fingers. Take a draught anyway; even wildfire needs tinder that survives.',
            rewardPotion: 1,
            rewardGold: 15,
          },
        ],
      },
    ],
  },
  {
    id: 'garret',
    name: 'Captain Garret',
    role: 'Valdoria Watch',
    zoneId: 'courtyard',
    color: '#7da2d4',
    greeting: 'Keep low. The courtyard stones remember every bootstep.',
    x: -10,
    z: 14,
    questId: 'quest_break_courtyard',
    dialogue: [
      {
        speaker: 'Captain Garret',
        role: 'Valdoria Watch',
        color: '#7da2d4',
        text: 'Twelve banners flew over Valdoria’s gate at sundown. Now only mine still moves—and only because the wind hasn’t noticed we fell.',
      },
      {
        speaker: 'Captain Garret',
        role: 'Valdoria Watch',
        color: '#7da2d4',
        text: 'Varnok holds the upper square. He speaks in iron orders no living ear can disobey. Do you have the nerve to answer him?',
        choices: [
          {
            id: 'garret_stand',
            keyword: 'stand',
            label: 'Swear the courtyard will be retaken',
            virtue: 'courage',
            responseSpeaker: 'Captain Garret',
            responseText: 'Then advance when the lantern flares. My sword arm is spent, but my watch isn’t over until his crown hits cobble.',
            rewardXp: 60,
            questTriggerId: 'quest_break_courtyard',
          },
          {
            id: 'garret_spare',
            keyword: 'spare',
            label: 'Promise to free the garrison from ash',
            virtue: 'mercy',
            responseSpeaker: 'Captain Garret',
            responseText: 'They were good men before the ink rotted their visors. End their nightmare cleanly—and take this field ration.',
            rewardPotion: 1,
            rewardGold: 30,
            questTriggerId: 'quest_break_courtyard',
          },
          {
            id: 'garret_break',
            keyword: 'break',
            label: 'Declare no dead warden commands you',
            virtue: 'defiance',
            responseSpeaker: 'Captain Garret',
            responseText: 'Ha! First clean insult this city’s heard in a moon. Say it straight to his visor and watch his poise crack.',
            rewardGold: 40,
            questTriggerId: 'quest_break_courtyard',
          },
        ],
      },
    ],
  },
  {
    id: 'elowen',
    name: 'Oracle Elowen',
    role: 'Sylvan Voice',
    zoneId: 'grove',
    color: '#9ad6a8',
    greeting: 'Step softly—every leaf here is listening for a lie.',
    x: 11,
    z: -72,
    questId: 'quest_silence_sylvara',
    dialogue: [
      {
        speaker: 'Oracle Elowen',
        role: 'Sylvan Voice',
        color: '#9ad6a8',
        text: 'Once the Whispering Grove traded secrets for song. Then Malakor dropped a poisoned verse into our roots, and Sylvara wept thorns instead of rain.',
      },
      {
        speaker: 'Oracle Elowen',
        role: 'Sylvan Voice',
        color: '#9ad6a8',
        text: 'She does not hate you, traveler. She simply wants to press you between the pages of bark forever. What truth will you offer the boughs?',
        choices: [
          {
            id: 'elowen_listen',
            keyword: 'listen',
            label: 'Hear the melody beneath the thorn',
            virtue: 'wisdom',
            responseSpeaker: 'Oracle Elowen',
            responseText: 'Sharp ears. Her anger hides a grieving cadence. Answer her chorus without haste, and the grove will yield its heart.',
            rewardXp: 75,
            questTriggerId: 'quest_silence_sylvara',
          },
          {
            id: 'elowen_free',
            keyword: 'free',
            label: 'Vow to sever Malakor’s curse gently',
            virtue: 'mercy',
            responseSpeaker: 'Oracle Elowen',
            responseText: 'The moss softens beneath your stride. Carry this dew-bound tonic into the clearing—may it steady your breath when her petals bite.',
            rewardPotion: 1,
            rewardXp: 45,
            questTriggerId: 'quest_silence_sylvara',
          },
          {
            id: 'elowen_resist',
            keyword: 'resist',
            label: 'Refuse to be turned into quiet wood',
            virtue: 'defiance',
            responseSpeaker: 'Oracle Elowen',
            responseText: 'Even the oldest oaks bow to a stubborn storm. Walk proud, Scribeborn—and burn away the rot with every spoken stroke.',
            rewardGold: 55,
            questTriggerId: 'quest_silence_sylvara',
          },
        ],
      },
    ],
  },
  {
    id: 'vance',
    name: 'Scholar Vance',
    role: 'Exiled Chronicler',
    zoneId: 'citadel',
    color: '#c79dff',
    greeting: 'You crossed the causeway. I owe you an apology—and the truth.',
    x: -9,
    z: -142,
    questId: 'quest_unwrite_malakor',
    dialogue: [
      {
        speaker: 'Scholar Vance',
        role: 'Exiled Chronicler',
        color: '#c79dff',
        text: 'I helped bind the First Lexicon beside Malakor. I thought ink could cage grief. Instead, he burned the margin notes and chained the sky above this spire.',
      },
      {
        speaker: 'Scholar Vance',
        role: 'Exiled Chronicler',
        color: '#c79dff',
        text: 'He waits behind the obsidian arch, writing our ending one letter at a time. Before you face him—what drives the final word?',
        choices: [
          {
            id: 'vance_truth',
            keyword: 'truth',
            label: 'Declare that no story belongs to one tyrant',
            virtue: 'wisdom',
            responseSpeaker: 'Scholar Vance',
            responseText: 'Precisely. His power breaks the moment another voice claims the page. Remember that when the ash tries to swallow your cadence.',
            rewardXp: 100,
            questTriggerId: 'quest_unwrite_malakor',
          },
          {
            id: 'vance_courage',
            keyword: 'brave',
            label: 'Step forward despite the doomed sky',
            virtue: 'courage',
            responseSpeaker: 'Scholar Vance',
            responseText: 'History favors the trembling hand that writes anyway. Take my last draught—go unwrite the Arch-Scribe.',
            rewardPotion: 1,
            rewardXp: 75,
            questTriggerId: 'quest_unwrite_malakor',
          },
          {
            id: 'vance_defy',
            keyword: 'unwrite',
            label: 'Swear to erase Malakor’s name from stone',
            virtue: 'defiance',
            responseSpeaker: 'Scholar Vance',
            responseText: 'Spoken like a storm in silk and ink. Do not hesitate when he mocks you—every boast hides a brittle syllable.',
            rewardGold: 80,
            rewardXp: 60,
            questTriggerId: 'quest_unwrite_malakor',
          },
        ],
      },
    ],
  },
];

export const NPC_BY_ID: Record<NPCId, NPCProfile> = {
  seris: NPCS[0],
  torin: NPCS[1],
  mira: NPCS[2],
  garret: NPCS[3],
  elowen: NPCS[4],
  vance: NPCS[5],
};

export const BOSS_LORE: Record<BossId, BossLoreEntry> = {
  varnok: {
    id: 'varnok',
    name: 'Varnok',
    title: 'Ash-Crowned Warden of Valdoria',
    zoneId: 'courtyard',
    color: '#d96b43',
    intro: [
      {
        speaker: 'Varnok',
        role: 'Ash-Crowned Warden',
        color: '#d96b43',
        text: 'Halt. No citizen crosses Valdoria’s square without a seal from the dead. Your ink smells painfully alive.',
      },
      {
        speaker: 'Varnok',
        role: 'Ash-Crowned Warden',
        color: '#d96b43',
        text: 'Speak your charge, little scribe—then kneel beneath my halberd and learn how silence weighs.',
      },
    ],
    phaseTwoLine: 'Enough chatter! Feel the weight of an oath that never died!',
    tauntLines: [
      'A trembling tongue breaks no steel.',
      'These cobbles still remember my march.',
      'Your letters scatter like sparks in rain.',
    ],
    defeat: [
      {
        speaker: 'Varnok',
        role: 'Ash-Crowned Warden',
        color: '#d96b43',
        text: 'The gate… opens… I remember the bell tower now. It rang for morning, not war.',
      },
      {
        speaker: 'Varnok',
        role: 'Ash-Crowned Warden',
        color: '#d96b43',
        text: 'Cross the Mirror River, Scribeborn. Tell Torin my watch is finally done.',
      },
    ],
  },
  sylvara: {
    id: 'sylvara',
    name: 'Sylvara',
    title: 'Thorned Muse of the Whispering Grove',
    zoneId: 'grove',
    color: '#5ec78d',
    intro: [
      {
        speaker: 'Sylvara',
        role: 'Thorned Muse',
        color: '#5ec78d',
        text: 'Hush… the forest kept your footprints as a keepsake. Why chase ashes northward when every secret sleeps so sweetly beneath moss?',
      },
      {
        speaker: 'Sylvara',
        role: 'Thorned Muse',
        color: '#5ec78d',
        text: 'Give me one hesitant syllable, and I shall braid your voice into my crown forever.',
      },
    ],
    phaseTwoLine: 'Bloom, cruel winter! Tear their cadence into petals!',
    tauntLines: [
      'Every oath rots back into soil.',
      'Hear the roots spelling your name?',
      'So loud… so terribly fragile.',
    ],
    defeat: [
      {
        speaker: 'Sylvara',
        role: 'Thorned Muse',
        color: '#5ec78d',
        text: 'Oh… the thorns loosen. I can smell rain again instead of smoke.',
      },
      {
        speaker: 'Sylvara',
        role: 'Thorned Muse',
        color: '#5ec78d',
        text: 'Take the road past the glowing pool. Unbind the page Malakor drowned in our roots.',
      },
    ],
  },
  malakor: {
    id: 'malakor',
    name: 'Malakor',
    title: 'Arch-Scribe of the Ashen Citadel',
    zoneId: 'citadel',
    color: '#b47cff',
    intro: [
      {
        speaker: 'Malakor',
        role: 'Arch-Scribe of Ash',
        color: '#b47cff',
        text: 'Look up, Scribeborn. Do you see how cleanly the sky splits when I cross out a single word? Hope was merely a typo left behind by cowards.',
      },
      {
        speaker: 'Malakor',
        role: 'Arch-Scribe of Ash',
        color: '#b47cff',
        text: 'Varnok bowed to iron. Sylvara wept into briar. Now step into my final chapter—and be forgotten between the lines.',
      },
    ],
    phaseTwoLine: 'Let the parchment burn! I am the author of this eclipse!',
    tauntLines: [
      'Every letter you spend belongs to my ledger.',
      'Kneel. Rewriting you would be mercy.',
      'A candle does not argue with the night.',
    ],
    defeat: [
      {
        speaker: 'Malakor',
        role: 'Arch-Scribe of Ash',
        color: '#b47cff',
        text: 'Impossible… the margin holds. You wrote beyond the edge I burned.',
      },
      {
        speaker: 'Malakor',
        role: 'Arch-Scribe of Ash',
        color: '#b47cff',
        text: 'Take the First Lexicon, then. See if the world forgives you when the ink dries.',
      },
    ],
  },
};

export const WORLD_CODEX_LORE: CodexEntry[] = [
  {
    id: 'codex_oakhaven',
    title: 'Oakhaven Village',
    zoneLabel: 'Southern Haven',
    color: '#e6c27a',
    epitaph: 'Where the last lantern still learns new names.',
    excerpt:
      'Built beneath a hearth-oak older than the capital’s walls, Oakhaven survived the Ashfall by keeping its hearth-songs spoken aloud. Travellers rest here before crossing into Valdoria’s shadow.',
    discoveredByDefault: true,
  },
  {
    id: 'codex_valdoria',
    title: 'Valdoria City',
    zoneLabel: 'The Fallen Square',
    color: '#7da2d4',
    epitaph: 'Marble built to honor vows, now caged by one that curdled.',
    excerpt:
      'Once the jewel of scribes and wardens, Valdoria fell the night Malakor sealed its northern arch in black script. Its courtyard lanterns still burn, tended by ghosts who forgot the war ended.',
    discoveredByDefault: true,
  },
  {
    id: 'codex_mirror_river',
    title: 'Mirror River',
    zoneLabel: 'The Silver Crossing',
    color: '#6ec5c7',
    epitaph: 'Never ask the current for your reflection—ask what it remembers.',
    excerpt:
      'Smooth as glass between willow banks, the Mirror River separates hearth from ruin. Old legends claim a speaker who kneels at its bank hears the echoes of every promise broken in Valdoria.',
  },
  {
    id: 'codex_whispering_grove',
    title: 'Whispering Grove',
    zoneLabel: 'Cathedral of Boughs',
    color: '#5ec78d',
    epitaph: 'Tread quiet; the canopy keeps receipts.',
    excerpt:
      'Ancient trunks arch over moss-lit stones where Sylvara once sang pilgrims to rest. When a stolen page soaked into the roots, every lullaby sharpened into a thorn.',
  },
  {
    id: 'codex_ashen_causeway',
    title: 'Ashen Causeway',
    zoneLabel: 'Bridge of Embers',
    color: '#d98a55',
    epitaph: 'Every stone laid by devotion; every crack widened by regret.',
    excerpt:
      'Suspended over drifting cinders and ink-black fog, the causeway links the living grove to the dead spire. Only those who refuse to lose their cadence make it across unbroken.',
  },
  {
    id: 'codex_ashen_citadel',
    title: 'Ashen Citadel',
    zoneLabel: 'The Torn Margin',
    color: '#b47cff',
    epitaph: 'Where the sky frays into scorched parchment.',
    excerpt:
      'Rising like a shattered quill above the northern rift, the Citadel houses the chained remnants of the First Lexicon. Here, Malakor waits to write the world’s last period.',
  },
];
