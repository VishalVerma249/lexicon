import React from 'react';
import { BookOpen, Flame, Map as MapIcon, Settings, Swords, Trophy, User } from 'lucide-react';
import { GameMode, SaveData } from '../game/types';
import { HERO_ORIGINS } from '../game/story';

interface Props {
  save: SaveData;
  onStart: (mode: GameMode) => void;
  onOpenWorldMap: () => void;
  onOpenHeroSelect: () => void;
  onOpenCodex: () => void;
  onOpenSettings: () => void;
}

export const TitleOverlay: React.FC<Props> = ({
  save,
  onStart,
  onOpenWorldMap,
  onOpenHeroSelect,
  onOpenCodex,
  onOpenSettings,
}) => {
  const hero = HERO_ORIGINS.find((h) => h.id === save.selectedOrigin) ?? HERO_ORIGINS[0];

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between px-3.5 pt-[max(0.875rem,env(safe-area-inset-top))] pb-[max(0.875rem,env(safe-area-inset-bottom))] sm:p-6 md:p-9 overflow-hidden">
      {/* Cinematic perimeter vignette — keeps the sunlit 3D courtyard & turquoise river wide open */}
      <div
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 62% at 50% 48%, rgba(10,12,20,0.03) 0%, rgba(10,9,14,0.28) 62%, rgba(7,6,11,0.78) 100%)',
        }}
      />
      {/* Gentle bottom & top atmospheric bands for crisp typography contrast */}
      <div
        className="pointer-events-none fixed inset-x-0 top-0 h-28"
        style={{
          background: 'linear-gradient(180deg, rgba(8,7,12,0.62) 0%, transparent 100%)',
        }}
      />
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-28"
        style={{
          background: 'linear-gradient(0deg, rgba(8,7,12,0.72) 0%, transparent 100%)',
        }}
      />

      {/* Top Navigation Bar */}
      <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-4 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          {save.bestWpmEver > 0 && (
            <div className="lex-panel rounded-full px-2.5 sm:px-4 py-1 sm:py-1.5 text-[10px] sm:text-[11px] flex items-center gap-1.5 sm:gap-2.5 text-amber-100/90 tabular-nums shrink-0">
              <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-300 drop-shadow-[0_0_6px_rgba(245,199,107,0.6)] shrink-0" />
              <span className="font-mono-code whitespace-nowrap">
                <span className="text-amber-200/60 mr-1 uppercase text-[9px] tracking-widest hidden sm:inline">Best</span>
                <span className="font-semibold text-amber-200">{save.bestWpmEver}</span>
                <span className="text-amber-200/75 ml-0.5 text-[9px] sm:text-[10px]">WPM</span>
              </span>
              <span className="text-amber-300/35 text-[8px] hidden sm:inline">◆</span>
              <span className="font-mono-code hidden sm:inline whitespace-nowrap">
                <span className="text-amber-200/60 mr-1 uppercase text-[9px] tracking-widest">Score</span>
                <span className="font-semibold text-amber-100">{save.bestScoreEver.toLocaleString()}</span>
              </span>
            </div>
          )}
        </div>

        <div className="pointer-events-auto flex items-center gap-0.5 sm:gap-1.5 lex-panel rounded-full px-1 sm:px-1.5 py-0.5 sm:py-1 shrink-0">
          <button
            onClick={onOpenHeroSelect}
            className="rounded-full px-2.5 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] font-medium tracking-[0.12em] sm:tracking-[0.16em] uppercase flex items-center gap-1.5 sm:gap-2 text-amber-100/90 hover:text-amber-50 hover:bg-amber-300/10 transition cursor-pointer"
            title={hero.name}
          >
            <span
              className="w-1.5 h-1.5 rounded-full shrink-0"
              style={{ backgroundColor: hero.accentColor, boxShadow: `0 0 8px ${hero.accentColor}` }}
            />
            <User className="w-3.5 h-3.5 shrink-0" style={{ color: hero.accentColor }} />
            <span className="max-w-[58px] truncate sm:max-w-none">{hero.name}</span>
          </button>

          <span className="h-3.5 w-px bg-amber-200/15" />

          <button
            onClick={onOpenWorldMap}
            className="rounded-full p-1.5 sm:px-3.5 sm:py-1.5 text-[11px] font-medium tracking-[0.16em] uppercase flex items-center gap-2 text-amber-100/90 hover:text-emerald-200 hover:bg-emerald-400/10 transition cursor-pointer"
            title="World Map"
            aria-label="Map"
          >
            <MapIcon className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
            <span className="hidden sm:inline">Map</span>
          </button>

          <span className="h-3.5 w-px bg-amber-200/15" />

          <button
            onClick={onOpenCodex}
            className="rounded-full p-1.5 sm:px-3.5 sm:py-1.5 text-[11px] font-medium tracking-[0.16em] uppercase flex items-center gap-2 text-amber-100/90 hover:text-amber-200 hover:bg-amber-300/10 transition cursor-pointer"
            title="Grimoire"
            aria-label="Grimoire"
          >
            <BookOpen className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="hidden sm:inline">Grimoire</span>
          </button>

          <span className="h-3.5 w-px bg-amber-200/15" />

          <button
            onClick={onOpenSettings}
            className="rounded-full p-1.5 sm:p-2 text-amber-100/80 hover:text-amber-200 hover:bg-amber-300/10 transition cursor-pointer"
            title="Settings"
            aria-label="Settings"
          >
            <Settings className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Center Hero Title Crest */}
      <div className="relative z-10 flex flex-col items-center text-center my-auto px-2 sm:px-4 w-full max-w-2xl mx-auto">
        <div
          className="lex-stagger-item flex flex-col items-center text-center w-full"
          style={{ animationDelay: '0ms' }}
        >
          <div className="flex items-center justify-center gap-2 sm:gap-3 mb-2.5 w-full">
          <span className="w-6 sm:w-10 md:w-16 h-px bg-gradient-to-r from-transparent to-amber-300/70 shrink-0" />
          <span className="text-[9px] sm:text-[10px] md:text-[11px] uppercase tracking-[0.22em] sm:tracking-[0.42em] text-amber-200/90 font-medium drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            No Keybindings · Pure Typing Combat
          </span>
          <span className="w-6 sm:w-10 md:w-16 h-px bg-gradient-to-l from-transparent to-amber-300/70 shrink-0" />
        </div>

        <h1
          className="font-display font-black text-[2.95rem] sm:text-7xl md:text-8xl tracking-[0.14em] sm:tracking-[0.22em] pl-[0.14em] sm:pl-[0.22em] text-transparent bg-clip-text lex-title-glow select-none leading-none"
          style={{
            backgroundImage:
              'linear-gradient(180deg, #fffaf0 0%, #fae09b 36%, #e5b352 68%, #9f6a20 100%)',
          }}
        >
          LEXICON
        </h1>

        {/* Refined ornamental gold divider line with central diamond */}
        <div className="flex items-center justify-center gap-3 w-full max-w-xs sm:max-w-md mt-2.5 sm:mt-3 mb-2">
          <div className="flex-1 h-px bg-gradient-to-r from-transparent via-amber-300/60 to-amber-200/90" />
          <div
            className="w-2 h-2 rotate-45 border border-amber-200/90 bg-amber-300/80"
            style={{ boxShadow: '0 0 12px rgba(245, 199, 107, 0.85)' }}
          />
          <div className="flex-1 h-px bg-gradient-to-l from-transparent via-amber-300/60 to-amber-200/90" />
        </div>

        <p className="font-display text-[10px] sm:text-xs md:text-sm tracking-[0.3em] sm:tracking-[0.42em] pl-[0.3em] sm:pl-[0.42em] uppercase text-amber-100/90 drop-shadow-[0_2px_12px_rgba(0,0,0,0.95)]">
          The Typed Grimoire
        </p>

        <p
          className="max-w-md sm:max-w-lg text-[12px] sm:text-[13px] md:text-sm text-amber-50/85 mt-3.5 sm:mt-4 px-1 leading-relaxed"
          style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.92)' }}
        >
          Type <span className="font-mono-code text-sky-300 font-semibold">run</span>,{' '}
          <span className="font-mono-code text-sky-300 font-semibold">walk</span>, or{' '}
          <span className="font-mono-code text-sky-300 font-semibold">jump</span> to move. Unleash{' '}
          <span className="font-mono-code text-amber-300 font-semibold">slash</span>,{' '}
          <span className="font-mono-code text-orange-300 font-semibold">kick</span>,{' '}
          <span className="font-mono-code text-purple-300 font-semibold">fireball</span>, or{' '}
          <span className="font-mono-code text-teal-300 font-semibold">snipe</span>. Your typing
          speed multiplies every strike — and slows time while you think.
        </p>
        </div>

        {/* Action Buttons */}
        <div
          className="pointer-events-auto lex-stagger-item flex flex-col items-center gap-3 mt-7"
          style={{ animationDelay: '90ms' }}
        >
          {/* Sleek Gilded Primary CTA */}
          <button
            onClick={onOpenWorldMap}
            className="group relative overflow-hidden rounded-lg px-6 sm:px-9 py-3 sm:py-3.5 font-display font-bold tracking-[0.18em] sm:tracking-[0.24em] uppercase text-xs sm:text-sm text-[#1a1207] border border-amber-100/80 transition duration-200 hover:scale-[1.03] active:scale-[0.98] cursor-pointer max-w-full"
            style={{
              background: 'linear-gradient(180deg, #fff1c2 0%, #f2c464 48%, #c98b27 100%)',
              boxShadow:
                '0 0 34px rgba(245, 199, 107, 0.42), 0 10px 26px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.72), inset 0 -2px 0 rgba(120, 74, 14, 0.45)',
            }}
          >
            {/* Subtle sheen sweep on hover */}
            <span
              className="pointer-events-none absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-700"
              style={{
                background: 'linear-gradient(110deg, transparent 20%, rgba(255,255,255,0.48) 50%, transparent 80%)',
              }}
            />
            <span className="relative flex items-center gap-2.5">
              <Swords className="w-4 h-4" />
              Enter World Map
            </span>
          </button>

          {/* Secondary Pill Row */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              onClick={onOpenHeroSelect}
              className="lex-panel rounded-full px-4 py-2 font-display font-semibold tracking-[0.16em] uppercase text-[11px] hover:bg-white/10 transition cursor-pointer flex items-center gap-2"
              style={{ borderColor: `${hero.accentColor}66`, color: hero.accentColor }}
            >
              <User className="w-3.5 h-3.5" />
              <span>{hero.name}</span>
            </button>

            <button
              onClick={() => onStart('endless')}
              className="lex-panel rounded-full px-4 py-2 font-display font-semibold tracking-[0.16em] uppercase text-[11px] text-purple-200 border-purple-400/45 hover:border-purple-300/85 hover:bg-purple-500/15 transition cursor-pointer flex items-center gap-2"
            >
              <Flame className="w-3.5 h-3.5 text-purple-300" />
              <span>Endless</span>
            </button>

            <button
              onClick={() => onStart('dojo')}
              className="lex-panel rounded-full px-4 py-2 font-display font-semibold tracking-[0.16em] uppercase text-[11px] text-sky-200 border-sky-400/45 hover:border-sky-300/85 hover:bg-sky-500/15 transition cursor-pointer flex items-center gap-2"
            >
              <BookOpen className="w-3.5 h-3.5 text-sky-300" />
              <span>Dojo</span>
            </button>
          </div>
        </div>

        <div className="mt-5 text-[11px] text-amber-100/70 tracking-[0.14em] anim-pulse-slow drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]">
          Or type <span className="font-mono-code text-amber-300 font-bold">map</span>,{' '}
          <span className="font-mono-code text-emerald-300 font-bold">hero</span>,{' '}
          <span className="font-mono-code text-sky-300 font-bold">dojo</span>, or{' '}
          <span className="font-mono-code text-purple-300 font-bold">endless</span> and press{' '}
          <kbd className="px-1.5 py-0.5 rounded border border-amber-200/30 bg-black/55 text-amber-100 font-mono-code text-[10px]">
            Enter
          </kbd>
        </div>
      </div>

      {/* Bottom Ornamental Discipline Strip */}
      <div
        className="relative z-10 lex-stagger-item flex flex-wrap items-center justify-center gap-x-3 sm:gap-x-5 gap-y-1 text-[9px] sm:text-[10px] uppercase tracking-[0.18em] sm:tracking-[0.26em] text-amber-100/75 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]"
        style={{ animationDelay: '170ms' }}
      >
        <span className="flex items-center gap-2">
          <span className="text-amber-300 text-[8px]">◆</span> 3 Acts &amp; 3 Bosses
        </span>
        <span className="flex items-center gap-2">
          <span className="text-orange-300 text-[8px]">◆</span> 60+ Commands &amp; Synonyms
        </span>
        <span className="flex items-center gap-2">
          <span className="text-purple-300 text-[8px]">◆</span> 7 Synergy Combos
        </span>
        <span className="flex items-center gap-2">
          <span className="text-teal-300 text-[8px]">◆</span> Real 3D Physics
        </span>
      </div>
    </div>
  );
};
