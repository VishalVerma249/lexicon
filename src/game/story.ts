import { BiomeId, Discipline, EnemyKind } from './types';

export type HeroOriginId = 'bladescribe' | 'ironmonk' | 'runecaster' | 'gunslinger';

export interface HeroOrigin {
  id: HeroOriginId;
  keyword: string;
  name: string;
  title: string;
  lore: string;
  primaryDiscipline: Discipline;
  signatureCmd: string;
  accentColor: string;
  capeHex: number;
  armorHex: number;
  clothHex: number;
  eyeHex: number;
  goldHex: number;
  perks: string[];
  bonuses: {
    hp?: number;
    mana?: number;
    ammo?: number;
    swordPower?: number;
    martialPower?: number;
    magicPower?: number;
    gunPower?: number;
    moveSpeedMult?: number;
    wpmCritBonus?: number;
    manaRegen?: number;
  };
}

export const HERO_ORIGINS: HeroOrigin[] = [
  {
    id: 'bladescribe',
    keyword: 'blade',
    name: 'Kael',
    title: 'The Bladescribe',
    lore: 'Last oath-bearer of the Sunlit Order. He speaks forged vows into steel, carving every typed verb across the air in fire.',
    primaryDiscipline: 'sword',
    signatureCmd: 'cleave',
    accentColor: '#fcd34d',
    capeHex: 0x9b2226,
    armorHex: 0x2a3144,
    clothHex: 0x1d3557,
    eyeHex: 0xfcd34d,
    goldHex: 0xf0be59,
    perks: ['+25% Sword Damage', '+20 Max HP', 'Starts with Runic Blade drawn'],
    bonuses: { swordPower: 0.25, hp: 20 },
  },
  {
    id: 'ironmonk',
    keyword: 'monk',
    name: 'Sora',
    title: 'The Iron Monk',
    lore: 'A serene tempest forged on wind-scoured peaks. Her bare palms ring like temple bronze and crack enchanted stone.',
    primaryDiscipline: 'martial',
    signatureCmd: 'palm',
    accentColor: '#fb923c',
    capeHex: 0xc2410c,
    armorHex: 0x3b2b22,
    clothHex: 0x451a03,
    eyeHex: 0xfb923c,
    goldHex: 0xf59e0b,
    perks: ['+28% Martial Damage', '+18% Move Speed', '+15 Max HP'],
    bonuses: { martialPower: 0.28, moveSpeedMult: 0.18, hp: 15 },
  },
  {
    id: 'runecaster',
    keyword: 'mage',
    name: 'Lyra',
    title: 'The Runecaster',
    lore: 'Archivist of the Whispering Vault. She reads the grammar of storms, bending flame, rime, and lightning with pure intent.',
    primaryDiscipline: 'magic',
    signatureCmd: 'fireball',
    accentColor: '#c084fc',
    capeHex: 0x6b21a8,
    armorHex: 0x211936,
    clothHex: 0x3b0764,
    eyeHex: 0xe879f9,
    goldHex: 0xd8b4fe,
    perks: ['+26% Magic Damage', '+45 Max Mana', '+3.0 Mana/sec'],
    bonuses: { magicPower: 0.26, mana: 45, manaRegen: 3.0 },
  },
  {
    id: 'gunslinger',
    keyword: 'gunner',
    name: 'Vane',
    title: 'The Aether Gunslinger',
    lore: 'Exiled duelist armed with twin starlight flintlocks. No winged fiend or warded sentinel outruns his silver shot.',
    primaryDiscipline: 'gun',
    signatureCmd: 'snipe',
    accentColor: '#5eead4',
    capeHex: 0x0f766e,
    armorHex: 0x1e293b,
    clothHex: 0x134e4a,
    eyeHex: 0x5eead4,
    goldHex: 0xe2b857,
    perks: ['+26% Gun Damage', '+2 Max Ammo', '+20% WPM Crit Bonus'],
    bonuses: { gunPower: 0.26, ammo: 2, wpmCritBonus: 0.2 },
  },
];

export interface StoryLine {
  speaker: string;
  role: string;
  color: string;
  text: string;
}

export interface MapNode {
  id: string;
  act: number;
  order: number;
  name: string;
  biome: BiomeId;
  x: number; // % on map SVG (0..100)
  y: number; // % on map SVG (0..100)
  connections: string[];
  enemies: EnemyKind[];
  hpScale: number;
  isBoss?: boolean;
  bossName?: string;
  lore: string;
  tip: string;
  rewardText: string;
  introStory: StoryLine[];
  outroStory?: StoryLine[];
}

export const WORLD_MAP_NODES: MapNode[] = [
  {
    id: 'act1_courtyard',
    act: 1,
    order: 1,
    name: 'Shattered Courtyard',
    biome: 'valdoria',
    x: 12,
    y: 66,
    connections: ['act1_gate'],
    enemies: ['stalker', 'stalker'],
    hpScale: 0.9,
    lore: 'Broken bells hang mute above sunlit flagstones. Shade Stalkers hunt the silence where Valdoria once sang.',
    tip: 'Type "run" to close in, then "slash" — or meet a red danger ring with "parry" for a crushing counter!',
    rewardText: '+120 XP · Opens Ashen Gatehouse',
    introStory: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#f5c76b',
        text: 'The Sovereign has chained every voice in Valdoria. Steel no longer obeys the hand alone — only words spoken with iron will.',
      },
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#f5c76b',
        text: 'Feel time slow as you focus. Type "run" to advance, "slash" to strike, and reclaim the first seal of the Courtyard!',
      },
    ],
  },
  {
    id: 'act1_gate',
    act: 1,
    order: 2,
    name: 'Ashen Gatehouse',
    biome: 'valdoria',
    x: 23,
    y: 44,
    connections: ['act1_warden'],
    enemies: ['stalker', 'golem', 'wisp'],
    hpScale: 1.0,
    lore: 'Scorched banners whip between cracked watchtowers. Living stone holds the arch while pale wisps drift overhead.',
    tip: 'Swords dull against Golems — break them with "kick" or "fireball". Drop soaring Wisps using "snipe" or "shoot".',
    rewardText: '+180 XP · +1 Healing Potion',
    introStory: [
      {
        speaker: 'Watchman Echo',
        role: 'Fallen Sentinel',
        color: '#7dd3fc',
        text: 'My blade snapped on those Stone Golems... shatter them with martial kicks or flame. Watch the eaves — Arcane Wisps strike from above.',
      },
      {
        speaker: 'Watchman Echo',
        role: 'Fallen Sentinel',
        color: '#7dd3fc',
        text: 'Hold the gatehouse. Beyond it waits Varnok — and his furnace never sleeps.',
      },
    ],
  },
  {
    id: 'act1_warden',
    act: 1,
    order: 3,
    name: "Warden's Keep",
    biome: 'valdoria',
    x: 34,
    y: 62,
    connections: ['act2_path'],
    enemies: ['boss_warden', 'stalker'],
    hpScale: 1.0,
    isBoss: true,
    bossName: 'Varnok, The Iron Warden',
    lore: 'A furnace-hearted colossus forged from melted bells. One swing of his great-axe splits marble like dry bone.',
    tip: 'Chain "freeze" → "kick" for massive SHATTER damage, or time "parry" as his glowing axe winds back!',
    rewardText: 'Act I Seal · Unlocks Whispering Grove',
    introStory: [
      {
        speaker: 'Varnok',
        role: 'The Iron Warden',
        color: '#f87171',
        text: 'KNEEL. NO VOICE CROSSES MY THRESHOLD. YOUR FRAGILE WORDS END BENEATH THE ANVIL.',
      },
    ],
    outroStory: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#4ade80',
        text: 'The colossus crumbles, and the eastern seal wakes! Beyond lies the Whispering Grove — where the Storm Weaver listens to thunder.',
      },
    ],
  },
  {
    id: 'act2_path',
    act: 2,
    order: 4,
    name: 'Mossveil Path',
    biome: 'grove',
    x: 47,
    y: 36,
    connections: ['act2_glade'],
    enemies: ['wisp', 'acolyte', 'stalker'],
    hpScale: 1.05,
    lore: 'Lantern-moss drapes colossal roots beside the Mirror River. Violet wards hum softly through the emerald fog.',
    tip: 'Runic Acolytes deflect spells with violet barriers — close fast with "dash" and shatter them with "palm" or "kick"!',
    rewardText: '+220 XP · Opens Tempest Glade',
    introStory: [
      {
        speaker: 'Forest Spirit',
        role: 'Memory of the Grove',
        color: '#4ade80',
        text: 'Hush, traveler... Acolytes have draped the boughs in spell-eating glass. Magic feeds their wards, yet a swift palm breaks them clean.',
      },
      {
        speaker: 'Forest Spirit',
        role: 'Memory of the Grove',
        color: '#4ade80',
        text: 'Step light with "dash". The roots remember your courage.',
      },
    ],
  },
  {
    id: 'act2_glade',
    act: 2,
    order: 5,
    name: 'Tempest Glade',
    biome: 'grove',
    x: 58,
    y: 58,
    connections: ['act2_weaver'],
    enemies: ['golem', 'acolyte', 'wisp', 'wisp'],
    hpScale: 1.12,
    lore: 'A sunken ring of standing stones bristling with captive lightning. Every breath tastes of copper and rain.',
    tip: 'Chill the pack with "freeze", then unleash "lightning" to arc a devastating chain SUPERCONDUCT!',
    rewardText: '+260 XP · +1 Healing Potion',
    introStory: [
      {
        speaker: 'Forest Spirit',
        role: 'Memory of the Grove',
        color: '#5eead4',
        text: 'The canopy swells with stolen thunder. Bind your foes in frost, then call the lightning — watch the storm devour its own.',
      },
    ],
  },
  {
    id: 'act2_weaver',
    act: 2,
    order: 6,
    name: "Weaver's Spire",
    biome: 'grove',
    x: 68,
    y: 32,
    connections: ['act3_bridge'],
    enemies: ['boss_weaver', 'wisp'],
    hpScale: 1.05,
    isBoss: true,
    bossName: 'Sylvara, The Storm Weaver',
    lore: 'Crown-born of gale and glass, Sylvara floats above emerald spires raining razor volleys across the sky.',
    tip: 'Raise "ice wall" to catch her bolts, chain "aim" → "snipe" to pierce her poise, or blind her with "flare"!',
    rewardText: 'Act II Seal · Unlocks Ashen Citadel',
    introStory: [
      {
        speaker: 'Sylvara',
        role: 'The Storm Weaver',
        color: '#5efcb0',
        text: 'Oh, how delightfully bold! Let us hear which is swifter — the flicker of your tongue, or the crack of my sky!',
      },
    ],
    outroStory: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#ff8a5b',
        text: 'The tempest bows and the Grove sighs free. Now the horizon burns: cross the Obsidian Bridge to confront Malakor himself.',
      },
    ],
  },
  {
    id: 'act3_bridge',
    act: 3,
    order: 7,
    name: 'Obsidian Bridge',
    biome: 'citadel',
    x: 78,
    y: 58,
    connections: ['act3_hall'],
    enemies: ['golem', 'golem', 'acolyte', 'stalker'],
    hpScale: 1.15,
    lore: 'Black glass arches over veins of roaring magma. Ash drifts like snow between the Citadel’s guardian pairs.',
    tip: 'Ignite tightly packed armor with "ignite" → "cleave", or rain ruin from above with "meteor"!',
    rewardText: '+320 XP · Opens Hall of Silence',
    introStory: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#ff8a5b',
        text: 'This bridge has broken armies before dusk. Weave blade, fist, spell, and shot together — build Overdrive until the stones sing!',
      },
    ],
  },
  {
    id: 'act3_hall',
    act: 3,
    order: 8,
    name: 'Hall of Silence',
    biome: 'citadel',
    x: 84,
    y: 34,
    connections: ['act3_throne'],
    enemies: ['acolyte', 'acolyte', 'wisp', 'golem', 'stalker'],
    hpScale: 1.2,
    lore: 'Colossal pillars drink every echo. Malakor’s sworn honor guard awaits without a heartbeat or a whisper.',
    tip: 'Hold "overdrive" for 100% charge, and keep "heal" or "potion" poised between waves!',
    rewardText: '+380 XP · +1 Healing Potion',
    introStory: [
      {
        speaker: 'Malakor',
        role: 'Sovereign of Silence',
        color: '#f43f5e',
        text: 'You still speak? Rare. Break my quiet vanguard, scribe, and I shall spend a final breath remembering your name.',
      },
    ],
  },
  {
    id: 'act3_throne',
    act: 3,
    order: 9,
    name: "Malakor's Throne",
    biome: 'citadel',
    x: 91,
    y: 54,
    connections: [],
    enemies: ['boss_sovereign', 'wisp'],
    hpScale: 1.1,
    isBoss: true,
    bossName: 'Malakor, Sovereign of Silence',
    lore: 'He who devoured all four arts. Beneath the eclipsed sun, his shifting aura dares you to answer in the true tongue.',
    tip: 'Read his aura: GOLD = Sword · ORANGE = Martial · PURPLE = Magic · TEAL = Gun!',
    rewardText: 'Crown of the Lexicon · Victory!',
    introStory: [
      {
        speaker: 'Malakor',
        role: 'Sovereign of Silence',
        color: '#f43f5e',
        text: 'Sword. Fist. Spell. Gun. I bound them all to hush a chaotic world. Speak the counter-truth — or become part of my quiet.',
      },
    ],
    outroStory: [
      {
        speaker: 'Elder Seris',
        role: 'Keeper of the Archive',
        color: '#fcd34d',
        text: 'The eclipse shatters into dawn! Every bell in Valdoria rings again. Your name is inked in gold at the heart of the Lexicon!',
      },
    ],
  },
];

export const MAP_BIOME_LABELS: { act: number; name: string; x: number; y: number; color: string }[] = [
  { act: 1, name: 'ACT I · VALDORIA', x: 22, y: 14, color: '#f5c76b' },
  { act: 2, name: 'ACT II · GROVE', x: 56, y: 14, color: '#4ade80' },
  { act: 3, name: 'ACT III · CITADEL', x: 84, y: 14, color: '#ff8a5b' },
];
