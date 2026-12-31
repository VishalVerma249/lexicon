import React from 'react';
import { GameSnapshot } from '../game/types';
import { NPC_SPOTS, WAYSTONE_SPOTS } from '../game/worldConfig';

export interface MinimapNpcMarker {
  id: string;
  name: string;
  x: number;
  z: number;
  hasQuest?: boolean;
}

interface Props {
  snap: GameSnapshot;
  worldNpcs?: MinimapNpcMarker[];
  compact?: boolean;
}

const MERCHANT_NPC_IDS = new Set(['torin', 'mira', 'vance']);

const ZONE_LABEL_MAP: Record<string, string> = {
  'Oakhaven Village': 'Oakhaven',
  'Valdoria Courtyard': 'Valdoria',
  'Valdoria City & Courtyard': 'Valdoria',
  "Lantern King's Road": 'Lantern Rd',
  'Mirror River Bridge': 'Mirror Br.',
  'Whispering Grove': 'Grove',
  'Ashen Causeway': 'Causeway',
  'Ashen Citadel': 'Citadel',
};

/**
 * Compact circular radar-style compass minimap tucked cleanly in the top-left corner,
 * keeping 80%+ of the 3D world completely unobstructed!
 */
export const Minimap: React.FC<Props> = ({ snap, worldNpcs, compact = false }) => {
  const heroX = snap.worldHeroX ?? 0;
  const heroZ = snap.worldHeroZ ?? 82;
  // Three.js Y-up yaw: PI = North (-Z / up), 0 = South (+Z / down), PI/2 = East (+X / right)
  const facingDeg = 180 - (((snap.worldHeroYaw ?? Math.PI) * 180) / Math.PI);

  // Radar spans +/- 68m around the player so nearby cottages, bridges, NPCs & enemies are razor-clear!
  const RADAR_RANGE = 68;
  const toRadar = (wx: number, wz: number) => {
    const dx = wx - heroX;
    const dz = wz - heroZ;
    const px = 50 + (dx / RADAR_RANGE) * 46;
    const py = 50 + (dz / RADAR_RANGE) * 46;
    return {
      x: Math.max(8, Math.min(92, px)),
      y: Math.max(8, Math.min(92, py)),
      inRange: Math.hypot(dx, dz) <= RADAR_RANGE * 1.05,
    };
  };

  const npcs: MinimapNpcMarker[] =
    worldNpcs ??
    NPC_SPOTS.map((n) => ({
      id: n.id,
      name: n.name,
      x: n.x,
      z: n.z,
      hasQuest: n.hasQuest,
    }));

  const rawZone = snap.openZoneName ?? snap.biomeName;
  const shortZone = ZONE_LABEL_MAP[rawZone] ?? rawZone;

  const arenas = [
    { x: 0, z: 82, color: '#f5c76b' },   // Oakhaven
    { x: 0, z: 0, color: '#7dd3fc' },    // Valdoria
    { x: 0, z: -78, color: '#4ade80' },  // Grove
    { x: 0, z: -156, color: '#ff6b35' }, // Citadel
  ];

  return (
    <div className="flex flex-col items-center gap-0.5 sm:gap-1 select-none shrink-0">
      {/* Circular Gilded Radar Dial */}
      <div
        className={`relative rounded-full overflow-hidden border-2 border-amber-300/50 shadow-[0_6px_22px_rgba(0,0,0,0.65),inset_0_0_20px_rgba(0,0,0,0.8)] ${
          compact ? 'w-16 h-16' : 'w-20 h-20 sm:w-24 sm:h-24'
        }`}
        style={{
          background:
            'radial-gradient(circle at center, rgba(16,22,34,0.88) 0%, rgba(8,10,16,0.96) 100%)',
        }}
      >
        {/* Crosshair radar rings */}
        <div className="pointer-events-none absolute inset-3 rounded-full border border-amber-200/12" />
        <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-amber-200/10" />
        <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px bg-amber-200/10" />

        {/* N compass pip */}
        <span className="pointer-events-none absolute top-0.5 left-1/2 -translate-x-1/2 text-[7px] font-display font-black text-amber-300 leading-none">
          N
        </span>

        {/* Arena landmarks */}
        {arenas.map((a, i) => {
          const p = toRadar(a.x, a.z);
          if (!p.inRange) return null;
          return (
            <span
              key={i}
              className="absolute w-7 h-7 -translate-x-1/2 -translate-y-1/2 rounded-full border opacity-45"
              style={{
                left: `${p.x}%`,
                top: `${p.y}%`,
                borderColor: a.color,
                background: `${a.color}18`,
              }}
            />
          );
        })}

        {/* Waystone diamonds */}
        {WAYSTONE_SPOTS.map((ws) => {
          const p = toRadar(ws.x, ws.z);
          if (!p.inRange) return null;
          return (
            <span
              key={ws.id}
              className="absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rotate-45 bg-cyan-300"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          );
        })}

        {/* NPC markers (teal for merchants, gold with pulsing halo for quest givers) */}
        {npcs.map((npc) => {
          const p = toRadar(npc.x, npc.z);
          if (!p.inRange) return null;
          const isMerchant = MERCHANT_NPC_IDS.has(npc.id);
          if (isMerchant) {
            return (
              <span
                key={npc.id}
                title={npc.name}
                className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-teal-300 border border-black/70"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
              />
            );
          }
          if (npc.hasQuest) {
            return (
              <span
                key={npc.id}
                title={npc.name}
                className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
                style={{ left: `${p.x}%`, top: `${p.y}%` }}
              >
                <span className="pointer-events-none absolute w-3.5 h-3.5 rounded-full ring-1 ring-amber-300/60 bg-amber-300/15 anim-pulse-slow" />
                <span className="relative w-2 h-2 rounded-full bg-amber-300 border border-black/70 ring-1 ring-amber-300/60" />
              </span>
            );
          }
          return (
            <span
              key={npc.id}
              title={npc.name}
              className="absolute w-2 h-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-200/85 border border-black/70"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          );
        })}

        {/* Enemy markers */}
        {(snap.worldEnemyPositions ?? []).map((ep, idx) => {
          const p = toRadar(ep.x, ep.z);
          if (!p.inRange) return null;
          return (
            <span
              key={idx}
              className="absolute w-1.5 h-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rose-500 shadow-[0_0_5px_#f43f5e]"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          );
        })}

        {/* Next Waypoint Beacon */}
        {snap.nextWaypointZ !== null && snap.nextWaypointZ !== undefined && (() => {
          const p = toRadar(0, snap.nextWaypointZ);
          return (
            <span
              className="absolute w-2.5 h-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-300 animate-ping"
              style={{ left: `${p.x}%`, top: `${p.y}%` }}
            />
          );
        })()}

        {/* Hero Facing Direction Cone / Chevron */}
        <svg
          viewBox="0 0 40 40"
          aria-hidden="true"
          className="pointer-events-none absolute left-1/2 top-1/2 w-10 h-10"
          style={{
            transform: `translate(-50%, -50%) rotate(${facingDeg}deg)`,
          }}
        >
          <defs>
            <linearGradient id="lex-hero-cone" x1="0" y1="1" x2="0" y2="0">
              <stop offset="0%" stopColor="#fcd34d" stopOpacity="0.48" />
              <stop offset="65%" stopColor="#fde68a" stopOpacity="0.16" />
              <stop offset="100%" stopColor="#fef3c7" stopOpacity="0" />
            </linearGradient>
          </defs>
          {/* Soft facing wedge pointing UP (North at 0deg) */}
          <path d="M20 20 L8 2 Q20 -1 32 2 Z" fill="url(#lex-hero-cone)" />
          {/* Crisp directional chevron tip */}
          <path
            d="M17.2 13.8 L20 10.6 L22.8 13.8"
            fill="none"
            stroke="#fde68a"
            strokeWidth="1.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeOpacity="0.92"
          />
        </svg>

        {/* Center Hero Marker */}
        <span className="absolute z-10 pointer-events-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white border-2 border-amber-300 shadow-[0_0_8px_#fcd34d]" />
      </div>

      {/* Tiny single-line region label below circle */}
      <span
        className={`px-1.5 sm:px-2 py-0.5 rounded-full bg-black/65 border border-amber-200/20 font-display font-bold uppercase tracking-wider text-amber-100/90 whitespace-nowrap truncate ${
          compact ? 'text-[7.5px] max-w-[78px]' : 'text-[8.5px] sm:text-[9px] max-w-[128px]'
        }`}
      >
        {shortZone}
      </span>
    </div>
  );
};
