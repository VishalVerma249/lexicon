import React from 'react';
import { Crosshair, Flame, Sparkles, Sword, User, X } from 'lucide-react';
import { HERO_ORIGINS, HeroOriginId } from '../game/story';

interface Props {
  selectedOrigin: HeroOriginId;
  onSelect: (id: HeroOriginId) => void;
  onConfirm: () => void;
  onClose: () => void;
}

interface HeroStats {
  arcana: string;
  attack: number;
  speed: number;
  magic: number;
  precision: number;
}

const HERO_STATS: Record<HeroOriginId, HeroStats> = {
  bladescribe: { arcana: 'I · BLADE', attack: 90, speed: 68, magic: 48, precision: 72 },
  ironmonk: { arcana: 'II · FIST', attack: 86, speed: 96, magic: 42, precision: 68 },
  runecaster: { arcana: 'III · RUNE', attack: 54, speed: 62, magic: 98, precision: 76 },
  gunslinger: { arcana: 'IV · AETHER', attack: 84, speed: 76, magic: 50, precision: 98 },
};

const CardBackdropSigil: React.FC<{ id: HeroOriginId; color: string }> = ({ id, color }) => {
  if (id === 'bladescribe') {
    return (
      <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-45 pointer-events-none" fill="none">
        <circle cx="60" cy="60" r="46" stroke={color} strokeWidth="0.8" strokeDasharray="3 4" />
        <circle cx="60" cy="60" r="34" stroke={color} strokeWidth="1" opacity="0.7" />
        {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
          <line
            key={deg}
            x1="60"
            y1="8"
            x2="60"
            y2={deg % 90 === 0 ? '20' : '15'}
            stroke={color}
            strokeWidth={deg % 90 === 0 ? '1.3' : '0.8'}
            transform={`rotate(${deg} 60 60)`}
          />
        ))}
        <path d="M60 16 L66 60 L60 104 L54 60 Z" stroke={color} strokeWidth="0.8" fill={`${color}12`} />
      </svg>
    );
  }
  if (id === 'ironmonk') {
    return (
      <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-45 pointer-events-none" fill="none">
        <circle cx="60" cy="60" r="48" stroke={color} strokeWidth="0.8" opacity="0.55" />
        <circle cx="60" cy="60" r="37" stroke={color} strokeWidth="1" strokeDasharray="6 3" />
        <circle cx="60" cy="60" r="26" stroke={color} strokeWidth="0.9" opacity="0.75" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <path
            key={deg}
            d="M60 14 Q70 28 60 40 Q50 28 60 14 Z"
            stroke={color}
            strokeWidth="0.8"
            fill={`${color}14`}
            transform={`rotate(${deg} 60 60)`}
          />
        ))}
      </svg>
    );
  }
  if (id === 'runecaster') {
    return (
      <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-48 pointer-events-none" fill="none">
        <circle cx="60" cy="60" r="46" stroke={color} strokeWidth="0.8" />
        <circle cx="60" cy="60" r="38" stroke={color} strokeWidth="0.8" strokeDasharray="2 3" />
        <polygon points="60,14 100,82 20,82" stroke={color} strokeWidth="0.9" fill={`${color}10`} />
        <polygon points="60,106 100,38 20,38" stroke={color} strokeWidth="0.9" opacity="0.75" />
        <circle cx="60" cy="60" r="18" stroke={color} strokeWidth="0.8" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 120" className="w-28 h-28 opacity-45 pointer-events-none" fill="none">
      <circle cx="60" cy="60" r="44" stroke={color} strokeWidth="0.9" strokeDasharray="8 4" />
      <circle cx="60" cy="60" r="31" stroke={color} strokeWidth="0.9" />
      <line x1="60" y1="8" x2="60" y2="30" stroke={color} strokeWidth="1.2" />
      <line x1="60" y1="90" x2="60" y2="112" stroke={color} strokeWidth="1.2" />
      <line x1="8" y1="60" x2="30" y2="60" stroke={color} strokeWidth="1.2" />
      <line x1="90" y1="60" x2="112" y2="60" stroke={color} strokeWidth="1.2" />
      <polygon points="60,26 65,60 60,94 55,60" stroke={color} strokeWidth="0.6" opacity="0.5" />
      <polygon points="26,60 60,55 94,60 60,65" stroke={color} strokeWidth="0.6" opacity="0.5" />
    </svg>
  );
};

const StatBar: React.FC<{ label: string; value: number; color: string }> = ({
  label,
  value,
  color,
}) => (
  <div className="flex items-center gap-2 text-[10px]">
    <span className="w-14 uppercase tracking-[0.14em] text-amber-100/60 font-semibold shrink-0">
      {label}
    </span>
    <div className="flex-1 h-1.5 rounded-full bg-white/[0.08] overflow-hidden border border-white/[0.06]">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{
          width: `${value}%`,
          background: `linear-gradient(90deg, ${color}88 0%, ${color} 100%)`,
          boxShadow: `0 0 8px ${color}66`,
        }}
      />
    </div>
    <span className="w-6 text-right font-mono-code text-[10px] text-amber-50/75">{value}</span>
  </div>
);

export const CharacterSelectModal: React.FC<Props> = ({
  selectedOrigin,
  onSelect,
  onConfirm,
  onClose,
}) => {
  const iconFor = (id: HeroOriginId) => {
    if (id === 'bladescribe') return <Sword className="w-7 h-7" />;
    if (id === 'ironmonk') return <Flame className="w-7 h-7" />;
    if (id === 'runecaster') return <Sparkles className="w-7 h-7" />;
    return <Crosshair className="w-7 h-7" />;
  };

  const activeHero = HERO_ORIGINS.find((h) => h.id === selectedOrigin) ?? HERO_ORIGINS[0];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 backdrop-blur-md p-3 md:p-5 lex-backdrop-enter">
      <div className="lex-panel lex-panel-glow lex-modal-enter rounded-3xl w-[min(1080px,97vw)] max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-amber-300/20 bg-gradient-to-r from-[#13111c] via-[#101320] to-[#13111c]">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center border border-amber-300/40 bg-amber-400/10 shadow-[0_0_16px_rgba(245,199,107,0.18)]">
              <User className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2 className="font-display font-black text-xl tracking-[0.2em] text-amber-100 leading-tight">
                CHOOSE YOUR CHAMPION
              </h2>
              <p className="text-[11px] text-amber-100/60 mt-0.5">
                Four disciplines, four destinies — armor, aura, and combat style update live in 3D
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 hover:bg-white/10 text-amber-100 transition cursor-pointer"
            aria-label="Close Champion Selection"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tarot Card Grid */}
        <div className="p-5 md:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 overflow-y-auto lex-scroll bg-gradient-to-b from-[#0b0d16] to-[#080a12]">
          {HERO_ORIGINS.map((hero, idx) => {
            const active = selectedOrigin === hero.id;
            const stats = HERO_STATS[hero.id];
            return (
              <button
                key={hero.id}
                type="button"
                onClick={() => onSelect(hero.id)}
                className={`group lex-stagger-item relative text-left rounded-2xl p-4 pt-3.5 border-2 transition-all duration-300 cursor-pointer flex flex-col justify-between gap-3.5 overflow-hidden ${
                  active ? '-translate-y-1' : 'hover:-translate-y-1 opacity-90 hover:opacity-100'
                }`}
                style={{
                  animationDelay: `${Math.min(idx, 5) * 45}ms`,
                  borderColor: active ? hero.accentColor : 'rgba(245,199,107,0.2)',
                  background: active
                    ? `linear-gradient(180deg, ${hero.accentColor}22 0%, rgba(16,18,30,0.96) 36%, rgba(10,12,20,0.98) 100%)`
                    : 'linear-gradient(180deg, rgba(22,25,38,0.85) 0%, rgba(11,13,22,0.95) 100%)',
                  boxShadow: active
                    ? `0 16px 36px rgba(0,0,0,0.65), 0 0 32px ${hero.accentColor}38, inset 0 1px 0 rgba(255,255,255,0.22)`
                    : '0 8px 24px rgba(0,0,0,0.45)',
                }}
              >
                {/* Inner gilded tarot border */}
                <div
                  className="pointer-events-none absolute inset-1.5 rounded-xl border transition-opacity"
                  style={{
                    borderColor: active ? `${hero.accentColor}66` : 'rgba(245,199,107,0.12)',
                  }}
                />

                {/* Top glow beam when active */}
                {active && (
                  <div
                    className="pointer-events-none absolute top-0 inset-x-8 h-[2px]"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${hero.accentColor}, transparent)`,
                      boxShadow: `0 0 12px ${hero.accentColor}`,
                    }}
                  />
                )}

                {/* Main Card Body */}
                <div className="relative z-10 flex flex-col">
                  {/* Arcana Roman Numeral Header */}
                  <div className="flex items-center justify-between mb-2">
                    <span
                      className="text-[9px] font-display font-bold tracking-[0.26em] uppercase"
                      style={{ color: active ? hero.accentColor : 'rgba(245,199,107,0.55)' }}
                    >
                      {stats.arcana}
                    </span>
                    {active && (
                      <span
                        className="text-[9px] font-bold uppercase tracking-[0.18em] px-1.5 py-0.5 rounded bg-black/50 border"
                        style={{
                          color: hero.accentColor,
                          borderColor: `${hero.accentColor}66`,
                        }}
                      >
                        Chosen
                      </span>
                    )}
                  </div>

                  {/* Arched Medallion Portrait Stage */}
                  <div
                    className="relative h-28 rounded-t-[48px] rounded-b-lg flex items-center justify-center mb-3 border overflow-hidden"
                    style={{
                      borderColor: active ? `${hero.accentColor}55` : 'rgba(255,255,255,0.08)',
                      background: `radial-gradient(circle at 50% 52%, ${hero.accentColor}${active ? '34' : '1a'} 0%, rgba(8,10,18,0.92) 72%)`,
                    }}
                  >
                    <div className="absolute inset-0 flex items-center justify-center transition-transform duration-500 group-hover:scale-110">
                      <CardBackdropSigil id={hero.id} color={hero.accentColor} />
                    </div>
                    <div
                      className={`relative z-10 w-14 h-14 rounded-full flex items-center justify-center border-2 transition-transform duration-300 ${
                        active ? 'scale-105' : 'group-hover:scale-105'
                      }`}
                      style={{
                        color: hero.accentColor,
                        borderColor: `${hero.accentColor}${active ? 'cc' : '77'}`,
                        background: `radial-gradient(circle at 35% 30%, ${hero.accentColor}2e, rgba(9,11,20,0.95) 75%)`,
                        boxShadow: active
                          ? `0 0 24px ${hero.accentColor}66`
                          : `0 0 12px ${hero.accentColor}22`,
                      }}
                    >
                      {iconFor(hero.id)}
                    </div>
                  </div>

                  {/* Champion Name & Title */}
                  <div className="text-center mb-2">
                    <div className="font-display font-black text-[22px] text-amber-50 leading-tight tracking-wide">
                      {hero.name}
                    </div>
                    <div
                      className="text-[10px] uppercase tracking-[0.22em] font-bold mt-0.5"
                      style={{ color: hero.accentColor }}
                    >
                      {hero.title}
                    </div>
                  </div>

                  {/* Ornamental hairline divider */}
                  <div className="flex items-center gap-2 my-1.5" aria-hidden="true">
                    <span className="flex-1 h-px" style={{ background: `linear-gradient(90deg, transparent, ${hero.accentColor}55)` }} />
                    <span className="w-1.5 h-1.5 rotate-45" style={{ background: hero.accentColor }} />
                    <span className="flex-1 h-px" style={{ background: `linear-gradient(270deg, transparent, ${hero.accentColor}55)` }} />
                  </div>

                  {/* Lore */}
                  <p className="text-[11.5px] text-amber-50/72 leading-relaxed italic text-center mb-3 min-h-[3.8rem]">
                    {hero.lore}
                  </p>

                  {/* Visual Stat Bars */}
                  <div className="flex flex-col gap-1.5 mb-3 px-1">
                    <StatBar label="Attack" value={stats.attack} color={hero.accentColor} />
                    <StatBar label="Speed" value={stats.speed} color={hero.accentColor} />
                    <StatBar label="Magic" value={stats.magic} color={hero.accentColor} />
                    <StatBar label="Precision" value={stats.precision} color={hero.accentColor} />
                  </div>

                  {/* Perks */}
                  <div className="flex flex-col gap-1 pt-2 border-t border-white/[0.08]">
                    {hero.perks.map((p) => (
                      <div
                        key={p}
                        className="text-[11px] font-medium text-amber-100/90 flex items-center gap-1.5"
                      >
                        <span className="text-[9px]" style={{ color: hero.accentColor }}>
                          ◆
                        </span>
                        <span>{p}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Glowing Signature Command Badge */}
                <div
                  className="relative z-10 rounded-lg px-2.5 py-1.5 border flex items-center justify-between text-[10px] font-mono-code"
                  style={{
                    background: `${hero.accentColor}${active ? '20' : '0d'}`,
                    borderColor: `${hero.accentColor}${active ? '77' : '33'}`,
                    boxShadow: active ? `0 0 14px ${hero.accentColor}28` : undefined,
                  }}
                >
                  <span className="uppercase tracking-[0.18em] text-amber-100/60">Signature</span>
                  <span
                    className="font-bold tracking-wider uppercase px-1.5 py-0.5 rounded bg-black/45"
                    style={{ color: hero.accentColor }}
                  >
                    {hero.signatureCmd}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-amber-300/15 bg-[#0c0e18] flex items-center justify-between gap-3">
          <div className="hidden sm:flex items-center gap-2 text-xs text-amber-100/60">
            <span className="w-2 h-2 rotate-45 inline-block" style={{ background: activeHero.accentColor }} />
            <span>
              Selected:{' '}
              <span className="font-display font-bold text-amber-50">{activeHero.name}</span> —{' '}
              <span style={{ color: activeHero.accentColor }}>{activeHero.title}</span>
            </span>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            <button
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-white/[0.05] border border-white/15 text-xs uppercase tracking-widest text-amber-100 hover:bg-white/10 transition cursor-pointer"
            >
              Back
            </button>
            <button
              onClick={onConfirm}
              className="px-7 py-2.5 rounded-xl font-display font-black uppercase tracking-[0.18em] text-sm text-[#1b1206] border border-amber-100/60 hover:scale-[1.02] hover:brightness-110 transition cursor-pointer"
              style={{
                background: 'linear-gradient(135deg, #fef08a 0%, #f5c76b 55%, #d9931f 100%)',
                boxShadow:
                  '0 0 24px rgba(245,199,107,0.35), inset 0 1px 0 rgba(255,255,255,0.65)',
              }}
            >
              Continue to World Map
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
