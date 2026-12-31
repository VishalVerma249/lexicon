import React, { useState } from 'react';
import {
  Check,
  Compass,
  Crown,
  Flame,
  Lock,
  Map as MapIcon,
  Shield,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { MAP_BIOME_LABELS, MapNode, WORLD_MAP_NODES } from '../game/story';
import { EnemyKind, GameMode } from '../game/types';
import { NPC_SPOTS, WAYSTONE_SPOTS, WORLD_BOUNDS } from '../game/worldConfig';

export interface WorldMapNpcMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  hasQuest?: boolean;
}

interface Props {
  unlockedNodes: string[];
  completedNodes: string[];
  currentNodeId: string | null;
  onSelectNode: (node: MapNode) => void;
  onStartMode: (mode: GameMode) => void;
  onClose: () => void;
  worldNpcs?: WorldMapNpcMarker[];
}

const ENEMY_META: Record<EnemyKind, { label: string; color: string; isBoss?: boolean }> = {
  stalker: { label: 'Shade Stalker', color: '#cbd5e1' },
  golem: { label: 'Stone Golem', color: '#fb923c' },
  wisp: { label: 'Arcane Wisp', color: '#7dd3fc' },
  acolyte: { label: 'Runic Acolyte', color: '#c084fc' },
  boss_warden: { label: 'Varnok', color: '#f87171', isBoss: true },
  boss_weaver: { label: 'Sylvara', color: '#4ade80', isBoss: true },
  boss_sovereign: { label: 'Malakor', color: '#fb7185', isBoss: true },
};

const CompassRose: React.FC = () => (
  <svg viewBox="0 0 100 100" className="w-16 h-16 md:w-20 md:h-20 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]" fill="none" aria-hidden="true">
    {/* Outer gilded rings */}
    <circle cx="50" cy="50" r="36" stroke="rgba(245,199,107,0.45)" strokeWidth="1" />
    <circle cx="50" cy="50" r="31.5" stroke="rgba(245,199,107,0.28)" strokeWidth="0.7" strokeDasharray="2 3" />
    <circle cx="50" cy="50" r="18" stroke="rgba(245,199,107,0.35)" strokeWidth="0.8" />
    {/* Degree tick marks */}
    {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
      <line
        key={deg}
        x1="50"
        y1="14"
        x2="50"
        y2={deg % 90 === 0 ? '20' : '18'}
        stroke="rgba(245,199,107,0.65)"
        strokeWidth={deg % 90 === 0 ? '1.3' : '0.8'}
        transform={`rotate(${deg} 50 50)`}
      />
    ))}
    {/* Minor diagonal star points */}
    <path d="M50 50 L32 32 L44 44 Z" fill="rgba(245,199,107,0.45)" />
    <path d="M50 50 L32 32 L44 56 Z" fill="rgba(181,141,63,0.18)" />
    <path d="M50 50 L68 32 L56 44 Z" fill="rgba(245,199,107,0.45)" />
    <path d="M50 50 L68 68 L56 56 Z" fill="rgba(245,199,107,0.45)" />
    <path d="M50 50 L32 68 L44 56 Z" fill="rgba(245,199,107,0.45)" />
    {/* Cardinal North / South / East / West needles */}
    <path d="M50 18 L55 50 L50 45.5 Z" fill="#fde68a" />
    <path d="M50 18 L45 50 L50 45.5 Z" fill="#b58d3f" />
    <path d="M50 82 L45 50 L50 54.5 Z" fill="#d9b060" />
    <path d="M50 82 L55 50 L50 54.5 Z" fill="#7c5d26" />
    <path d="M82 50 L50 45 L54.5 50 Z" fill="#d9b060" />
    <path d="M82 50 L50 55 L54.5 50 Z" fill="#7c5d26" />
    <path d="M18 50 L50 55 L45.5 50 Z" fill="#d9b060" />
    <path d="M18 50 L50 45 L45.5 50 Z" fill="#7c5d26" />
    {/* Center jewel */}
    <circle cx="50" cy="50" r="4.2" fill="#12141f" stroke="#fde68a" strokeWidth="1.2" />
    <circle cx="50" cy="50" r="1.7" fill="#fde68a" />
    {/* Cardinal labels cleanly outside the outer ring */}
    <text x="50" y="9.5" textAnchor="middle" fill="#fde68a" fontSize="8" fontFamily="Cinzel, serif" fontWeight="700">N</text>
    <text x="50" y="96" textAnchor="middle" fill="rgba(245,199,107,0.75)" fontSize="6.5" fontFamily="Cinzel, serif">S</text>
    <text x="94.5" y="52.5" textAnchor="middle" fill="rgba(245,199,107,0.75)" fontSize="6.5" fontFamily="Cinzel, serif">E</text>
    <text x="5.5" y="52.5" textAnchor="middle" fill="rgba(245,199,107,0.75)" fontSize="6.5" fontFamily="Cinzel, serif">W</text>
  </svg>
);

const Peak: React.FC<{ x: number; y: number; w: number; h: number; lit: string; dark: string }> = ({
  x,
  y,
  w,
  h,
  lit,
  dark,
}) => (
  <g>
    <polygon points={`${x},${y - h} ${x - w},${y} ${x - w * 0.12},${y}`} fill={lit} />
    <polygon points={`${x},${y - h} ${x + w},${y} ${x - w * 0.12},${y}`} fill={dark} />
    <polyline
      points={`${x - w},${y} ${x},${y - h} ${x + w},${y}`}
      fill="none"
      stroke="rgba(255,240,200,0.22)"
      strokeWidth="0.16"
    />
  </g>
);

export const WorldMapModal: React.FC<Props> = ({
  unlockedNodes,
  completedNodes,
  currentNodeId,
  onSelectNode,
  onStartMode,
  onClose,
  worldNpcs,
}) => {
  const defaultSel =
    WORLD_MAP_NODES.find((n) => n.id === currentNodeId) ??
    WORLD_MAP_NODES.find((n) => unlockedNodes.includes(n.id) && !completedNodes.includes(n.id)) ??
    WORLD_MAP_NODES[0];

  const [selectedId, setSelectedId] = useState(defaultSel.id);
  const selected = WORLD_MAP_NODES.find((n) => n.id === selectedId) ?? WORLD_MAP_NODES[0];
  const isUnlocked = unlockedNodes.includes(selected.id);
  const isDone = completedNodes.includes(selected.id);

  const biomeColors: Record<string, string> = {
    valdoria: '#f5c76b',
    grove: '#4ade80',
    citadel: '#ff6b35',
  };

  // Group enemy counts for clean badges
  const enemyCounts = Array.from(
    selected.enemies.reduce((acc, kind) => {
      acc.set(kind, (acc.get(kind) ?? 0) + 1);
      return acc;
    }, new Map<EnemyKind, number>())
  );

  const selectedAccent = biomeColors[selected.biome];

  // Subtle emerald forest canopy clusters for Whispering Grove (Act II)
  const canopyDots: { cx: number; cy: number; r: number; o: number }[] = [
    { cx: 43, cy: 27, r: 1.5, o: 0.34 }, { cx: 45.5, cy: 25, r: 1.9, o: 0.3 }, { cx: 48.5, cy: 27.5, r: 1.3, o: 0.36 },
    { cx: 42.5, cy: 48, r: 1.6, o: 0.28 }, { cx: 45, cy: 52, r: 2.1, o: 0.32 }, { cx: 48, cy: 50, r: 1.4, o: 0.28 },
    { cx: 51, cy: 64, r: 1.8, o: 0.3 }, { cx: 53.5, cy: 68, r: 2.2, o: 0.34 }, { cx: 49, cy: 71, r: 1.5, o: 0.26 },
    { cx: 54, cy: 29, r: 1.7, o: 0.32 }, { cx: 57, cy: 26.5, r: 2.1, o: 0.3 }, { cx: 60, cy: 29.5, r: 1.5, o: 0.28 },
    { cx: 62.5, cy: 44, r: 1.8, o: 0.29 }, { cx: 65, cy: 47, r: 1.4, o: 0.35 }, { cx: 66.5, cy: 43, r: 1.2, o: 0.26 },
    { cx: 63, cy: 69, r: 2.0, o: 0.32 }, { cx: 66.5, cy: 72, r: 1.6, o: 0.28 }, { cx: 69.5, cy: 66, r: 1.8, o: 0.3 },
    { cx: 56, cy: 74, r: 1.5, o: 0.24 }, { cx: 60, cy: 76, r: 1.3, o: 0.26 }, { cx: 52, cy: 45, r: 1.2, o: 0.24 },
    { cx: 44, cy: 76, r: 1.7, o: 0.28 }, { cx: 46.5, cy: 79, r: 1.2, o: 0.22 }, { cx: 64, cy: 24, r: 1.4, o: 0.27 },
    { cx: 49.5, cy: 41.5, r: 1.3, o: 0.3 }, { cx: 55.2, cy: 36, r: 1.6, o: 0.3 }, { cx: 61.8, cy: 38.5, r: 1.3, o: 0.28 },
    { cx: 47.2, cy: 58.2, r: 1.5, o: 0.3 }, { cx: 67.2, cy: 56, r: 1.7, o: 0.29 }, { cx: 64.5, cy: 62, r: 1.5, o: 0.27 },
  ];

  // Resolve NPC overlays onto the 0..100 cartography plate (matching canonical spots when available)
  const mapNpcMarkers = (worldNpcs ?? NPC_SPOTS).map((npc) => {
    const canonical = NPC_SPOTS.find((spot) => spot.id === npc.id);
    if (canonical) {
      return {
        id: npc.id,
        name: npc.name,
        hasQuest: npc.hasQuest ?? canonical.hasQuest,
        mapX: canonical.mapX,
        mapY: canonical.mapY,
        color: canonical.color,
      };
    }
    // Fallback projection for any dynamic NPC passed from gameplay
    const tZ = Math.max(0, Math.min(1, (WORLD_BOUNDS.maxZ - npc.z) / WORLD_BOUNDS.spanZ));
    const mapX = Math.max(8, Math.min(92, 12 + tZ * 80));
    const mapY = Math.max(22, Math.min(82, 54 + (npc.x / WORLD_BOUNDS.maxX) * 14));
    return {
      id: npc.id,
      name: npc.name,
      hasQuest: !!npc.hasQuest,
      mapX,
      mapY,
      color: '#7dd3fc',
    };
  });

  // Progress line connecting each node smoothly
  const buildRoadPath = (a: MapNode, b: MapNode) => {
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2 + (a.y < b.y ? -4 : 4);
    return `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-2 sm:p-3 md:p-5 lex-backdrop-enter">
      <div className="lex-panel lex-panel-glow lex-modal-enter rounded-2xl sm:rounded-3xl w-[min(1140px,97vw)] max-h-[92dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 px-4 py-3 sm:px-6 sm:py-4 border-b border-amber-300/20 bg-gradient-to-r from-[#131118] via-[#101320] to-[#171014]">
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center border border-amber-300/40 bg-amber-400/10 shadow-[0_0_16px_rgba(245,199,107,0.18)] shrink-0">
              <MapIcon className="w-4 h-4 sm:w-5 sm:h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-black text-base sm:text-xl tracking-[0.14em] sm:tracking-[0.2em] text-amber-100 leading-tight truncate">
                REALM OF VALDORIA
              </h2>
              <p className="text-[10px] sm:text-[11px] text-amber-100/60 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                <span>
                  <span className="text-amber-300 font-semibold">{completedNodes.length}</span> /{' '}
                  {WORLD_MAP_NODES.length} seals reclaimed
                </span>
                <span className="text-amber-300/35 hidden sm:inline">◆</span>
                <span className="hidden sm:inline">Chart your path to the Obsidian Throne</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => onStartMode('dojo')}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-sky-500/12 border border-sky-400/40 text-sky-200 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider hover:bg-sky-500/25 transition cursor-pointer"
            >
              Dojo
            </button>
            <button
              onClick={() => onStartMode('endless')}
              className="px-2.5 sm:px-3.5 py-1.5 rounded-lg bg-purple-500/12 border border-purple-400/40 text-purple-200 text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider hover:bg-purple-500/25 transition cursor-pointer"
            >
              Endless
            </button>
            <button
              onClick={onClose}
              className="rounded-xl p-1.5 sm:p-2 hover:bg-white/10 text-amber-100 transition cursor-pointer"
              aria-label="Close World Map"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main Content: Cartography Map Plate + Stage Dossier */}
        <div className="flex flex-col lg:grid lg:grid-cols-3 flex-1 overflow-y-auto lg:overflow-hidden lex-scroll">
          {/* Illustrated Fantasy Cartography Plate (horizontally scrollable on mobile so nodes/labels never overlap) */}
          <div className="shrink-0 lg:shrink lg:col-span-2 relative overflow-x-auto lg:overflow-hidden lex-scroll-x bg-[#0a0c14] border-b lg:border-b-0 lg:border-r border-amber-300/20 select-none">
            <div className="relative min-w-[700px] lg:min-w-0 w-full h-[300px] sm:h-[360px] lg:h-full lg:min-h-[480px] overflow-hidden">
            {/* Layered parchment-dark biome wash */}
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 38% 58% at 21% 56%, rgba(245,199,107,0.19) 0%, rgba(160,115,48,0.06) 55%, transparent 78%), radial-gradient(ellipse 34% 62% at 55% 48%, rgba(74,222,128,0.17) 0%, rgba(16,110,74,0.07) 52%, transparent 76%), radial-gradient(ellipse 30% 60% at 86% 50%, rgba(255,86,38,0.22) 0%, rgba(130,30,18,0.09) 52%, transparent 78%), linear-gradient(180deg, #101320 0%, #0a0c14 55%, #0c0a12 100%)',
              }}
            />

            {/* Cartographic SVG Layer (coordinate space 0..100 matches CSS % nodes pixel-for-pixel) */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <defs>
                <filter id="magmaGlow" x="-30%" y="-30%" width="160%" height="160%">
                  <feGaussianBlur stdDeviation="0.65" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
                <linearGradient id="mirrorRiver" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.1" />
                  <stop offset="28%" stopColor="#67e8f9" stopOpacity="0.45" />
                  <stop offset="68%" stopColor="#38bdf8" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#1e3a5f" stopOpacity="0.12" />
                </linearGradient>
                <linearGradient id="magmaVein" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#fb923c" stopOpacity="0.85" />
                  <stop offset="50%" stopColor="#f97316" stopOpacity="0.95" />
                  <stop offset="100%" stopColor="#ef4444" stopOpacity="0.65" />
                </linearGradient>
              </defs>

              {/* Subtle latitude & rhumb graticule */}
              {[22, 42, 62, 82].map((y) => (
                <path
                  key={`lat-${y}`}
                  d={`M 0 ${y} Q 50 ${y + (y % 40 === 2 ? -2.2 : 2.2)} 100 ${y}`}
                  stroke="rgba(245,199,107,0.065)"
                  strokeWidth="0.18"
                  fill="none"
                />
              ))}
              {[20, 39, 58, 74, 90].map((x) => (
                <line
                  key={`lon-${x}`}
                  x1={x}
                  y1="0"
                  x2={x}
                  y2="100"
                  stroke="rgba(245,199,107,0.045)"
                  strokeWidth="0.16"
                />
              ))}

              {/* Subtle biome border dividers */}
              <path
                d="M 38.5 6 C 40 22, 36.5 34, 39.5 49 C 42 63, 37.5 76, 40.5 96"
                stroke="rgba(245,199,107,0.16)"
                strokeWidth="0.3"
                strokeDasharray="1.2 1.8"
                fill="none"
              />
              <path
                d="M 73.5 6 C 72 24, 75 38, 72.5 52 C 70.5 66, 75 78, 72 96"
                stroke="rgba(255,138,91,0.18)"
                strokeWidth="0.3"
                strokeDasharray="1.2 1.8"
                fill="none"
              />

              {/* Topography contour lines — Valdoria Highlands (Act I) */}
              <path d="M 3 52 C 7 38, 16 28, 28 32 C 35 35, 36 52, 33 68 C 29 82, 11 86, 5 74 Z" fill="none" stroke="rgba(245,199,107,0.13)" strokeWidth="0.28" />
              <path d="M 6.5 56 C 10 42, 18 35, 27 38 C 32 41, 32.5 55, 29.5 66 C 26 76, 13 79, 8.5 69 Z" fill="rgba(245,199,107,0.03)" stroke="rgba(245,199,107,0.11)" strokeWidth="0.22" />
              <path d="M 10 58 C 13 48, 20 43, 25 46 C 28.5 49, 28 58, 25 65 C 22 71, 14 73, 11 66 Z" fill="none" stroke="rgba(245,199,107,0.09)" strokeWidth="0.18" />

              {/* Topography contour lines — Whispering Grove Basin (Act II) */}
              <path d="M 41 38 C 43 24, 57 20, 68 26 C 72 34, 71 58, 66 74 C 58 84, 44 80, 41 64 Z" fill="rgba(74,222,128,0.03)" stroke="rgba(74,222,128,0.14)" strokeWidth="0.26" />
              <path d="M 45 41 C 48 30, 58 28, 65 34 C 68 42, 66 57, 62 67 C 56 73, 47 70, 45 58 Z" fill="none" stroke="rgba(74,222,128,0.1)" strokeWidth="0.2" />

              {/* Topography contour lines — Ashen Citadel Caldera (Act III) */}
              <path d="M 75 42 C 78 24, 89 20, 97 32 C 99 50, 96 72, 87 76 C 78 74, 74 58, 75 42 Z" fill="rgba(255,90,40,0.04)" stroke="rgba(255,115,65,0.16)" strokeWidth="0.28" />
              <path d="M 79 44 C 81 32, 89 29, 94 38 C 95.5 51, 93 64, 87 67 C 81 65, 78.5 54, 79 44 Z" fill="none" stroke="rgba(255,115,65,0.12)" strokeWidth="0.2" />

              {/* Winding Mirror River Ribbon between Act I & II */}
              <path
                d="M 35.5 0 C 37 14, 43 22, 39 36 C 35 50, 43.5 60, 40.5 76 C 38.5 87, 36.5 93, 38 100"
                fill="none"
                stroke="rgba(56,189,248,0.16)"
                strokeWidth="2.8"
                strokeLinecap="round"
              />
              <path
                d="M 35.5 0 C 37 14, 43 22, 39 36 C 35 50, 43.5 60, 40.5 76 C 38.5 87, 36.5 93, 38 100"
                fill="none"
                stroke="url(#mirrorRiver)"
                strokeWidth="1.25"
                strokeLinecap="round"
              />
              <path
                d="M 35.5 0 C 37 14, 43 22, 39 36 C 35 50, 43.5 60, 40.5 76 C 38.5 87, 36.5 93, 38 100"
                fill="none"
                stroke="rgba(224,242,254,0.38)"
                strokeWidth="0.22"
                strokeDasharray="1.8 2.6"
              />

              {/* Subtle Mirror River cartographic label */}
              <text
                x="39.4"
                y="84"
                fill="rgba(125,211,252,0.44)"
                fontSize="1.9"
                fontFamily="Cinzel, serif"
                letterSpacing="0.35"
                transform="rotate(-76 39.4 84)"
              >
                MIRROR RIVER
              </text>

              {/* Glowing Magma Fissures across Ashen Citadel */}
              <g filter="url(#magmaGlow)">
                <path
                  d="M 75 70 L 79 65 L 82 68 L 87 63 L 91 66 L 96 60"
                  fill="none"
                  stroke="url(#magmaVein)"
                  strokeWidth="0.48"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M 87 63 L 89 58 L 93 55"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="0.26"
                  opacity="0.76"
                  strokeLinecap="round"
                />
                <path
                  d="M 76 46 L 80 49 L 83 45 L 88 47 L 94 42"
                  fill="none"
                  stroke="url(#magmaVein)"
                  strokeWidth="0.38"
                  opacity="0.75"
                  strokeLinecap="round"
                />
                <path
                  d="M 71 42 L 73.5 47 L 76.2 52 L 74.5 58"
                  fill="none"
                  stroke="url(#magmaVein)"
                  strokeWidth="0.42"
                  opacity="0.78"
                  strokeLinecap="round"
                />
                <path
                  d="M 88 47 L 91 51"
                  fill="none"
                  stroke="#fde047"
                  strokeWidth="0.22"
                  opacity="0.65"
                />
                <path
                  d="M 82 68 L 83 75 L 86 80"
                  fill="none"
                  stroke="#f97316"
                  strokeWidth="0.3"
                  opacity="0.7"
                  strokeLinecap="round"
                />
              </g>

              {/* Oakhaven Village Cottages, Hearth Glow & Lantern King's Road */}
              <g>
                {/* Soft sanctuary ground wash */}
                <ellipse cx="18.3" cy="79.5" rx="6.5" ry="4.4" fill="rgba(245,199,107,0.08)" stroke="rgba(245,199,107,0.22)" strokeWidth="0.22" strokeDasharray="0.9 1.1" />
                {/* Winding Lantern King's Road from Oakhaven -> Valdoria Courtyard */}
                <path
                  d="M 18.1 77.8 Q 14.5 74.6 12 66"
                  fill="none"
                  stroke="rgba(5,7,14,0.82)"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
                <path
                  d="M 18.1 77.8 Q 14.5 74.6 12 66"
                  fill="none"
                  stroke="#f5c76b"
                  strokeWidth="0.52"
                  strokeDasharray="1.1 0.9"
                  opacity="0.9"
                  strokeLinecap="round"
                />
                {/* Tiny golden lantern pips along Lantern Road */}
                <circle cx="15.8" cy="75.3" r="0.38" fill="#fef08a" opacity="0.9" />
                <circle cx="14.1" cy="72.4" r="0.35" fill="#fde68a" opacity="0.85" />
                <circle cx="12.9" cy="69.5" r="0.35" fill="#fde68a" opacity="0.8" />
                {/* Cottage 1 (left - Forge) */}
                <rect x="15.1" y="79.4" width="2.0" height="1.5" rx="0.15" fill="#3a2a1c" stroke="#f5c76b" strokeWidth="0.18" />
                <polygon points="14.8,79.5 16.1,78.1 17.4,79.5" fill="#8b4d24" stroke="#fde68a" strokeWidth="0.16" />
                <circle cx="16.1" cy="80.2" r="0.28" fill="#fb923c" opacity="0.95" />
                {/* Cottage 2 (center-north - Elder Hall) */}
                <rect x="17.5" y="78.2" width="2.2" height="1.7" rx="0.15" fill="#3b2d20" stroke="#fde68a" strokeWidth="0.2" />
                <polygon points="17.1,78.3 18.6,76.7 20.1,78.3" fill="#9a642c" stroke="#fef08a" strokeWidth="0.18" />
                <rect x="18.3" y="78.9" width="0.55" height="0.8" fill="#fef08a" opacity="0.85" />
                {/* Cottage 3 (right - Apothecary) */}
                <rect x="19.9" y="79.8" width="1.8" height="1.4" rx="0.15" fill="#2c332d" stroke="#86efac" strokeWidth="0.18" />
                <polygon points="19.6,79.9 20.8,78.6 22.0,79.9" fill="#2f6653" stroke="#99f6e4" strokeWidth="0.16" />
                <circle cx="20.8" cy="80.5" r="0.24" fill="#6ee7b7" opacity="0.95" />
                {/* Crisp cartographic labels */}
                <text
                  x="18.3"
                  y="84.3"
                  textAnchor="middle"
                  fill="rgba(253,230,138,0.88)"
                  fontSize="1.95"
                  fontFamily="Cinzel, serif"
                  fontWeight="700"
                  letterSpacing="0.24"
                >
                  OAKHAVEN
                </text>
                <text
                  x="17.8"
                  y="74.9"
                  fill="rgba(245,199,107,0.68)"
                  fontSize="1.4"
                  fontFamily="Cinzel, serif"
                  letterSpacing="0.16"
                >
                  LANTERN RD
                </text>
              </g>

              {/* Valdoria City Turret Wall & Fountain Plaza Icon */}
              <g>
                <circle cx="18.2" cy="54.4" r="3.4" fill="rgba(245,199,107,0.06)" stroke="rgba(245,199,107,0.34)" strokeWidth="0.22" strokeDasharray="1.1 0.8" />
                {/* Watchtower turret silhouettes */}
                <rect x="15.0" y="52.0" width="1.0" height="1.9" fill="#2c2934" stroke="#f5c76b" strokeWidth="0.16" />
                <polygon points="14.8,52.0 15.5,51.0 16.2,52.0" fill="#b58d3f" />
                <rect x="20.4" y="52.0" width="1.0" height="1.9" fill="#2c2934" stroke="#f5c76b" strokeWidth="0.16" />
                <polygon points="20.2,52.0 20.9,51.0 21.6,52.0" fill="#b58d3f" />
                {/* Grand Fountain Basin */}
                <circle cx="18.2" cy="54.4" r="1.45" fill="rgba(14,116,144,0.45)" stroke="#7dd3fc" strokeWidth="0.22" />
                <circle cx="18.2" cy="54.4" r="0.65" fill="rgba(186,230,253,0.75)" />
                <text
                  x="18.2"
                  y="59.4"
                  textAnchor="middle"
                  fill="rgba(245,199,107,0.52)"
                  fontSize="1.35"
                  fontFamily="Cinzel, serif"
                  letterSpacing="0.16"
                >
                  VALDORIA PLAZA
                </text>
              </g>

              {/* Stylized Forest Canopy Clusters — Whispering Grove */}
              {canopyDots.map((d, i) => (
                <g key={`tree-${i}`}>
                  <circle
                    cx={d.cx}
                    cy={d.cy}
                    r={d.r}
                    fill={`rgba(34,197,94,${d.o * 0.65})`}
                  />
                  <circle
                    cx={d.cx - d.r * 0.25}
                    cy={d.cy - d.r * 0.25}
                    r={d.r * 0.42}
                    fill={`rgba(134,239,172,${d.o * 0.72})`}
                  />
                </g>
              ))}

              {/* Tiny Stylized Mountain Peaks — Valdoria Western & Northern Flanks */}
              <Peak x={7} y={39} w={3.6} h={7} lit="rgba(245,199,107,0.22)" dark="rgba(75,58,32,0.45)" />
              <Peak x={11} y={42} w={2.8} h={5.4} lit="rgba(245,199,107,0.2)" dark="rgba(68,52,28,0.45)" />
              <Peak x={15} y={34} w={3.2} h={6.2} lit="rgba(245,199,107,0.18)" dark="rgba(68,52,28,0.42)" />
              <Peak x={27} y={32} w={3.8} h={7.2} lit="rgba(245,199,107,0.2)" dark="rgba(65,50,28,0.45)" />
              <Peak x={31} y={35} w={2.6} h={5} lit="rgba(245,199,107,0.18)" dark="rgba(65,50,28,0.42)" />
              <Peak x={5.5} y={56} w={3.1} h={5.8} lit="rgba(245,199,107,0.17)" dark="rgba(60,48,28,0.42)" />
              <Peak x={25.5} y={84.5} w={3.1} h={5.0} lit="rgba(245,199,107,0.14)" dark="rgba(55,44,26,0.4)" />
              <Peak x={29.2} y={85.2} w={2.3} h={4.0} lit="rgba(245,199,107,0.12)" dark="rgba(55,44,26,0.38)" />

              {/* Tiny Stylized Volcanic Spires & Obsidian Citadel Spire Silhouette */}
              <Peak x={77} y={29} w={3.0} h={5.5} lit="rgba(251,146,60,0.24)" dark="rgba(55,18,18,0.58)" />
              <Peak x={81.5} y={26.5} w={2.3} h={4.5} lit="rgba(251,146,60,0.2)" dark="rgba(55,18,18,0.55)" />
              <Peak x={91} y={28} w={3.8} h={7.8} lit="rgba(248,113,113,0.28)" dark="rgba(50,14,14,0.62)" />
              <Peak x={95.5} y={33} w={2.9} h={7.2} lit="rgba(248,113,113,0.24)" dark="rgba(48,14,14,0.6)" />
              <Peak x={95.5} y={67} w={3.1} h={6.8} lit="rgba(251,146,60,0.22)" dark="rgba(50,14,14,0.56)" />
              <Peak x={76} y={76} w={2.8} h={5.2} lit="rgba(251,146,60,0.18)" dark="rgba(48,16,16,0.52)" />
              {/* Towering Obsidian Citadel Spire behind Malakor's Throne */}
              <g opacity="0.88">
                <polygon points="91.0,39.5 89.2,49.0 92.8,49.0" fill="#180d14" stroke="#fb7185" strokeWidth="0.22" />
                <polygon points="91.0,39.5 91.0,49.0 92.8,49.0" fill="rgba(251,146,60,0.22)" />
                <polygon points="88.6,43.0 87.6,49.0 89.6,49.0" fill="#160c12" stroke="#f97316" strokeWidth="0.16" />
                <polygon points="93.4,43.6 92.4,49.0 94.4,49.0" fill="#160c12" stroke="#f97316" strokeWidth="0.16" />
                <circle cx="91.0" cy="39.2" r="0.9" fill="none" stroke="#fde047" strokeWidth="0.18" opacity="0.8" />
                <circle cx="91.0" cy="39.2" r="0.35" fill="#fb7185" />
              </g>

              {/* Connecting Carved Realm Roads */}
              {WORLD_MAP_NODES.map((node) =>
                node.connections.map((targetId) => {
                  const target = WORLD_MAP_NODES.find((n) => n.id === targetId);
                  if (!target) return null;
                  const unlocked = unlockedNodes.includes(target.id);
                  const conquered =
                    completedNodes.includes(node.id) && completedNodes.includes(target.id);
                  const d = buildRoadPath(node, target);
                  const strokeCol = conquered
                    ? '#4ade80'
                    : unlocked
                      ? biomeColors[node.biome]
                      : 'rgba(255,255,255,0.22)';
                  return (
                    <g key={`${node.id}-${target.id}`}>
                      {/* Soft dark road casing */}
                      <path
                        d={d}
                        fill="none"
                        stroke="rgba(5,7,14,0.75)"
                        strokeWidth={unlocked ? 1.5 : 1.0}
                        strokeLinecap="round"
                      />
                      {/* Glowing road core */}
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeCol}
                        strokeWidth={unlocked ? 0.65 : 0.42}
                        strokeDasharray={unlocked ? 'none' : '1.4 1.6'}
                        opacity={unlocked ? 0.88 : 0.55}
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })
              )}

              {/* Carved Bridge Icon Overlays: Mirror River Bridge & Ashen Causeway */}
              <g transform="translate(39.4 49.4) rotate(-56)">
                <rect x="-2.4" y="-1.1" width="4.8" height="2.2" rx="0.4" fill="#102530" stroke="#99f6e4" strokeWidth="0.28" />
                <line x1="-1.4" y1="-1.1" x2="-1.4" y2="1.1" stroke="#5eead4" strokeWidth="0.2" opacity="0.7" />
                <line x1="1.4" y1="-1.1" x2="1.4" y2="1.1" stroke="#5eead4" strokeWidth="0.2" opacity="0.7" />
              </g>
              <g transform="translate(73.4 44.6) rotate(68)">
                <rect x="-2.4" y="-1.1" width="4.8" height="2.2" rx="0.4" fill="#271412" stroke="#fdba74" strokeWidth="0.28" />
                <line x1="-1.3" y1="-1.1" x2="-1.3" y2="1.1" stroke="#fb923c" strokeWidth="0.2" opacity="0.8" />
                <line x1="1.3" y1="-1.1" x2="1.3" y2="1.1" stroke="#fb923c" strokeWidth="0.2" opacity="0.8" />
              </g>
              <text
                x="73.8"
                y="50.8"
                textAnchor="middle"
                fill="rgba(253,186,116,0.68)"
                fontSize="1.35"
                fontFamily="Cinzel, serif"
                letterSpacing="0.16"
              >
                CAUSEWAY
              </text>
            </svg>

            {/* Parchment-dark vignette + double gilded cartography border */}
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 88% 85% at 50% 50%, transparent 48%, rgba(4,5,10,0.76) 100%)',
              }}
            />
            <div className="pointer-events-none absolute inset-2 rounded-xl border border-amber-300/22" />
            <div className="pointer-events-none absolute inset-3 rounded-lg border border-amber-300/10" />

            {/* Act Region Banner Headers (well-spaced above all nodes, zero overlap) */}
            {MAP_BIOME_LABELS.map((b) => (
              <div
                key={b.act}
                className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none whitespace-nowrap flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#090c15]/80 border backdrop-blur-sm shadow-lg"
                style={{
                  left: `${b.x}%`,
                  top: `${b.y}%`,
                  borderColor: `${b.color}44`,
                  boxShadow: `0 4px 16px rgba(0,0,0,0.6), 0 0 12px ${b.color}18`,
                }}
              >
                <span className="w-1.5 h-1.5 rotate-45 inline-block" style={{ background: b.color }} />
                <span
                  className="font-display text-[9px] md:text-[10.5px] font-bold tracking-[0.22em] uppercase"
                  style={{ color: b.color }}
                >
                  {b.name}
                </span>
                <span className="w-1.5 h-1.5 rotate-45 inline-block" style={{ background: b.color }} />
              </div>
            ))}

            {/* Subtle Waystone Shrine Diamonds (HTML overlay keeps crisp aspect ratio) */}
            {WAYSTONE_SPOTS.map((ws) => (
              <span
                key={ws.id}
                title={`Waystone: ${ws.name}`}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rotate-45 border border-white/80 z-[5] pointer-events-auto"
                style={{
                  left: `${ws.mapX}%`,
                  top: `${ws.mapY}%`,
                  background: ws.color,
                  boxShadow: `0 0 8px ${ws.color}`,
                }}
              />
            ))}

            {/* Subtle NPC Markers (gold `!` dot for quest givers) */}
            {mapNpcMarkers.map((npc) => (
              <span
                key={npc.id}
                title={npc.hasQuest ? `${npc.name} (Quest)` : npc.name}
                className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full z-[6] pointer-events-auto flex items-center justify-center ${
                  npc.hasQuest
                    ? 'w-3.5 h-3.5 bg-amber-300 border border-amber-50 text-[8px] font-black leading-none text-[#1c1203] shadow-[0_0_8px_rgba(252,211,77,0.9)]'
                    : 'w-2 h-2 bg-sky-300 border border-slate-950/90 shadow-[0_0_5px_rgba(125,211,252,0.8)]'
                }`}
                style={{
                  left: `${npc.mapX}%`,
                  top: `${npc.mapY}%`,
                }}
              >
                {npc.hasQuest ? '!' : null}
              </span>
            ))}

            {/* Interactive Map Nodes */}
            {WORLD_MAP_NODES.map((node) => {
              const unlocked = unlockedNodes.includes(node.id);
              const done = completedNodes.includes(node.id);
              const sel = selected.id === node.id;
              const col = biomeColors[node.biome];

              return (
                <button
                  key={node.id}
                  type="button"
                  onClick={() => setSelectedId(node.id)}
                  className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center group cursor-pointer focus:outline-none z-10"
                  style={{ left: `${node.x}%`, top: `${node.y}%` }}
                >
                  <div className="relative flex items-center justify-center">
                    {/* Pulse ring on active frontier or selected unlocked node */}
                    {(sel || (unlocked && !done)) && (
                      <div
                        className={`pointer-events-none absolute rounded-full border ${
                          sel ? 'animate-ping opacity-55' : 'animate-pulse opacity-40'
                        }`}
                        style={{
                          inset: node.isBoss ? '-7px' : '-5px',
                          borderColor: sel ? '#fef3c7' : col,
                        }}
                      />
                    )}

                    {/* Node medallion */}
                    <div
                      className={`rounded-full flex items-center justify-center border-2 transition-all duration-200 group-hover:scale-110 relative ${
                        node.isBoss ? 'w-12 h-12 md:w-13 md:h-13' : 'w-9 h-9 md:w-10 md:h-10'
                      } ${sel ? 'scale-110' : ''}`}
                      style={{
                        background: done
                          ? 'radial-gradient(circle at 35% 30%, rgba(52,211,153,0.42), rgba(6,40,30,0.92))'
                          : unlocked
                            ? `radial-gradient(circle at 35% 30%, ${col}33, rgba(12,15,26,0.96))`
                            : 'rgba(14,17,28,0.78)',
                        borderColor: sel
                          ? '#fef3c7'
                          : done
                            ? '#4ade80'
                            : unlocked
                              ? col
                              : 'rgba(255,255,255,0.2)',
                        boxShadow: sel
                          ? `0 0 26px ${col}, 0 0 10px rgba(254,243,199,0.5)`
                          : unlocked && !done
                            ? `0 0 16px ${col}66`
                            : '0 4px 12px rgba(0,0,0,0.65)',
                      }}
                    >
                      {done ? (
                        <Check className="w-4 h-4 text-emerald-300" />
                      ) : !unlocked ? (
                        <Lock className="w-3.5 h-3.5 text-slate-400/80" />
                      ) : node.isBoss ? (
                        <Crown className="w-5 h-5" style={{ color: col }} />
                      ) : (
                        <Swords className="w-4 h-4" style={{ color: col }} />
                      )}
                    </div>
                  </div>

                  {/* Node nameplate */}
                  <span
                    className={`mt-1.5 text-[9px] md:text-[10px] font-semibold whitespace-nowrap px-2 py-0.5 rounded-md backdrop-blur-sm border transition-colors ${
                      sel
                        ? 'bg-[#17141f]/95 border-amber-300/80 text-amber-50 shadow-[0_0_12px_rgba(245,199,107,0.3)]'
                        : done
                          ? 'bg-[#091512]/85 border-emerald-400/35 text-emerald-100/85'
                          : 'bg-[#080a12]/85 border-white/12 text-amber-50/75 group-hover:border-amber-200/40'
                    }`}
                  >
                    {node.name}
                  </span>
                </button>
              );
            })}

            {/* Ornate Compass Rose (bottom-right open quadrant) */}
            <div className="pointer-events-none absolute bottom-4 right-5 opacity-90 z-0">
              <CompassRose />
            </div>

            {/* Subtle Cartography Legend / Scale Bar (bottom-left margin) */}
            <div className="pointer-events-none absolute bottom-4 left-5 flex flex-wrap items-center gap-x-3 gap-y-1 px-2.5 py-1 rounded-md bg-[#080a12]/80 border border-amber-300/18 text-[9px] uppercase tracking-[0.16em] text-amber-100/65 max-w-[76%]">
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-amber-300 inline-block" /> Active
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Sealed
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <Crown className="w-2.5 h-2.5 text-rose-400" /> Boss
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300 text-[#1c1203] inline-flex items-center justify-center text-[7px] font-black leading-none">
                  !
                </span>
                NPC
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <span className="w-2 h-2 rotate-45 bg-teal-300 border border-white/70 inline-block" /> Waystone
              </span>
            </div>
            </div>
          </div>

          {/* Right-Hand Gilded Stage Dossier Card */}
          <div className="shrink-0 lg:shrink relative p-4 sm:p-5 md:p-6 flex flex-col justify-between gap-4 bg-gradient-to-b from-[#111320] to-[#0b0d16] lg:overflow-y-auto lex-scroll">
            {/* Top ambient accent strip */}
            <div
              className="pointer-events-none absolute top-0 inset-x-0 h-[2px]"
              style={{
                background: `linear-gradient(90deg, transparent, ${selectedAccent}, transparent)`,
                boxShadow: `0 0 12px ${selectedAccent}`,
              }}
            />

            <div key={selected.id} className="flex flex-col gap-3.5 lex-stagger-item">
              {/* Stage Classification & Status Seal */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className="text-[10px] font-bold uppercase tracking-[0.24em] px-2.5 py-1 rounded-md border flex items-center gap-1.5"
                  style={{
                    color: selectedAccent,
                    background: `${selectedAccent}16`,
                    borderColor: `${selectedAccent}44`,
                  }}
                >
                  <Compass className="w-3 h-3" />
                  Act {selected.act} {selected.isBoss ? '· Sovereign Boss' : `· Stage ${selected.order}`}
                </span>
                {isDone && (
                  <span className="text-[10px] uppercase tracking-[0.2em] text-emerald-300 font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/40 flex items-center gap-1">
                    <Check className="w-3 h-3" /> Sealed
                  </span>
                )}
              </div>

              {/* Title + Boss Crown Flair */}
              <div className="flex flex-col gap-1.5">
                <h3 className="font-display font-black text-2xl md:text-[26px] text-amber-50 leading-tight tracking-wide">
                  {selected.name}
                </h3>
                {selected.bossName && (
                  <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gradient-to-r from-rose-500/18 via-rose-500/8 to-transparent border border-rose-400/40 text-xs font-display font-bold tracking-wider text-rose-200">
                    <Crown className="w-4 h-4 text-amber-300 shrink-0 drop-shadow-[0_0_6px_rgba(252,211,77,0.6)]" />
                    <span>{selected.bossName}</span>
                  </div>
                )}
              </div>

              {/* Lore with subtle gilded quote edge */}
              <p
                className="text-xs md:text-[13px] text-amber-50/80 leading-relaxed pl-3 border-l-2 italic"
                style={{ borderColor: `${selectedAccent}66` }}
              >
                {selected.lore}
              </p>

              {/* Enemy Roster Badges */}
              <div className="flex flex-col gap-1.5">
                <div className="text-[10px] uppercase tracking-[0.22em] text-amber-100/50 font-semibold flex items-center gap-1.5">
                  <Flame className="w-3 h-3 text-orange-400" /> Hostile Forces
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {enemyCounts.map(([kind, count]) => {
                    const meta = ENEMY_META[kind];
                    return (
                      <span
                        key={kind}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border bg-black/30"
                        style={{
                          color: meta.color,
                          borderColor: `${meta.color}44`,
                        }}
                      >
                        {meta.isBoss && <Crown className="w-3 h-3 text-amber-300" />}
                        {count > 1 && (
                          <span className="font-mono-code font-bold text-amber-50">{count}×</span>
                        )}
                        <span>{meta.label}</span>
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Tactical Hint Callout */}
              <div className="rounded-xl p-3.5 bg-gradient-to-br from-sky-500/12 to-indigo-950/35 border border-sky-400/30 shadow-inner">
                <div className="text-[10px] uppercase tracking-[0.22em] text-sky-300 font-bold mb-1.5 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" /> Tactical Hint
                </div>
                <div className="text-xs text-sky-50/90 leading-relaxed">{selected.tip}</div>
              </div>

              {/* Reward Banner */}
              <div className="rounded-lg px-3 py-2 bg-amber-400/[0.08] border border-amber-300/25 flex items-center gap-2 text-xs text-amber-200/95">
                <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span className="font-medium">{selected.rewardText}</span>
              </div>
            </div>

            {/* Radiant Enter Battle Button */}
            <button
              disabled={!isUnlocked}
              onClick={() => onSelectNode(selected)}
              className={`w-full py-3.5 rounded-xl font-display font-black tracking-[0.2em] uppercase text-sm transition-all flex items-center justify-center gap-2.5 ${
                isUnlocked
                  ? 'text-[#1b1206] hover:scale-[1.02] hover:brightness-110 active:scale-[0.99] cursor-pointer border border-amber-100/60'
                  : 'bg-white/[0.07] text-slate-400 border border-white/10 cursor-not-allowed'
              }`}
              style={
                isUnlocked
                  ? {
                      background:
                        'linear-gradient(135deg, #fef08a 0%, #f5c76b 48%, #d9931f 100%)',
                      boxShadow:
                        '0 0 28px rgba(245,199,107,0.38), inset 0 1px 0 rgba(255,255,255,0.65)',
                    }
                  : undefined
              }
            >
              {isUnlocked ? (
                <>
                  <Swords className="w-4 h-4" />
                  {isDone ? 'Replay Battle' : 'Enter Battle'}
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  Complete Previous Stage
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
