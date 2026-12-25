import { CommandDef, Discipline, ParsedCommand, UpgradeCard, WpmResult, WpmTier } from './types';

export const COMMANDS: CommandDef[] = [
  // ======================== MOVEMENT & STANCE ========================
  {
    id: 'run',
    primary: 'run',
    synonyms: ['jog', 'move', 'go', 'hurry', 'rush'],
    discipline: 'move',
    description: 'Break into a steady combat run toward your target or forward.',
    shortHint: 'Start running',
    isInstantMove: true,
  },
  {
    id: 'walk',
    primary: 'walk',
    synonyms: ['stroll', 'pace', 'slow walk', 'easy', 'calm'],
    discipline: 'move',
    description: 'Shift down from running into a controlled walk.',
    shortHint: 'Walk steadily',
    isInstantMove: true,
  },
  {
    id: 'sprint',
    primary: 'sprint',
    synonyms: ['bolt', 'charge', 'full speed', 'zoom', 'race'],
    discipline: 'move',
    description: 'Explode into maximum speed sprint. Costs a trickle of focus.',
    shortHint: 'Max speed',
    isInstantMove: true,
  },
  {
    id: 'stop',
    primary: 'stop',
    synonyms: ['halt', 'stand', 'idle', 'stay', 'pause move', 'wait', 'freeze self', 'brake'],
    discipline: 'move',
    description: 'Plant your feet and come to an immediate halt.',
    shortHint: 'Stop moving',
    isInstantMove: true,
  },
  {
    id: 'jump',
    primary: 'jump',
    synonyms: ['leap', 'hop', 'vault', 'spring', 'bound', 'sky'],
    discipline: 'move',
    description: 'Launch high into the air to clear hazards or chain into a meteor slam!',
    shortHint: 'Jump high',
    isInstantMove: true,
  },
  {
    id: 'dodge',
    primary: 'dodge',
    synonyms: ['roll', 'evade', 'sidestep', 'duck', 'weave', 'slip'],
    discipline: 'move',
    description: 'Acrobatic evasive roll with brief invulnerability frames.',
    shortHint: 'Evasive roll',
    cooldown: 0.7,
    isInstantMove: true,
  },
  {
    id: 'dash',
    primary: 'dash',
    synonyms: ['lunge step', 'burst step', 'flash step', 'surge', 'zip'],
    discipline: 'move',
    description: 'High-velocity burst dash in your facing or specified direction.',
    shortHint: 'Burst dash',
    cooldown: 0.9,
    isInstantMove: true,
  },
  {
    id: 'backstep',
    primary: 'backstep',
    synonyms: ['backflip', 'flip back', 'hop back', 'leap back'],
    discipline: 'move',
    description: 'Flip backward rapidly to open distance from melee threats.',
    shortHint: 'Leap back',
    cooldown: 0.75,
    isInstantMove: true,
  },
  {
    id: 'backward',
    primary: 'backward',
    synonyms: ['back', 'turn around', 'turn back', 'reverse', 'flip around', 'behind'],
    discipline: 'move',
    description: 'Turn 180° in place when idle, or reverse direction while walking/running.',
    shortHint: 'Turn 180°',
    isInstantMove: true,
  },
  {
    id: 'left',
    primary: 'left',
    synonyms: ['turn left', 'look left', 'face left', 'port'],
    discipline: 'move',
    description: 'Turn 90° left in place when idle, or steer left while walking/running.',
    shortHint: 'Turn/steer L',
    isInstantMove: true,
  },
  {
    id: 'right',
    primary: 'right',
    synonyms: ['turn right', 'look right', 'face right', 'starboard'],
    discipline: 'move',
    description: 'Turn 90° right in place when idle, or steer right while walking/running.',
    shortHint: 'Turn/steer R',
    isInstantMove: true,
  },
  {
    id: 'center',
    primary: 'center',
    synonyms: ['centre', 'recenter', 'reset camera', 'align', 'straight', 'middle', 'mid', 'face front', 'face enemy'],
    discipline: 'move',
    description: 'Re-center the camera behind you and face your target or arena center.',
    shortHint: 'Re-center',
    isInstantMove: true,
  },
  {
    id: 'forward',
    primary: 'forward',
    synonyms: ['advance', 'approach', 'ahead', 'move forward', 'walk forward', 'step forward', 'close in', 'push'],
    discipline: 'move',
    description: 'Step smoothly forward in the direction you are currently facing.',
    shortHint: 'Step fwd',
    isInstantMove: true,
  },
  {
    id: 'circle',
    primary: 'circle',
    synonyms: ['orbit', 'flank', 'strafe', 'kite', 'skirmish'],
    discipline: 'move',
    description: 'Fluidly orbit around your targeted enemy to evade linear attacks.',
    shortHint: 'Orbit foe',
    isInstantMove: true,
  },
  {
    id: 'crouch',
    primary: 'crouch',
    synonyms: ['sneak', 'kneel', 'low', 'cover'],
    discipline: 'move',
    description: 'Drop low to regenerate focus faster and avoid high projectiles.',
    shortHint: 'Low stance',
    isInstantMove: true,
  },
  {
    id: 'target',
    primary: 'target',
    synonyms: ['lock', 'next', 'switch', 'cycle', 'aim next', 'mark'],
    discipline: 'move',
    description: 'Switch focus lock to the next enemy in the arena.',
    shortHint: 'Switch target',
    isInstantMove: true,
  },

  // ======================== SWORDPLAY ========================
  {
    id: 'draw',
    primary: 'draw',
    synonyms: ['draw sword', 'unsheathe', 'blade', 'equip sword', 'sword', 'steel', 'pull sword'],
    discipline: 'sword',
    description: 'Unsheathe your runic blade with a sharp defensive ring that knocks back nearby foes.',
    shortHint: 'Draw blade',
    range: 4.5,
    damage: 14,
    element: 'physical',
  },
  {
    id: 'sheathe',
    primary: 'sheathe',
    synonyms: ['holster', 'put away', 'stow', 'unarm'],
    discipline: 'sword',
    description: 'Sheathe your blade cleanly, restoring a burst of Focus.',
    shortHint: 'Sheathe (+Focus)',
    isInstantMove: true,
  },
  {
    id: 'slash',
    primary: 'slash',
    synonyms: ['cut', 'slice', 'swing', 'strike', 'hack', 'carve', 'sword slash', 'hit'],
    discipline: 'sword',
    description: 'Wide sweeping runic blade slash. Combos with Ignite for Blazing Cleave!',
    shortHint: 'Wide cleave',
    range: 5.2,
    damage: 34,
    element: 'physical',
    requiresTarget: false,
  },
  {
    id: 'cleave',
    primary: 'cleave',
    synonyms: ['heavy slash', 'great slash', 'rend', 'split', 'chop', 'sever'],
    discipline: 'sword',
    description: 'Devastating heavy arc that hits multiple enemies and shatters weak posture.',
    shortHint: 'Heavy arc',
    range: 5.8,
    damage: 54,
    element: 'physical',
    cooldown: 1.4,
  },
  {
    id: 'thrust',
    primary: 'thrust',
    synonyms: ['stab', 'pierce blade', 'impale', 'lunge', 'skewer', 'poke'],
    discipline: 'sword',
    description: 'Forward lunging stab that closes distance and breaks runic shields.',
    shortHint: 'Lunging stab',
    range: 7.2,
    damage: 42,
    element: 'physical',
  },
  {
    id: 'parry',
    primary: 'parry',
    synonyms: ['deflect', 'riposte', 'reflect', 'counter blade', 'clash'],
    discipline: 'sword',
    description: 'Raise a timed blade guard. Deflecting a telegraphed attack STUNS the foe and triggers Riposte!',
    shortHint: 'Deflect blow',
    cooldown: 0.6,
  },
  {
    id: 'whirlwind',
    primary: 'whirlwind',
    synonyms: ['spin', 'cyclone', 'vortex', 'blizzard blade', 'tornado'],
    discipline: 'sword',
    description: '360° spinning steel storm carving every enemy around you.',
    shortHint: '360° blade spin',
    range: 5.6,
    damage: 48,
    manaCost: 14,
    element: 'physical',
    cooldown: 1.8,
  },
  {
    id: 'tempest',
    primary: 'tempest',
    synonyms: ['tempest blade', 'storm cleave', 'gale slash', 'lightning spin', 'thunder spin'],
    discipline: 'sword',
    description: 'Lightning-infused spinning double cleave that crackles through nearby foes. Combos with Lightning for Storm Sovereign!',
    shortHint: 'Storm double cleave',
    range: 6.4,
    damage: 68,
    manaCost: 22,
    element: 'lightning',
    cooldown: 2.2,
  },
  {
    id: 'execute',
    primary: 'execute',
    synonyms: ['finisher', 'guillotine', 'cull', 'reap', 'decapitate', 'fatal blow', 'end them'],
    discipline: 'sword',
    description: 'Lethal downward finisher dealing massive bonus damage to low-HP or staggered foes. Combos with Shadow Step!',
    shortHint: 'Low-HP finisher',
    range: 6.8,
    damage: 76,
    manaCost: 20,
    element: 'physical',
    cooldown: 2.8,
  },
  {
    id: 'slam',
    primary: 'slam',
    synonyms: ['smash', 'crush', 'meteor drop', 'drop', 'impact', 'pound', 'ground slam'],
    discipline: 'sword',
    description: 'Plunge downward unleashing a physics shockwave! Huge bonus if airborne!',
    shortHint: 'Shockwave slam',
    range: 6.5,
    damage: 56,
    element: 'physical',
    cooldown: 1.6,
  },
  {
    id: 'cross',
    primary: 'cross',
    synonyms: ['x slash', 'double slash', 'twin cut', 'scissor'],
    discipline: 'sword',
    description: 'Blistering X-shaped twin sword wave that slices forward.',
    shortHint: 'Twin blade wave',
    range: 9.0,
    damage: 58,
    manaCost: 18,
    element: 'arcane',
    cooldown: 2.0,
  },

  // ======================== MARTIAL ARTS ========================
  {
    id: 'jab',
    primary: 'jab',
    synonyms: ['punch', 'fist', 'hook', 'box', 'brawl'],
    discipline: 'martial',
    description: 'Lightning-fast armored fist strike that builds Flow rapidly.',
    shortHint: 'Fast punch',
    range: 4.1,
    damage: 24,
    element: 'physical',
  },
  {
    id: 'kick',
    primary: 'kick',
    synonyms: ['boot', 'front kick', 'stomp', 'side kick', 'snap kick'],
    discipline: 'martial',
    description: 'Heavy physics-launch kick. Crushes Stone Golems and shatters frozen foes & shields!',
    shortHint: 'Knockback kick',
    range: 4.6,
    damage: 36,
    element: 'physical',
  },
  {
    id: 'roundhouse',
    primary: 'roundhouse',
    synonyms: ['spin kick', 'high kick', 'whirl kick', 'tornado kick', 'crescent'],
    discipline: 'martial',
    description: 'Whirling martial kick knocking back all close enemies with huge stagger.',
    shortHint: 'AoE stagger kick',
    range: 5.0,
    damage: 48,
    element: 'physical',
    cooldown: 1.4,
  },
  {
    id: 'sweep',
    primary: 'sweep',
    synonyms: ['trip', 'low kick', 'leg sweep', 'slide kick'],
    discipline: 'martial',
    description: 'Low sweeping kick that trips and stuns grounded attackers.',
    shortHint: 'Trip & stun',
    range: 4.8,
    damage: 30,
    element: 'physical',
    cooldown: 1.5,
  },
  {
    id: 'uppercut',
    primary: 'uppercut',
    synonyms: ['rising', 'shoryuken', 'sky punch', 'launch', 'lift'],
    discipline: 'martial',
    description: 'Rising fist launcher that sends enemies flying into the air!',
    shortHint: 'Air launcher',
    range: 4.2,
    damage: 44,
    element: 'physical',
    cooldown: 1.6,
  },
  {
    id: 'palm',
    primary: 'palm',
    synonyms: ['palm strike', 'chi palm', 'force palm', 'open hand', 'breaker', 'shatter'],
    discipline: 'martial',
    description: 'Concentrated chi shockwave that obliterated barriers and armor.',
    shortHint: 'Shield breaker',
    range: 6.2,
    damage: 46,
    manaCost: 10,
    element: 'physical',
    cooldown: 1.5,
  },
  {
    id: 'elbow',
    primary: 'elbow',
    synonyms: ['knee', 'headbutt', 'bash', 'shoulder', 'ram'],
    discipline: 'martial',
    description: 'Brutal close-quarters guard break that interrupts enemy wind-ups.',
    shortHint: 'Interrupt blow',
    range: 3.9,
    damage: 38,
    element: 'physical',
  },
  {
    id: 'block',
    primary: 'block',
    synonyms: ['guard', 'defend', 'brace', 'iron body', 'shield stance'],
    discipline: 'martial',
    description: 'Tight defensive guard absorbing 80% damage and triggering counter-stun on timing.',
    shortHint: 'Guard & counter',
    cooldown: 0.5,
  },
  {
    id: 'flurry',
    primary: 'flurry',
    synonyms: ['combo', 'rapid', 'barrage', 'ora', 'hundred fists', 'rush punch'],
    discipline: 'martial',
    description: 'Unleash a ferocious 5-hit chi fist barrage against enemies before you.',
    shortHint: '5-hit barrage',
    range: 4.8,
    damage: 66,
    manaCost: 16,
    element: 'physical',
    cooldown: 2.2,
  },
  {
    id: 'dropkick',
    primary: 'dropkick',
    synonyms: ['flying kick', 'dive kick', 'leap kick'],
    discipline: 'martial',
    description: 'Vault straight into your target with a thunderous flying kick.',
    shortHint: 'Flying kick',
    range: 8.5,
    damage: 54,
    element: 'physical',
    cooldown: 2.0,
  },
  {
    id: 'dragon_kick',
    primary: 'dragon kick',
    synonyms: ['dragonkick', 'flame kick', 'phoenix kick', 'blazing kick', 'sky kick', 'soaring kick'],
    discipline: 'martial',
    description: 'Blazing soaring roundhouse launcher wrapped in dragonfire. Combos with Frost Nova for Shattered Sky!',
    shortHint: 'Blazing launcher',
    range: 7.4,
    damage: 72,
    manaCost: 18,
    element: 'fire',
    cooldown: 2.4,
  },
  {
    id: 'grapple',
    primary: 'grapple',
    synonyms: ['chain hook', 'yank', 'pull', 'chain', 'lasso', 'harpoon', 'snatch', 'reel', 'grab'],
    discipline: 'martial',
    description: 'Lash out with a runic chain that yanks a distant enemy straight into melee range and stuns them.',
    shortHint: 'Pull & stun foe',
    range: 18,
    damage: 28,
    manaCost: 12,
    element: 'physical',
    cooldown: 2.5,
  },

  // ======================== MAGIC ========================
  {
    id: 'fireball',
    primary: 'fireball',
    synonyms: ['fire', 'flame', 'pyro', 'ember', 'scorch', 'burn', 'blaze', 'melt'],
    discipline: 'magic',
    description: 'Hurl a blazing orb that explodes on impact, igniting targets and melting armor.',
    shortHint: 'Explosive fire',
    manaCost: 18,
    range: 24,
    damage: 52,
    element: 'fire',
  },
  {
    id: 'ignite',
    primary: 'ignite',
    synonyms: ['enchant fire', 'fire blade', 'flaming', 'imbue', 'kindle', 'heat'],
    discipline: 'magic',
    description: 'Engulf your sword and gauntlets in living flames for 12 seconds!',
    shortHint: 'Ignite weapons',
    manaCost: 16,
    element: 'fire',
    cooldown: 3.0,
  },
  {
    id: 'freeze',
    primary: 'freeze',
    synonyms: ['frost', 'ice', 'chill', 'frostbite', 'glacial', 'cryo', 'ice bolt'],
    discipline: 'magic',
    description: 'Fire a crystalline frost lance that freezes foes solid. Hit with KICK to SHATTER!',
    shortHint: 'Freeze solid',
    manaCost: 18,
    range: 22,
    damage: 40,
    element: 'ice',
  },
  {
    id: 'icewall',
    primary: 'ice wall',
    synonyms: ['icewall', 'wall', 'glacier', 'barrier wall', 'pillar', 'blockade'],
    discipline: 'magic',
    description: 'Summon a solid physics glacier wall ahead that blocks enemies and projectiles!',
    shortHint: 'Solid ice wall',
    manaCost: 22,
    element: 'ice',
    cooldown: 4.0,
  },
  {
    id: 'lightning',
    primary: 'lightning',
    synonyms: ['bolt', 'thunder', 'shock', 'zap', 'spark', 'storm', 'tempest bolt', 'smite'],
    discipline: 'magic',
    description: 'Call down an instant sky-piercing lightning strike that chains between foes!',
    shortHint: 'Chain lightning',
    manaCost: 22,
    range: 26,
    damage: 60,
    element: 'lightning',
  },
  {
    id: 'blink',
    primary: 'blink',
    synonyms: ['teleport', 'warp', 'phase', 'shift', 'flash', 'vanish'],
    discipline: 'magic',
    description: 'Teleport instantaneously in a burst of violet runes. Combos with FAN/SHOOT!',
    shortHint: 'Arcane teleport',
    manaCost: 14,
    cooldown: 1.5,
    isInstantMove: true,
  },
  {
    id: 'heal',
    primary: 'heal',
    synonyms: ['mend', 'cure', 'restore', 'regenerate', 'regen', 'vita', 'recover', 'soothe'],
    discipline: 'magic',
    description: 'Channel golden restoration light to mend your wounds and purge danger.',
    shortHint: 'Restore HP',
    manaCost: 28,
    cooldown: 3.5,
    element: 'arcane',
  },
  {
    id: 'shield',
    primary: 'shield',
    synonyms: ['ward', 'aegis', 'barrier', 'protect', 'dome', 'shell', 'armor spell'],
    discipline: 'magic',
    description: 'Conjure a shimmering arcane barrier around yourself that absorbs heavy hits.',
    shortHint: 'Arcane shield',
    manaCost: 22,
    cooldown: 4.0,
    element: 'arcane',
  },
  {
    id: 'nova',
    primary: 'nova',
    synonyms: ['pulse', 'burst magic', 'push', 'shockwave', 'repel', 'force', 'wave', 'blast'],
    discipline: 'magic',
    description: 'Detonate an arcane force ring blasting every nearby enemy backward!',
    shortHint: 'Radial knockback',
    manaCost: 20,
    range: 7.5,
    damage: 42,
    element: 'arcane',
    cooldown: 2.0,
  },
  {
    id: 'meteor',
    primary: 'meteor',
    synonyms: ['comet', 'starfall', 'doomsday', 'apocalypse', 'cataclysm', 'armageddon'],
    discipline: 'magic',
    description: 'Call a colossal blazing meteor from the heavens to obliterate the target area!',
    shortHint: 'Colossal meteor',
    manaCost: 42,
    range: 26,
    damage: 118,
    element: 'fire',
    cooldown: 5.5,
  },
  {
    id: 'slow',
    primary: 'time slow',
    synonyms: ['slow', 'chrono', 'stasis', 'time', 'freeze time', 'dilate', 'clock'],
    discipline: 'magic',
    description: 'Bend reality itself — dramatically slows all enemies for 6 seconds!',
    shortHint: 'Slow all foes',
    manaCost: 26,
    cooldown: 7.0,
    element: 'arcane',
  },
  {
    id: 'levitate',
    primary: 'levitate',
    synonyms: ['float', 'fly', 'hover', 'ascend', 'rise'],
    discipline: 'magic',
    description: 'Defy gravity and hover gracefully above ground shockwaves.',
    shortHint: 'Hover in air',
    manaCost: 16,
    cooldown: 3.0,
    isInstantMove: true,
  },
  {
    id: 'quake',
    primary: 'quake',
    synonyms: ['earthquake', 'tremor', 'fissure', 'shatter ground'],
    discipline: 'magic',
    description: 'Crack the earth beneath your foes, launching armored units skyward.',
    shortHint: 'Earth eruption',
    manaCost: 30,
    range: 10.0,
    damage: 74,
    element: 'physical',
    cooldown: 4.5,
  },
  {
    id: 'drain',
    primary: 'drain',
    synonyms: ['siphon', 'leech', 'absorb', 'steal life', 'vampire'],
    discipline: 'magic',
    description: 'Rip vitality from your target with a crimson beam, healing yourself.',
    shortHint: 'Steal enemy HP',
    manaCost: 20,
    range: 18,
    damage: 44,
    element: 'arcane',
    cooldown: 3.0,
  },
  {
    id: 'frost_nova',
    primary: 'frost nova',
    synonyms: ['frostnova', 'ice ring', 'blizzard ring', 'flash freeze', 'cryo nova', 'glacial burst', 'frozen ring'],
    discipline: 'magic',
    description: 'Erupt in a 360° freezing ring encasing every nearby enemy in brittle ice. Combos with Dragon Kick for Shattered Sky!',
    shortHint: '360° freeze ring',
    manaCost: 26,
    range: 8.8,
    damage: 56,
    element: 'ice',
    cooldown: 3.6,
  },
  {
    id: 'meteor_rain',
    primary: 'meteor rain',
    synonyms: ['starstorm', 'meteor shower', 'rain of fire', 'skyfire', 'fallen stars', 'celestial rain'],
    discipline: 'magic',
    description: 'Tear open the heavens to summon 3 staggered flaming meteors across the target area.',
    shortHint: '3-meteor barrage',
    manaCost: 48,
    range: 28,
    damage: 138,
    element: 'fire',
    cooldown: 6.8,
  },
  {
    id: 'sanctuary',
    primary: 'sanctuary',
    synonyms: ['healing dome', 'hallow', 'consecrate', 'blessing', 'grace', 'holy ground', 'aura heal', 'refuge'],
    discipline: 'magic',
    description: 'Raise a radiant golden healing dome that restores HP steadily and wraps you in a protective ward.',
    shortHint: 'Heal dome + ward',
    manaCost: 34,
    range: 8.5,
    element: 'arcane',
    cooldown: 7.5,
  },

  // ======================== ARCANE GUNS ========================
  {
    id: 'aim',
    primary: 'aim',
    synonyms: ['lock on', 'sight', 'steady', 'scope', 'ready gun', 'gun', 'pistol', 'rifle'],
    discipline: 'gun',
    description: 'Draw your brass-and-aether firearm and steady your aim (+60% next shot crit!).',
    shortHint: 'Ready & +crit',
    isInstantMove: true,
  },
  {
    id: 'shoot',
    primary: 'shoot',
    synonyms: ['shot', 'fire gun', 'bang', 'bullet', 'blam', 'pew', 'cap', 'gunshot'],
    discipline: 'gun',
    description: 'Fire a crisp high-velocity arcane slug at your target.',
    shortHint: 'Fast gun shot',
    ammoCost: 1,
    range: 34,
    damage: 38,
    element: 'silver',
  },
  {
    id: 'burst',
    primary: 'burst',
    synonyms: ['triple', 'double tap', 'rapid fire', 'auto', 'spray'],
    discipline: 'gun',
    description: 'Pump 3 staggered bullets into your target in rapid succession.',
    shortHint: '3-round burst',
    ammoCost: 3,
    range: 32,
    damage: 84,
    element: 'silver',
    cooldown: 1.0,
  },
  {
    id: 'fan',
    primary: 'fan',
    synonyms: ['fan hammer', 'volley', 'spread', 'barrage gun', 'unload', 'all shots'],
    discipline: 'gun',
    description: 'Fan the hammer, spraying every remaining round in a blinding arc!',
    shortHint: 'Unload clip',
    ammoCost: 2,
    range: 26,
    damage: 98,
    element: 'silver',
    cooldown: 1.6,
  },
  {
    id: 'snipe',
    primary: 'snipe',
    synonyms: ['headshot', 'deadeye', 'marksman', 'rail', 'longshot', 'precision', 'pierce'],
    discipline: 'gun',
    description: 'Chamber an armor-piercing runic round. Destroys aerial Wisps & bosses!',
    shortHint: 'Armor-pierce shot',
    ammoCost: 2,
    range: 46,
    damage: 86,
    element: 'silver',
    cooldown: 1.8,
  },
  {
    id: 'reload',
    primary: 'reload',
    synonyms: ['load', 'chamber', 'refill', 'ammo', 'clip'],
    discipline: 'gun',
    description: 'Spin-reload your arcane cylinder instantly to full ammo.',
    shortHint: 'Refill ammo',
    isInstantMove: true,
  },
  {
    id: 'ricochet',
    primary: 'ricochet',
    synonyms: ['bounce', 'trick shot', 'bank', 'chain shot'],
    discipline: 'gun',
    description: 'Fire a glowing silver slug that ricochets between up to 4 enemies!',
    shortHint: '4-bounce shot',
    ammoCost: 1,
    range: 30,
    damage: 46,
    element: 'silver',
    cooldown: 1.4,
  },
  {
    id: 'flare',
    primary: 'flare',
    synonyms: ['flashbang', 'blind', 'signal', 'ignite shot'],
    discipline: 'gun',
    description: 'Fire a blinding star-flare that stuns airborne foes and burns a wide zone.',
    shortHint: 'Blinding flare',
    ammoCost: 1,
    range: 28,
    damage: 34,
    element: 'fire',
    cooldown: 2.2,
  },
  {
    id: 'cannon',
    primary: 'cannon',
    synonyms: ['grenade', 'bomb', 'explosive', 'rocket', 'mortar', 'blunderbuss', 'boom'],
    discipline: 'gun',
    description: 'Lob a physics-arcing arcane cannon shell that blasts enemies sky high!',
    shortHint: 'Explosive shell',
    ammoCost: 2,
    manaCost: 12,
    range: 28,
    damage: 92,
    element: 'fire',
    cooldown: 2.6,
  },
  {
    id: 'railgun',
    primary: 'railgun',
    synonyms: ['aether rail', 'beam', 'laser', 'hyper beam', 'lance shot', 'pierce beam', 'void rail'],
    discipline: 'gun',
    description: 'Supercharge your barrel to unleash a piercing aether beam tearing through every enemy in a straight line.',
    shortHint: 'Piercing line beam',
    ammoCost: 3,
    manaCost: 18,
    range: 52,
    damage: 116,
    element: 'lightning',
    cooldown: 3.2,
  },
  {
    id: 'shadow_step',
    primary: 'shadow step',
    synonyms: ['shadowstep', 'backstab step', 'blink behind', 'phantom step', 'dark step', 'eclipse step'],
    discipline: 'gun',
    description: 'Dissolve into ink and teleport directly behind the nearest target with a potent crit buff. Combos with Execute & Snipe!',
    shortHint: 'Warp behind +crit',
    manaCost: 16,
    range: 22,
    element: 'arcane',
    cooldown: 2.4,
    isInstantMove: true,
  },

  // ======================== UTILITY ========================
  {
    id: 'potion',
    primary: 'potion',
    synonyms: ['drink', 'elixir', 'flask', 'pot', 'sip', 'vial', 'chug'],
    discipline: 'utility',
    description: 'Drink a crimson elixir to restore 55% HP and 40% Mana instantly.',
    shortHint: 'Drink elixir',
    isInstantMove: true,
  },
  {
    id: 'meditate',
    primary: 'meditate',
    synonyms: ['focus', 'breathe', 'channel', 'calm mind', 'mana', 'charge mana'],
    discipline: 'utility',
    description: 'Pulse calm energy restoring Mana and Focus rapidly.',
    shortHint: 'Restore Mana',
    cooldown: 2.5,
  },
  {
    id: 'overdrive',
    primary: 'overdrive',
    synonyms: ['unleash', 'awaken', 'limit', 'ultimate', 'super', 'ascend', 'bankai', 'burst mode'],
    discipline: 'utility',
    description: 'At 100% Overdrive: detonate a cataclysmic 4-discipline storm around you!',
    shortHint: 'Ultimate storm',
    damage: 165,
    range: 14,
    element: 'arcane',
  },
  {
    id: 'inspect',
    primary: 'inspect',
    synonyms: ['scan', 'analyze', 'weakness', 'read', 'study'],
    discipline: 'utility',
    description: 'Reveal your target\'s elemental weakness and mark them Vulnerable (+35% dmg).',
    shortHint: 'Mark +35% dmg',
    range: 40,
    cooldown: 2.5,
  },
  {
    id: 'talk',
    primary: 'talk',
    synonyms: ['speak', 'greet', 'chat', 'interact', 'converse', 'npc'],
    discipline: 'utility',
    description: 'Speak with a nearby NPC, shrine keeper, or quest giver to uncover lore and contracts.',
    shortHint: 'Talk to NPC',
    range: 8,
    isInstantMove: true,
  },
  {
    id: 'quests',
    primary: 'quests',
    synonyms: ['quest', 'journal', 'log', 'missions', 'objectives'],
    discipline: 'utility',
    description: 'Open your illuminated quest journal to review active bounties and realm objectives.',
    shortHint: 'Open quest log',
    isInstantMove: true,
  },
  {
    id: 'buy',
    primary: 'buy',
    synonyms: ['shop', 'trade', 'forge', 'upgrade', 'merchant'],
    discipline: 'utility',
    description: 'Trade with a nearby merchant or forge master to acquire relics, potions, and upgrades.',
    shortHint: 'Open shop/forge',
    range: 8,
    isInstantMove: true,
  },
  {
    id: 'fight',
    primary: 'fight',
    synonyms: ['battle', 'engage', 'enter battle', 'start battle', 'to battle', 'warp fight'],
    discipline: 'utility',
    description: 'Travel swiftly from a safe village straight into the active arena battle ahead.',
    shortHint: 'Enter battle',
    isInstantMove: true,
  },
];

// Build fast lookup map of normalized phrases -> CommandDef
const TERM_MAP = new Map<string, { cmd: CommandDef; isPrimary: boolean }>();
const ALL_TERMS: { term: string; cmd: CommandDef; isPrimary: boolean }[] = [];

for (const cmd of COMMANDS) {
  const p = normalizeText(cmd.primary);
  TERM_MAP.set(p, { cmd, isPrimary: true });
  ALL_TERMS.push({ term: p, cmd, isPrimary: true });
  for (const syn of cmd.synonyms) {
    const s = normalizeText(syn);
    if (!TERM_MAP.has(s)) {
      TERM_MAP.set(s, { cmd, isPrimary: false });
      ALL_TERMS.push({ term: s, cmd, isPrimary: false });
    }
  }
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = [];
  for (let j = 0; j <= b.length; j++) dp[j] = j;
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function parseCommand(
  rawInput: string,
  typoMode: 'forgiving' | 'strict' = 'forgiving'
): ParsedCommand | null {
  const clean = normalizeText(rawInput);
  if (!clean) return null;

  // Extract optional trailing/leading directional modifier (e.g. "dodge left", "dash forward", "jump back")
  let direction: ParsedCommand['direction'];
  let base = clean;
  const dirWords: { re: RegExp; dir: ParsedCommand['direction'] }[] = [
    { re: /\b(left|port)\b/, dir: 'left' },
    { re: /\b(right|starboard)\b/, dir: 'right' },
    { re: /\b(forward|ahead|front)\b/, dir: 'forward' },
    { re: /\b(back|backward|behind|away)\b/, dir: 'back' },
    { re: /\b(around|spin)\b/, dir: 'around' },
  ];

  // Exact match first (handles "left", "right", "turn left", "forward", "back")
  const exact = TERM_MAP.get(clean);
  if (exact) {
    return {
      command: exact.cmd,
      raw: rawInput,
      matchedTerm: clean,
      fuzzyDistance: 0,
      confidence: 1,
    };
  }

  // Strip polite prefixes ("cast fireball", "use heal", "do kick", "please run")
  base = base.replace(/^(cast|use|do|start|begin|just|please|my|the)\s+/, '').trim();
  const strippedExact = TERM_MAP.get(base);
  if (strippedExact) {
    return {
      command: strippedExact.cmd,
      raw: rawInput,
      matchedTerm: base,
      fuzzyDistance: 0,
      confidence: 1,
    };
  }

  // Try stripping directional suffix for movement combos like "dodge left" or "blink back"
  for (const d of dirWords) {
    if (d.re.test(base)) {
      const without = base.replace(d.re, '').replace(/\s+/g, ' ').trim();
      const found = TERM_MAP.get(without);
      if (found) {
        direction = d.dir;
        return {
          command: found.cmd,
          raw: rawInput,
          matchedTerm: without,
          direction,
          fuzzyDistance: 0,
          confidence: 1,
        };
      }
    }
  }

  if (typoMode === 'strict') {
    return null;
  }

  // Forgiving fuzzy match (handles minor typos like "sowrd", "firball", "rounhouse", "jumpg")
  let best: { term: string; cmd: CommandDef; dist: number } | null = null;
  const maxDist = base.length <= 3 ? 0 : base.length <= 5 ? 1 : 2;
  if (maxDist === 0) return null;

  for (const entry of ALL_TERMS) {
    if (Math.abs(entry.term.length - base.length) > maxDist) continue;
    const dist = levenshtein(base, entry.term);
    if (dist <= maxDist) {
      if (!best || dist < best.dist || (dist === best.dist && entry.isPrimary)) {
        best = { term: entry.term, cmd: entry.cmd, dist };
      }
    }
  }

  if (best) {
    return {
      command: best.cmd,
      raw: rawInput,
      matchedTerm: best.term,
      direction,
      fuzzyDistance: best.dist,
      confidence: Math.max(0.55, 1 - best.dist * 0.2),
    };
  }

  return null;
}

export function getAutocomplete(rawInput: string): CommandDef | null {
  const clean = normalizeText(rawInput);
  if (clean.length < 1) return null;

  // Prefer primary commands starting with typed text
  const primaryStart = COMMANDS.find((c) => c.primary.startsWith(clean));
  if (primaryStart) return primaryStart;

  const synStart = ALL_TERMS.find((t) => t.term.startsWith(clean));
  return synStart ? synStart.cmd : null;
}

// Precompute set of primary commands that are prefixes of a longer primary command (e.g. "meteor" -> "meteor rain")
const PRIMARY_COMMANDS_NORMALIZED = COMMANDS.map((c) => ({
  cmd: c,
  norm: normalizeText(c.primary),
}));

const PRIMARY_PREFIX_COLLISIONS = new Set<string>();
for (const a of PRIMARY_COMMANDS_NORMALIZED) {
  for (const b of PRIMARY_COMMANDS_NORMALIZED) {
    if (a.norm !== b.norm && b.norm.startsWith(a.norm)) {
      PRIMARY_PREFIX_COLLISIONS.add(a.norm);
    }
  }
}

export interface PrefixCandidate {
  command: CommandDef;
  matchedTerm: string;
  matchLen: number;
  isInstantReady: boolean;
}

/**
 * Returns live prefix-matching primary commands for Write'n'Slash style per-letter highlighting.
 */
export function getPrefixMatches(rawInput: string, limit = 5): PrefixCandidate[] {
  const clean = normalizeText(rawInput);
  if (!clean) return [];
  const results: PrefixCandidate[] = [];
  const seen = new Set<string>();

  // 1. Primary commands starting with typed prefix
  for (const { cmd, norm } of PRIMARY_COMMANDS_NORMALIZED) {
    if (norm.startsWith(clean) && !seen.has(cmd.id)) {
      seen.add(cmd.id);
      results.push({
        command: cmd,
        matchedTerm: cmd.primary,
        matchLen: clean.length,
        isInstantReady: !PRIMARY_PREFIX_COLLISIONS.has(norm),
      });
      if (results.length >= limit) return results;
    }
  }

  // 2. Fall back to matching synonyms (display primary word so player learns canonical spelling)
  for (const entry of ALL_TERMS) {
    if (!entry.isPrimary && entry.term.startsWith(clean) && !seen.has(entry.cmd.id)) {
      seen.add(entry.cmd.id);
      results.push({
        command: entry.cmd,
        matchedTerm: entry.term,
        matchLen: clean.length,
        isInstantReady: false,
      });
      if (results.length >= limit) return results;
    }
  }
  return results;
}

/**
 * Returns true if the current partial input matches the prefix of ANY valid command or synonym.
 * Used for Write'n'Slash instant red mistake feedback on the very first wrong keystroke!
 */
export function hasValidPrefix(rawInput: string): boolean {
  const clean = normalizeText(rawInput);
  if (!clean) return true;
  if (ALL_TERMS.some((t) => t.term.startsWith(clean))) return true;
  // Also allow directional starters or polite prefixes (e.g. "dodge l", "cast f")
  if (/^(cast|use|do|start|begin|just|please|my|the|dodge|dash|jump|blink|turn|look|face|move|step|walk|run)\s+/.test(clean)) {
    return true;
  }
  return false;
}

/**
 * Write'n'Slash Auto-Cast: returns the command when the player finishes typing an
 * unambiguous primary command (no longer primary command starts with it).
 */
export function getInstantMatch(rawInput: string): CommandDef | null {
  const clean = normalizeText(rawInput);
  if (!clean) return null;
  if (PRIMARY_PREFIX_COLLISIONS.has(clean)) return null;
  const hit = PRIMARY_COMMANDS_NORMALIZED.find((p) => p.norm === clean);
  return hit ? hit.cmd : null;
}

/**
 * Checks whether a spacebar should submit the current command immediately
 * (true when it's already a complete command and NOT the start of a multi-word primary command).
 */
export function shouldSpaceSubmit(rawInput: string): boolean {
  const clean = normalizeText(rawInput);
  if (!clean) return false;
  if (PRIMARY_COMMANDS_NORMALIZED.some((p) => p.norm.startsWith(clean + ' '))) {
    return false;
  }
  // Don't swallow spaces for known multi-word starters ("turn left", "cast fireball", "shadow step")
  if (/^(cast|use|do|turn|look|face|shadow|ice|frost|meteor|time|dragon|enter|start|to|fan|ready|fire|rapid|double|triple|back|blink|high|low|long|heavy|light|quick|great)$/.test(clean)) {
    return false;
  }
  return Boolean(TERM_MAP.get(clean));
}

export function computeWpm(
  charCount: number,
  elapsedMs: number,
  backspaces: number,
  critBonus = 0
): WpmResult {
  const clampedMs = Math.max(220, Math.min(elapsedMs, 8000));
  const words = Math.max(0.8, charCount / 4.2);
  const rawWpm = Math.round((words / (clampedMs / 60000)));
  const penalty = Math.min(35, backspaces * 7);
  const wpm = Math.max(12, Math.min(185, rawWpm - penalty));
  const clean = backspaces === 0;

  let tier: WpmTier = 'standard';
  let multiplier = 1.0;

  if (wpm >= 85 && clean) {
    tier = 'legendary';
    multiplier = 2.0 + critBonus;
  } else if (wpm >= 60) {
    tier = 'mastered';
    multiplier = 1.55 + critBonus * 0.7;
  } else if (wpm >= 35) {
    tier = 'swift';
    multiplier = 1.25 + critBonus * 0.4;
  }

  return { wpm, tier, multiplier, clean };
}

export const DISCIPLINE_META: Record<
  Discipline,
  { label: string; color: string; bg: string; border: string }
> = {
  move: {
    label: 'MOTION',
    color: '#7dd3fc',
    bg: 'rgba(56, 189, 248, 0.16)',
    border: 'rgba(56, 189, 248, 0.45)',
  },
  sword: {
    label: 'SWORD',
    color: '#fcd34d',
    bg: 'rgba(251, 191, 36, 0.16)',
    border: 'rgba(251, 191, 36, 0.5)',
  },
  martial: {
    label: 'MARTIAL',
    color: '#fb923c',
    bg: 'rgba(251, 146, 60, 0.16)',
    border: 'rgba(251, 146, 60, 0.5)',
  },
  magic: {
    label: 'MAGIC',
    color: '#c084fc',
    bg: 'rgba(192, 132, 252, 0.16)',
    border: 'rgba(192, 132, 252, 0.5)',
  },
  gun: {
    label: 'GUN',
    color: '#5eead4',
    bg: 'rgba(94, 234, 212, 0.16)',
    border: 'rgba(94, 234, 212, 0.5)',
  },
  utility: {
    label: 'GRIMOIRE',
    color: '#f9a8d4',
    bg: 'rgba(244, 114, 182, 0.16)',
    border: 'rgba(244, 114, 182, 0.45)',
  },
};

export interface ComboRecipe {
  id: string;
  name: string;
  steps: string;
  effect: string;
  color: string;
}

export const COMBO_RECIPES: ComboRecipe[] = [
  {
    id: 'blazing_cleave',
    name: 'Blazing Cleave',
    steps: 'ignite (or fireball) → slash / cleave',
    effect: '+80% fire cleave damage & heavy burning DoT',
    color: '#fb923c',
  },
  {
    id: 'shatter',
    name: 'Shatter',
    steps: 'freeze → kick / roundhouse / slam',
    effect: '2.4× brittle frost explosion hitting nearby enemies',
    color: '#67e8f9',
  },
  {
    id: 'superconduct',
    name: 'Superconduct',
    steps: 'freeze → lightning',
    effect: 'Massive arc lightning jumping across 4 targets & stripping armor',
    color: '#a5b4fc',
  },
  {
    id: 'meteor_drop',
    name: 'Meteor Drop',
    steps: 'jump → slam / slash / kick',
    effect: 'Plunging shockwave that launches all surrounding foes',
    color: '#fcd34d',
  },
  {
    id: 'phantom_volley',
    name: 'Phantom Volley',
    steps: 'blink / dash → shoot / fan / burst',
    effect: 'Guaranteed critical gunslinger volley with silver bursts',
    color: '#5eead4',
  },
  {
    id: 'deadeye',
    name: 'Deadeye Shot',
    steps: 'aim → snipe / shoot',
    effect: '+65% precision crit damage, shreds flying & armored targets',
    color: '#34d399',
  },
  {
    id: 'riposte',
    name: 'Perfect Riposte',
    steps: 'parry / block (during red wind-up)',
    effect: 'Stuns attacker, restores Focus + Mana, slows time!',
    color: '#f472b6',
  },
  {
    id: 'storm_sovereign',
    name: 'Storm Sovereign',
    steps: 'tempest → lightning / shock',
    effect: 'Overcharges the blade vortex into cascading sky-arcs hitting every stunned foe',
    color: '#38bdf8',
  },
  {
    id: 'crimson_eclipse',
    name: 'Crimson Eclipse',
    steps: 'shadow step → execute / snipe',
    effect: 'Guaranteed backstab crit with massive bonus vs low-HP & staggered targets',
    color: '#fb7185',
  },
  {
    id: 'shattered_sky',
    name: 'Shattered Sky',
    steps: 'frost nova → dragon kick / slam',
    effect: 'Shatters frozen rings skyward in a blazing steam-and-ice shockwave!',
    color: '#f59e0b',
  },
];

export const UPGRADE_POOL: UpgradeCard[] = [
  {
    id: 'blade_edge',
    keyword: 'edge',
    title: 'Runic Edge',
    discipline: 'sword',
    description: 'Temper your blade in star-metal for devastating cleaves and thrusts.',
    statText: '+28% Sword Damage',
    color: '#fcd34d',
    apply: (s) => { s.swordPower *= 1.28; },
  },
  {
    id: 'iron_fists',
    keyword: 'fist',
    title: 'Titan Gauntlets',
    discipline: 'martial',
    description: 'Channel seismic chi into every kick, palm strike, and uppercut.',
    statText: '+30% Martial Damage',
    color: '#fb923c',
    apply: (s) => { s.martialPower *= 1.3; },
  },
  {
    id: 'archmage',
    keyword: 'arcana',
    title: 'Archmage Sigil',
    discipline: 'magic',
    description: 'Expand your mana wellspring and amplify elemental incantations.',
    statText: '+28% Magic Damage · +30 Max Mana',
    color: '#c084fc',
    apply: (s) => {
      s.magicPower *= 1.28;
      s.maxMana += 30;
      s.manaRegen += 2.2;
    },
  },
  {
    id: 'gunslinger',
    keyword: 'trigger',
    title: 'Aether Cylinder',
    discipline: 'gun',
    description: 'Upgrade your twin flintlocks with extra chambers and silver slugs.',
    statText: '+28% Gun Damage · +2 Max Ammo',
    color: '#5eead4',
    apply: (s) => {
      s.gunPower *= 1.28;
      s.maxAmmo += 2;
    },
  },
  {
    id: 'swift_quill',
    keyword: 'quill',
    title: 'Quicksilver Mind',
    discipline: 'all',
    description: 'Faster typing unlocks even deadlier legendary strikes.',
    statText: '+30% WPM Crit Bonus · +25% Focus Regen',
    color: '#7dd3fc',
    apply: (s) => {
      s.wpmCritBonus += 0.3;
      s.focusRegen *= 1.25;
    },
  },
  {
    id: 'chrono_lens',
    keyword: 'chrono',
    title: 'Chrono Lens',
    discipline: 'all',
    description: 'Time bends deeper whenever you begin typing a command.',
    statText: 'Deeper Slow-Mo · +25 Max Focus',
    color: '#a5b4fc',
    apply: (s) => {
      s.focusSlowScale = Math.max(0.18, s.focusSlowScale - 0.08);
      s.maxFocus += 25;
    },
  },
  {
    id: 'vitality',
    keyword: 'vigor',
    title: 'Phoenix Heart',
    discipline: 'all',
    description: 'Forge unyielding stamina and siphon life from fallen foes.',
    statText: '+40 Max HP · +5% Lifesteal',
    color: '#f87171',
    apply: (s) => {
      s.maxHp += 40;
      s.lifesteal += 0.05;
    },
  },
  {
    id: 'windstep',
    keyword: 'wind',
    title: 'Gale Striders',
    discipline: 'move',
    description: 'Glide across the battlefield at blinding speed with stronger armor.',
    statText: '+18% Move Speed · +12% Armor',
    color: '#6ee7b7',
    apply: (s) => {
      s.moveSpeedMult += 0.18;
      s.armor = Math.min(0.55, s.armor + 0.12);
    },
  },
  {
    id: 'wellspring',
    keyword: 'well',
    title: 'Mana Wellspring',
    discipline: 'magic',
    description: 'Weave relentless spell chains without ever running dry.',
    statText: '+45 Max Mana · +4.5 Mana/s',
    color: '#e879f9',
    apply: (s) => {
      s.maxMana += 45;
      s.manaRegen += 4.5;
    },
  },
];
