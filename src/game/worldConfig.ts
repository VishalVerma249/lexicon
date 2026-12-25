import { BiomeId } from './types';

export type RegionId =
  | 'oakhaven'
  | 'road1'
  | 'courtyard'
  | 'bridge1'
  | 'grove'
  | 'bridge2'
  | 'citadel';

export type RegionKind = 'hub' | 'road' | 'city' | 'bridge' | 'arena' | 'citadel';

export interface WorldRegion {
  id: RegionId;
  name: string;
  shortName: string;
  biome: BiomeId;
  kind: RegionKind;
  safeZone: boolean;
  /** Center Z coordinate in the open-world spine (South +Z -> North -Z). */
  z: number;
  /** Southern boundary (greater Z). */
  zMax: number;
  /** Northern boundary (lesser Z). */
  zMin: number;
  /** Circular arena/hub radius in meters (present for hub/city/arena/citadel). */
  radius?: number;
  /** Corridor width in meters (present for road/bridge). */
  width?: number;
  /** Half-width in meters for minimap/bounds rendering. */
  halfWidth: number;
  color: string;
  accentColor: string;
  description: string;
  landmarks: string[];
  bossName?: string;
}

export interface NpcSpot {
  id: string;
  name: string;
  title: string;
  regionId: RegionId;
  x: number;
  z: number;
  hasQuest: boolean;
  color: string;
  /** Optional curated coordinate on the 0..100 WorldMapModal cartography plate. */
  mapX: number;
  mapY: number;
}

export interface WaystoneSpot {
  id: string;
  name: string;
  regionId: RegionId;
  x: number;
  z: number;
  color: string;
  /** Optional curated coordinate on the 0..100 WorldMapModal cartography plate. */
  mapX: number;
  mapY: number;
}

export interface TravelConnection {
  from: RegionId;
  to: RegionId;
  via: string;
  distanceMeters: number;
  hazard?: 'river' | 'magma' | 'patrol';
}

export interface WorldBounds {
  minX: number;
  maxX: number;
  spanX: number;
  minZ: number;
  maxZ: number;
  spanZ: number;
  totalLengthMeters: number;
}

/**
 * Shared coordinate frame for the ~340m South (+Z) -> North (-Z) open-world spine.
 * Minimap renders z: +108 (bottom) -> -182 (top) and x: -28 (left) -> +28 (right).
 */
export const WORLD_BOUNDS: WorldBounds = {
  minX: -28,
  maxX: 28,
  spanX: 56,
  minZ: -182,
  maxZ: 108,
  spanZ: 290,
  totalLengthMeters: 340,
};

/**
 * Single source of truth for all 7 interconnected regions from Oakhaven Village
 * in the South (+Z) to the Ashen Citadel in the North (-Z).
 */
export const REALM_REGIONS: WorldRegion[] = [
  {
    id: 'oakhaven',
    name: 'Oakhaven Village',
    shortName: 'Oakhaven',
    biome: 'valdoria',
    kind: 'hub',
    safeZone: true,
    z: 82,
    zMax: 106,
    zMin: 58,
    radius: 24,
    halfWidth: 24,
    color: '#f5c76b',
    accentColor: '#fde68a',
    description:
      'A lantern-lit sanctuary hub nestled south of the capital, home to timber cottages, a glowing forge, an apothecary, and the realm quest board.',
    landmarks: ['Cottages', 'Forge', 'Apothecary', 'Quest Board'],
  },
  {
    id: 'road1',
    name: "Lantern King's Road",
    shortName: 'Lantern Rd',
    biome: 'valdoria',
    kind: 'road',
    safeZone: true,
    z: 40,
    zMax: 58,
    zMin: 22,
    width: 10,
    halfWidth: 5,
    color: '#e8b85c',
    accentColor: '#fef08a',
    description:
      'A carved royal stone causeway lined with golden lanterns linking Oakhaven Village to the gates of Valdoria City.',
    landmarks: ['Royal Lanterns', 'Milestone Stones'],
  },
  {
    id: 'courtyard',
    name: 'Valdoria City & Courtyard',
    shortName: 'Valdoria',
    biome: 'valdoria',
    kind: 'city',
    safeZone: false,
    z: 0,
    zMax: 22,
    zMin: -21,
    radius: 26,
    halfWidth: 26,
    color: '#f5c76b',
    accentColor: '#fcd34d',
    description:
      'The grand market plaza of Valdoria featuring a central fountain, towering watchtowers, and sunlit flagstones now stalked by shades.',
    landmarks: ['Market Plaza', 'Fountain', 'Watchtowers'],
    bossName: 'Varnok, The Iron Warden',
  },
  {
    id: 'bridge1',
    name: 'Mirror River Bridge',
    shortName: 'Mirror Br.',
    biome: 'grove',
    kind: 'bridge',
    safeZone: false,
    z: -39,
    zMax: -21,
    zMin: -57,
    width: 10.4,
    halfWidth: 5.2,
    color: '#2dd4bf',
    accentColor: '#99f6e4',
    description:
      'An ancient arched bridge spanning the luminous Mirror River between Valdoria City and the Whispering Grove.',
    landmarks: ['River Arches', 'Lantern Pylons'],
  },
  {
    id: 'grove',
    name: 'Whispering Grove',
    shortName: 'Grove',
    biome: 'grove',
    kind: 'arena',
    safeZone: false,
    z: -78,
    zMax: -57,
    zMin: -99,
    radius: 24,
    halfWidth: 24,
    color: '#4ade80',
    accentColor: '#86efac',
    description:
      'An ancient translucent forest awash in emerald light, home to Oracle Elowen and the humming Shrine Waystone.',
    landmarks: ['Translucent Canopy', 'Shrine Waystone', 'Standing Stones'],
    bossName: 'Sylvara, The Storm Weaver',
  },
  {
    id: 'bridge2',
    name: 'Ashen Causeway',
    shortName: 'Causeway',
    biome: 'citadel',
    kind: 'bridge',
    safeZone: false,
    z: -117,
    zMax: -99,
    zMin: -135,
    width: 10.4,
    halfWidth: 5.2,
    color: '#fb923c',
    accentColor: '#fed7aa',
    description:
      'A scorched obsidian span suspended directly over a boiling magma gorge guarding the Citadel approach.',
    landmarks: ['Magma Gorge', 'Obsidian Parapets'],
  },
  {
    id: 'citadel',
    name: 'Ashen Citadel',
    shortName: 'Citadel',
    biome: 'citadel',
    kind: 'citadel',
    safeZone: false,
    z: -156,
    zMax: -135,
    zMin: -182,
    radius: 24,
    halfWidth: 24,
    color: '#ff7a45',
    accentColor: '#fdba74',
    description:
      'The towering obsidian fortress north of the magma gorge where Malakor holds court beside the eclipsed throne.',
    landmarks: ['Obsidian Throne', 'Volcanic Spires', 'Eclipse Hall'],
    bossName: 'Malakor, Sovereign of Silence',
  },
];

export const REGION_BY_ID: Record<RegionId, WorldRegion> = REALM_REGIONS.reduce(
  (acc, region) => {
    acc[region.id] = region;
    return acc;
  },
  {} as Record<RegionId, WorldRegion>
);

export const NPC_SPOTS: NpcSpot[] = [
  {
    id: 'seris',
    name: 'Elder Seris',
    title: 'Keeper of the Archive',
    regionId: 'oakhaven',
    x: 0,
    z: 68,
    hasQuest: true,
    color: '#fcd34d',
    mapX: 15.2,
    mapY: 77.2,
  },
  {
    id: 'torin',
    name: 'Torin',
    title: 'Village Smith',
    regionId: 'oakhaven',
    x: -8,
    z: 78,
    hasQuest: false,
    color: '#fb923c',
    mapX: 14.8,
    mapY: 81.2,
  },
  {
    id: 'mira',
    name: 'Mira',
    title: 'Apothecary',
    regionId: 'oakhaven',
    x: 8,
    z: 78,
    hasQuest: false,
    color: '#6ee7b7',
    mapX: 21.8,
    mapY: 80.5,
  },
  {
    id: 'garret',
    name: 'Captain Garret',
    title: 'Courtyard Commander',
    regionId: 'courtyard',
    x: -10,
    z: 14,
    hasQuest: true,
    color: '#f5c76b',
    mapX: 16.2,
    mapY: 57.6,
  },
  {
    id: 'elowen',
    name: 'Oracle Elowen',
    title: 'Seer of the Canopy',
    regionId: 'grove',
    x: 11,
    z: -72,
    hasQuest: true,
    color: '#4ade80',
    mapX: 56.6,
    mapY: 42.6,
  },
  {
    id: 'vance',
    name: 'Scholar Vance',
    title: 'Ashen Chronicler',
    regionId: 'citadel',
    x: -9,
    z: -142,
    hasQuest: true,
    color: '#fdba74',
    mapX: 80.2,
    mapY: 44.5,
  },
];

export const WAYSTONE_SPOTS: WaystoneSpot[] = [
  {
    id: 'ws_oakhaven',
    name: 'Oakhaven Square',
    regionId: 'oakhaven',
    x: 0,
    z: 86,
    color: '#fde68a',
    mapX: 18.4,
    mapY: 79.4,
  },
  {
    id: 'ws_courtyard',
    name: 'Valdoria Fountain',
    regionId: 'courtyard',
    x: 0,
    z: 0,
    color: '#7dd3fc',
    mapX: 18.2,
    mapY: 54.4,
  },
  {
    id: 'ws_grove',
    name: 'Whispering Shrine',
    regionId: 'grove',
    x: -12,
    z: -78,
    color: '#5eead4',
    mapX: 52.8,
    mapY: 45.6,
  },
  {
    id: 'ws_citadel',
    name: 'Citadel Threshold',
    regionId: 'citadel',
    x: 0,
    z: -139,
    color: '#fb923c',
    mapX: 77.2,
    mapY: 50.8,
  },
];

export const TRAVEL_CONNECTIONS: TravelConnection[] = [
  { from: 'oakhaven', to: 'road1', via: "Lantern King's Road", distanceMeters: 42 },
  { from: 'road1', to: 'courtyard', via: 'South Gate Plaza', distanceMeters: 40 },
  {
    from: 'courtyard',
    to: 'bridge1',
    via: 'Mirror River Bridge',
    distanceMeters: 39,
    hazard: 'river',
  },
  { from: 'bridge1', to: 'grove', via: 'Emerald Arch', distanceMeters: 39, hazard: 'river' },
  {
    from: 'grove',
    to: 'bridge2',
    via: 'Ashen Causeway',
    distanceMeters: 39,
    hazard: 'magma',
  },
  {
    from: 'bridge2',
    to: 'citadel',
    via: 'Obsidian Threshold',
    distanceMeters: 39,
    hazard: 'magma',
  },
];

/** Returns the region object containing world coordinate `z`. */
export function getRegionByZ(z: number): WorldRegion {
  if (z >= 58) return REGION_BY_ID.oakhaven;
  if (z >= 22) return REGION_BY_ID.road1;
  if (z >= -21) return REGION_BY_ID.courtyard;
  if (z >= -57) return REGION_BY_ID.bridge1;
  if (z >= -99) return REGION_BY_ID.grove;
  if (z >= -135) return REGION_BY_ID.bridge2;
  return REGION_BY_ID.citadel;
}

/** Returns the full canonical region name for world coordinate `z`. */
export function getRegionName(z: number): string {
  return getRegionByZ(z).name;
}

/** Returns a compact label suitable for narrow HUD headers/minimap. */
export function getShortRegionName(z: number): string {
  return getRegionByZ(z).shortName;
}

/** Returns true when `z` lies within a safe non-combat sanctuary region. */
export function isSafeZone(z: number): boolean {
  return getRegionByZ(z).safeZone;
}

/** Returns directly neighboring regions along the open-world spine. */
export function getConnectedRegions(regionId: RegionId): WorldRegion[] {
  const connectedIds = new Set<RegionId>();
  for (const edge of TRAVEL_CONNECTIONS) {
    if (edge.from === regionId) connectedIds.add(edge.to);
    if (edge.to === regionId) connectedIds.add(edge.from);
  }
  return Array.from(connectedIds).map((id) => REGION_BY_ID[id]);
}

/** Returns all named NPC placements stationed inside the specified region. */
export function getNpcsInRegion(regionId: RegionId): NpcSpot[] {
  return NPC_SPOTS.filter((npc) => npc.regionId === regionId);
}
