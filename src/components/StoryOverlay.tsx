import React, { useCallback, useEffect, useState } from 'react';
import { ChevronRight, Coins, Flame, Heart, Shield, SkipForward, Sparkles, Award } from 'lucide-react';
import { StoryLine } from '../game/story';

export interface StoryChoice {
  id: string;
  keyword: string;
  label: string;
  virtue: string;
  rewardHint?: string;
  color?: string;
}

interface Props {
  lines: StoryLine[];
  onComplete: () => void;
  choices?: StoryChoice[];
  onChooseChoice?: (choice: StoryChoice) => void;
  onClose?: () => void;
  finishLabel?: string;
}

const getVirtueStyle = (virtue: string): { color: string; bg: string; border: string; Icon: React.FC<{ className?: string }> } => {
  const v = virtue.trim().toUpperCase();
  if (v === 'COURAGE') {
    return {
      color: '#fcd34d',
      bg: 'rgba(245, 158, 11, 0.14)',
      border: 'rgba(252, 211, 77, 0.42)',
      Icon: Flame,
    };
  }
  if (v === 'WISDOM') {
    return {
      color: '#5ce1e6',
      bg: 'rgba(56, 189, 248, 0.14)',
      border: 'rgba(92, 225, 230, 0.42)',
      Icon: Sparkles,
    };
  }
  if (v === 'MERCY') {
    return {
      color: '#4ade80',
      bg: 'rgba(74, 222, 128, 0.14)',
      border: 'rgba(74, 222, 128, 0.42)',
      Icon: Heart,
    };
  }
  if (v === 'DEFIANCE') {
    return {
      color: '#fb7185',
      bg: 'rgba(244, 63, 94, 0.14)',
      border: 'rgba(251, 113, 133, 0.42)',
      Icon: Shield,
    };
  }
  return {
    color: '#f0c975',
    bg: 'rgba(240, 201, 117, 0.12)',
    border: 'rgba(240, 201, 117, 0.38)',
    Icon: Award,
  };
};

const SpeakerCrest: React.FC<{ speaker: string; color: string }> = ({ speaker, color }) => {
  const s = speaker.toLowerCase();

  // Elder Seris — radiant Archive Tome & Sunburst
  if (s.includes('seris')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <circle cx="24" cy="24" r="19" stroke={color} strokeWidth="0.9" strokeDasharray="2 3" opacity="0.55" />
        {/* Sun rays */}
        <path d="M24 6v5M24 37v5M6 24h5M37 24h5M11.5 11.5l3.5 3.5M33 33l3.5 3.5M36.5 11.5L33 15M15 33l-3.5 3.5" stroke={color} strokeWidth="1.2" strokeLinecap="round" opacity="0.6" />
        {/* Open tome */}
        <path d="M12 18c4-1.5 8-1 12 2 4-3 8-3.5 12-2v15c-4-1.4-8-.8-12 2-4-2.8-8-3.4-12-2V18z" stroke={color} strokeWidth="1.8" strokeLinejoin="round" fill={`${color}22`} />
        <path d="M24 20v15" stroke={color} strokeWidth="1.4" />
        {/* Luminous star above tome */}
        <path d="M24 9l1.8 4.2L30 15l-4.2 1.8L24 21l-1.8-4.2L18 15l4.2-1.8L24 9z" fill={color} />
      </svg>
    );
  }

  // Watchman Echo — Spectral Shield & Halberd Blade
  if (s.includes('echo') || s.includes('watchman')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <circle cx="24" cy="14" r="8" stroke={color} strokeWidth="1" strokeDasharray="2 2" opacity="0.5" />
        <path d="M24 8l12 5v11c0 8.5-5.2 14.5-12 17-6.8-2.5-12-8.5-12-17V13l12-5z" stroke={color} strokeWidth="1.8" fill={`${color}1e`} strokeLinejoin="round" />
        <path d="M24 13v22M18 22l6-4 6 4" stroke={color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="24" cy="24" r="2.2" fill={color} />
      </svg>
    );
  }

  // Varnok — Horned Iron Great-Helm & Furnace Slit
  if (s.includes('varnok')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <path d="M12 19c-3-4-2-9 2-11 0 4 2 6 5 7M36 19c3-4 2-9-2-11 0 4-2 6-5 7" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 16h18l2 14-11 10-11-10 2-14z" stroke={color} strokeWidth="1.9" fill={`${color}24`} strokeLinejoin="round" />
        <path d="M17 24h14M24 16v21" stroke={color} strokeWidth="1.7" strokeLinecap="round" />
        <path d="M18 24l4 1.5M30 24l-4 1.5" stroke="#fff3c4" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M20 31h8" stroke={color} strokeWidth="1.4" strokeLinecap="round" opacity="0.8" />
      </svg>
    );
  }

  // Forest Spirit — Bioluminescent Canopy Leaf & Crescent
  if (s.includes('spirit') || s.includes('forest')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <path d="M24 9c10 5 14 14 8 24-2.5 4-5.5 5.5-8 6-2.5-.5-5.5-2-8-6-6-10-2-19 8-24z" stroke={color} strokeWidth="1.8" fill={`${color}22`} strokeLinejoin="round" />
        <path d="M24 12v27M24 22l-6-4M24 27l6-4M24 31l-5-3" stroke={color} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="24" cy="18" r="2.2" fill={color} />
        <circle cx="13" cy="15" r="1.2" fill={color} opacity="0.7" />
        <circle cx="35" cy="16" r="1.2" fill={color} opacity="0.7" />
      </svg>
    );
  }

  // Sylvara — Tempest Wing & Lightning Crown
  if (s.includes('sylvara')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <path d="M8 22c5-7 11-9 16-4 5-5 11-3 16 4-5 1-9 4-12 8l-4-3-4 3c-3-4-7-7-12-8z" stroke={color} strokeWidth="1.6" fill={`${color}20`} strokeLinejoin="round" />
        <path d="M26 7l-6 14h6l-4 18 11-18h-6l4-14h-5z" stroke={color} strokeWidth="1.5" fill={color} strokeLinejoin="round" />
      </svg>
    );
  }

  // Malakor — Shattered Eclipse Crown & Silent Eye
  if (s.includes('malakor')) {
    return (
      <svg viewBox="0 0 48 48" className="w-8 h-8" fill="none">
        <circle cx="24" cy="26" r="11" stroke={color} strokeWidth="1.6" fill={`${color}22`} />
        <path d="M12 20l4-11 8 6 8-6 4 11" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M15 26c2.5-3.5 5.5-5 9-5s6.5 1.5 9 5c-2.5 3.5-5.5 5-9 5s-6.5-1.5-9-5z" stroke={color} strokeWidth="1.5" fill="#090a10" />
        <path d="M24 21.5v9" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="24" cy="11" r="1.6" fill={color} />
      </svg>
    );
  }

  // Fallback — Lexicon Star + Monogram
  return (
    <span className="font-display font-black text-xl tracking-wider" style={{ color }}>
      {speaker[0]}
    </span>
  );
};

const OrnateCorner: React.FC<{ className?: string; color: string }> = ({ className = '', color }) => (
  <svg
    viewBox="0 0 28 28"
    className={`w-6 h-6 pointer-events-none absolute ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path d="M2 24V7a5 5 0 0 1 5-5h17" stroke={color} strokeWidth="1.4" strokeOpacity="0.72" strokeLinecap="round" />
    <path d="M6 19V10a4 4 0 0 1 4-4h9" stroke="#f5c76b" strokeWidth="0.9" strokeOpacity="0.5" strokeLinecap="round" />
    <path d="M2.5 2.5L7 7" stroke="#f5c76b" strokeWidth="1" strokeOpacity="0.7" strokeLinecap="round" />
    <circle cx="7.5" cy="7.5" r="1.4" fill={color} fillOpacity="0.85" />
  </svg>
);

export const StoryOverlay: React.FC<Props> = ({
  lines,
  onComplete,
  choices,
  onChooseChoice,
  onClose,
  finishLabel = 'Continue',
}) => {
  const [index, setIndex] = useState(0);
  const [shownChars, setShownChars] = useState(0);

  const line = lines[index];
  const lineText = line?.text ?? '';
  const sceneKey = lines.map((l) => `${l.speaker}:${l.text}`).join('|');

  useEffect(() => {
    setIndex(0);
    setShownChars(0);
  }, [sceneKey]);

  useEffect(() => {
    if (!lineText) return;
    if (shownChars >= lineText.length) return;
    const id = window.setTimeout(() => setShownChars((c) => c + 2), 18);
    return () => window.clearTimeout(id);
  }, [lineText, shownChars]);

  const isTyping = line ? shownChars < line.text.length : false;
  const isLastLine = index + 1 >= lines.length;
  const hasChoices = Boolean(choices && choices.length > 0 && onChooseChoice);
  const showChoices = isLastLine && hasChoices && !isTyping;

  const handleDismiss = useCallback(() => {
    if (onClose) {
      onClose();
    } else {
      onComplete();
    }
  }, [onClose, onComplete]);

  const handleAdvance = useCallback(() => {
    if (!line) return;
    if (shownChars < line.text.length) {
      setShownChars(line.text.length);
      return;
    }
    if (index + 1 < lines.length) {
      setIndex(index + 1);
      setShownChars(0);
    } else if (!hasChoices) {
      onComplete();
    }
  }, [hasChoices, index, line, lines.length, onComplete, shownChars]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (hasChoices && isLastLine && choices && onChooseChoice) {
        if (e.key === '1' || e.key === '2' || e.key === '3') {
          const picked = choices[Number(e.key) - 1];
          if (picked) {
            e.preventDefault();
            onChooseChoice(picked);
            return;
          }
        }
      }
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        handleAdvance();
      } else if (e.key === 'Escape') {
        handleDismiss();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [choices, handleAdvance, handleDismiss, hasChoices, isLastLine, onChooseChoice]);

  if (!line) return null;

  const choiceCount = choices?.length ?? 0;
  const gridColsClass =
    choiceCount <= 1
      ? 'grid-cols-1'
      : choiceCount === 2
        ? 'grid-cols-1 sm:grid-cols-2'
        : 'grid-cols-1 sm:grid-cols-3';

  return (
    <div
      className="lex-backdrop-enter fixed inset-x-0 bottom-0 z-40 px-3 pt-10 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-4 sm:pt-16 sm:pb-5 md:px-8 md:pb-7 flex justify-center select-none"
      style={{
        background:
          'linear-gradient(180deg, transparent 0%, rgba(5,7,14,0.68) 42%, rgba(4,6,12,0.92) 100%)',
      }}
      onClick={handleAdvance}
    >
      {/* Subtle ambient speaker aura beneath card */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-0 h-44 opacity-30 transition-colors duration-500 motion-reduce:transition-none"
        style={{
          background: `radial-gradient(ellipse 55% 85% at 50% 100%, ${line.color}40 0%, transparent 75%)`,
        }}
      />

      <div
        className="lex-modal-enter relative lex-panel rounded-2xl w-[min(880px,96vw)] max-h-[82dvh] overflow-y-auto lex-scroll px-4 py-4 sm:px-6 sm:py-5 md:px-8 md:py-6 flex flex-col gap-3 sm:gap-3.5 cursor-pointer transition-colors duration-300 motion-reduce:transition-none"
        style={{
          borderColor: `${line.color}66`,
          boxShadow: `0 18px 48px rgba(0,0,0,0.72), 0 0 36px ${line.color}1e, inset 0 1px 0 rgba(255,244,210,0.14)`,
        }}
      >
        {/* Top ambient speaker glow line + center diamond jewel */}
        <div
          className="pointer-events-none absolute top-0 inset-x-10 h-[2px]"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${line.color} 50%, transparent 100%)`,
            boxShadow: `0 0 14px ${line.color}`,
          }}
        />
        <div
          className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border"
          style={{
            background: line.color,
            borderColor: '#fef3c7',
            boxShadow: `0 0 10px ${line.color}`,
          }}
        />

        {/* Gilded ornamental corners */}
        <OrnateCorner className="top-1.5 left-1.5" color={line.color} />
        <OrnateCorner className="top-1.5 right-1.5 scale-x-[-1]" color={line.color} />
        <OrnateCorner className="bottom-1.5 left-1.5 scale-y-[-1]" color={line.color} />
        <OrnateCorner className="bottom-1.5 right-1.5 scale-[-1]" color={line.color} />

        {/* Subtle inner hairline frame */}
        <div
          className="pointer-events-none absolute inset-2.5 rounded-xl border opacity-30"
          style={{ borderColor: `${line.color}55` }}
        />

        {/* Header Row: Medallion Portrait + Speaker Name + Skip */}
        <div className="relative z-10 flex items-center justify-between gap-2.5 sm:gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            {/* Ornate Speaker Crest Medallion */}
            <div className="relative flex items-center justify-center shrink-0">
              <div
                className="w-11 h-11 sm:w-14 sm:h-14 rounded-full flex items-center justify-center border-2 relative overflow-hidden"
                style={{
                  borderColor: `${line.color}aa`,
                  background: `radial-gradient(circle at 35% 30%, ${line.color}30 0%, rgba(10,12,22,0.96) 72%)`,
                  boxShadow: `0 0 22px ${line.color}3d, inset 0 0 12px ${line.color}22`,
                }}
              >
                <SpeakerCrest speaker={line.speaker} color={line.color} />
              </div>
              <div
                className="pointer-events-none absolute -inset-1 rounded-full border border-dashed opacity-45"
                style={{ borderColor: line.color }}
              />
            </div>

            <div className="flex flex-col gap-0.5">
              <div
                className="font-display font-black text-lg md:text-xl tracking-[0.12em] leading-tight"
                style={{
                  color: line.color,
                  textShadow: `0 0 18px ${line.color}44`,
                }}
              >
                {line.speaker}
              </div>
              <div className="flex items-center gap-2">
                <span
                  className="inline-block w-3 h-px opacity-75"
                  style={{ background: line.color }}
                />
                <span className="text-[10px] uppercase tracking-[0.26em] text-amber-100/65 font-medium">
                  {line.role}
                </span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleDismiss();
            }}
            className="px-3 py-1.5 rounded-lg bg-white/[0.05] border border-amber-200/20 text-[10px] uppercase tracking-[0.22em] text-amber-100/75 hover:text-amber-50 hover:border-amber-300/50 hover:bg-white/[0.1] transition flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <SkipForward className="w-3 h-3" /> Skip
          </button>
        </div>

        {/* Dialogue text */}
        <div className="relative z-10 pl-1 pr-2">
          <p className="text-[15px] md:text-[17px] text-amber-50/95 leading-[1.68] min-h-[3.4rem] tracking-[0.01em] font-normal">
            <span
              className="font-display text-lg mr-1.5 opacity-60 align-baseline"
              style={{ color: line.color }}
            >
              “
            </span>
            {line.text.slice(0, shownChars)}
            {isTyping ? (
              <span
                className="inline-block ml-0.5 animate-pulse font-bold"
                style={{ color: line.color }}
              >
                ▍
              </span>
            ) : (
              <span
                className="font-display text-lg ml-1 opacity-60 align-baseline"
                style={{ color: line.color }}
              >
                ”
              </span>
            )}
          </p>
        </div>

        {/* Optional Branching Dialogue Choices (shown cleanly on final line) */}
        {showChoices && choices && onChooseChoice && (
          <div
            className="relative z-10 flex flex-col gap-2 pt-1"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lex-backdrop-enter flex items-center gap-3">
              <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-300/35 to-amber-300/15" />
              <span className="text-[9px] uppercase tracking-[0.28em] text-amber-200/70 font-display font-semibold">
                Choose Your Response
              </span>
              <div className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-300/35 to-amber-300/15" />
            </div>

            <div className={`grid ${gridColsClass} gap-2.5`}>
              {choices.map((choice, i) => {
                const vStyle = getVirtueStyle(choice.virtue);
                const VirtueIcon = vStyle.Icon;
                const accent = choice.color ?? vStyle.color;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onChooseChoice(choice);
                    }}
                    className="lex-stagger-item group text-left rounded-xl border px-3.5 py-2.5 flex flex-col gap-1.5 transition-all duration-200 cursor-pointer hover:-translate-y-0.5 hover:brightness-110 active:scale-[0.985] active:translate-y-0 motion-reduce:transition-none focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70"
                    style={{
                      animationDelay: `${i * 55}ms`,
                      background:
                        'linear-gradient(180deg, rgba(28, 23, 20, 0.88) 0%, rgba(14, 12, 18, 0.94) 100%)',
                      borderColor: vStyle.border,
                      boxShadow:
                        '0 6px 18px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,232,173,0.14)',
                    }}
                  >
                    {/* Top row: keycap + typeable keyword + virtue badge */}
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span
                          className="inline-flex items-center justify-center w-5 h-5 rounded-md border font-mono-code text-[10px] font-bold shrink-0 transition-colors"
                          style={{
                            borderColor: `${accent}70`,
                            background: `${accent}1c`,
                            color: accent,
                          }}
                        >
                          {i + 1}
                        </span>
                        <span
                          className="px-2 py-0.5 rounded-full border font-mono-code text-[10px] font-bold uppercase tracking-[0.12em] truncate"
                          style={{
                            borderColor: 'rgba(245, 199, 107, 0.5)',
                            background: 'rgba(245, 199, 107, 0.14)',
                            color: '#ffe8ad',
                          }}
                        >
                          {choice.keyword}
                        </span>
                      </div>

                      <span
                        className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full border text-[9px] font-display font-bold uppercase tracking-[0.14em] shrink-0"
                        style={{
                          color: vStyle.color,
                          background: vStyle.bg,
                          borderColor: vStyle.border,
                        }}
                      >
                        <VirtueIcon className="w-2.5 h-2.5" />
                        {choice.virtue}
                      </span>
                    </div>

                    {/* Choice label + optional reward hint */}
                    <div className="flex items-end justify-between gap-2 pt-0.5">
                      <span className="text-[12.5px] leading-snug text-amber-50/92 group-hover:text-amber-100 transition-colors">
                        {choice.label}
                      </span>
                      {choice.rewardHint && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono-code font-semibold text-amber-300/95 shrink-0 px-1.5 py-0.5 rounded bg-amber-400/10 border border-amber-300/25">
                          {/\bg\b|gold/i.test(choice.rewardHint) ? (
                            <Coins className="w-2.5 h-2.5 text-amber-300" />
                          ) : (
                            <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                          )}
                          {choice.rewardHint}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer: Diamond Progress Pips + Crisp Prompt */}
        <div className="relative z-10 flex items-center justify-between pt-2 border-t border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5" aria-hidden="true">
              {lines.map((_, i) => (
                <span
                  key={i}
                  className="inline-block w-2 h-2 rotate-45 border transition-all duration-300"
                  style={{
                    borderColor: i <= index ? line.color : 'rgba(255,255,255,0.22)',
                    background:
                      i < index
                        ? `${line.color}99`
                        : i === index
                          ? line.color
                          : 'transparent',
                    transform: i === index ? 'rotate(45deg) scale(1.2)' : 'rotate(45deg)',
                    boxShadow: i === index ? `0 0 8px ${line.color}` : undefined,
                  }}
                />
              ))}
            </div>
            <span className="text-[10px] font-mono-code tracking-widest text-amber-100/55">
              {index + 1} / {lines.length}
            </span>
          </div>

          <span
            className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.2em] uppercase transition-opacity"
            style={{ color: isTyping ? 'rgba(254,243,199,0.65)' : '#fcd34d' }}
          >
            {isTyping
              ? 'Reveal'
              : !isLastLine
                ? 'Continue'
                : hasChoices
                  ? 'Choose Oath'
                  : finishLabel}
            <span className="text-amber-100/45 font-normal tracking-wider hidden sm:inline">
              {showChoices
                ? `· 1–${Math.min(3, choiceCount)} / Click`
                : '· Enter / Click'}
            </span>
            <ChevronRight
              className={`w-3.5 h-3.5 ${!isTyping && !showChoices ? 'animate-pulse text-amber-300' : ''}`}
            />
          </span>
        </div>
      </div>
    </div>
  );
};
