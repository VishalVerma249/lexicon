import React, { useEffect, useMemo, useRef, useState } from 'react';
import anime from 'animejs';
import {
  BookOpen,
  Coins,
  Crosshair,
  Flame,
  Map as MapIcon,
  Pause,
  ScrollText,
  Settings,
  Shield,
  Snowflake,
  Sparkles,
  Star,
  Sword,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import {
  DISCIPLINE_META,
  getAutocomplete,
  getPrefixMatches,
  hasValidPrefix,
  normalizeText,
  parseCommand,
} from '../game/commands';
import { GameSnapshot, WpmTier } from '../game/types';
import { ActionDock } from './ActionDock';
import { Minimap } from './Minimap';
import { QuestTracker } from './QuestTracker';

interface Props {
  snap: GameSnapshot;
  inputValue: string;
  inputRef: React.RefObject<HTMLInputElement>;
  onInputChange: (val: string) => void;
  onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onQuickChip: (cmd: string) => void;
  onClearInput?: () => void;
  onToggleDock: () => void;
  onOpenWorldMap: () => void;
  onOpenCodex: () => void;
  onOpenJournal: () => void;
  onOpenSettings: () => void;
  onPause: () => void;
  onTalkNpc?: () => void;
  onOpenShop?: () => void;
  onEnterBattle?: () => void;
  typoMode: 'forgiving' | 'strict';
  inputMode: 'instant' | 'enter';
  inputErrorFlash: number;
}

const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Tracks a delayed ghost/rally bar percentage.
 * Snaps immediately on heal/gain (or key reset); lags cleanly via `.lex-ghost-bar` on damage.
 */
function useGhostBar(pct: number, resetKey?: string) {
  const [ghostPct, setGhostPct] = useState(pct);
  const [snapImmediate, setSnapImmediate] = useState(false);
  const prevPctRef = useRef(pct);
  const prevKeyRef = useRef(resetKey);

  useEffect(() => {
    if (resetKey !== undefined && resetKey !== prevKeyRef.current) {
      prevKeyRef.current = resetKey;
      prevPctRef.current = pct;
      setSnapImmediate(true);
      setGhostPct(pct);
      return;
    }

    const prev = prevPctRef.current;
    prevPctRef.current = pct;

    if (pct >= prev) {
      setSnapImmediate(true);
      setGhostPct(pct);
      return;
    }

    setSnapImmediate(false);
    setGhostPct(pct);
  }, [pct, resetKey]);

  return { ghostPct, snapImmediate };
}

const EnemyHpBar: React.FC<{ pct: number; isTargeted: boolean }> = ({ pct, isTargeted }) => {
  const { ghostPct, snapImmediate } = useGhostBar(pct);

  return (
    <div className="relative w-18 sm:w-24 h-1.5 rounded-full bg-black/75 overflow-hidden border border-white/15">
      <div
        className="absolute inset-y-0 left-0 bg-amber-100/85 lex-ghost-bar"
        style={{
          width: `${ghostPct}%`,
          transition: snapImmediate ? 'none' : undefined,
        }}
      />
      <div
        className="relative h-full transition-all duration-100"
        style={{
          width: `${pct}%`,
          background: isTargeted ? 'linear-gradient(90deg, #ef4444, #f59e0b)' : '#dc2626',
        }}
      />
    </div>
  );
};

function getStyleRankMeta(rank: string): { className: string; style?: React.CSSProperties } {
  const r = rank.toUpperCase();
  if (r === 'S+') {
    return {
      className: 'text-amber-50 border-rose-300/85 font-black',
      style: {
        background: 'linear-gradient(135deg, rgba(190, 18, 60, 0.94) 0%, rgba(217, 119, 6, 0.94) 100%)',
        boxShadow: '0 0 12px rgba(244, 63, 94, 0.55), inset 0 1px 0 rgba(255, 244, 214, 0.45)',
      },
    };
  }
  if (r === 'S') {
    return {
      className: 'text-amber-100 border-amber-300/80 bg-amber-900/75 font-black',
      style: {
        boxShadow: '0 0 10px rgba(245, 199, 107, 0.42), inset 0 1px 0 rgba(255, 232, 173, 0.35)',
      },
    };
  }
  if (r === 'A') {
    return {
      className: 'text-emerald-200 border-emerald-400/65 bg-emerald-950/75 font-bold',
    };
  }
  if (r === 'B') {
    return {
      className: 'text-sky-200 border-sky-400/60 bg-sky-950/75 font-bold',
    };
  }
  return {
    className: 'text-slate-300/85 border-slate-400/35 bg-slate-900/75 font-semibold',
  };
}

const WPM_TIER_BADGE: Partial<Record<WpmTier, { label: string; className: string; style?: React.CSSProperties }>> = {
  swift: {
    label: 'SWIFT',
    className: 'border-sky-400/60 bg-sky-500/20 text-sky-200',
  },
  mastered: {
    label: 'MASTERED',
    className: 'border-emerald-400/65 bg-emerald-500/20 text-emerald-200',
  },
  legendary: {
    label: 'LEGENDARY!',
    className: 'border-amber-300/80 bg-gradient-to-r from-amber-500/30 via-rose-500/30 to-amber-500/30 text-amber-100',
    style: { boxShadow: '0 0 10px rgba(245, 199, 107, 0.4)' },
  },
};

/**
 * Renders a word with Write'n'Slash style per-letter progress highlighting:
 * matched letters glow gold/emerald, next letter is accented, untyped stay crisp white.
 */
const LiveWord: React.FC<{
  word: string;
  typed: string;
  accentColor: string;
  isError?: boolean;
}> = ({ word, typed, accentColor, isError }) => {
  const cleanTyped = normalizeText(typed);
  const cleanWord = normalizeText(word);
  const matches = cleanTyped.length > 0 && cleanWord.startsWith(cleanTyped);
  const matchLen = matches ? cleanTyped.length : 0;

  return (
    <span className="font-mono-code font-bold uppercase tracking-[0.14em]">
      {word.split('').map((ch, idx) => {
        if (isError && cleanTyped.length > 0) {
          return (
            <span key={idx} className="text-rose-400">
              {ch}
            </span>
          );
        }
        if (idx < matchLen) {
          return (
            <span
              key={idx}
              style={{
                color: '#4ade80',
                textShadow: '0 0 8px rgba(74, 222, 128, 0.75)',
              }}
            >
              {ch}
            </span>
          );
        }
        if (matches && idx === matchLen) {
          return (
            <span
              key={idx}
              className="underline decoration-2 underline-offset-2"
              style={{ color: accentColor }}
            >
              {ch}
            </span>
          );
        }
        return (
          <span key={idx} className="text-amber-50/92">
            {ch}
          </span>
        );
      })}
    </span>
  );
};

export const HUD: React.FC<Props> = ({
  snap,
  inputValue,
  inputRef,
  onInputChange,
  onKeyDown,
  onQuickChip,
  onClearInput,
  onToggleDock,
  onOpenWorldMap,
  onOpenCodex,
  onOpenJournal,
  onOpenSettings,
  onPause,
  onTalkNpc,
  onOpenShop,
  onEnterBattle,
  typoMode,
  inputMode,
  inputErrorFlash,
}) => {
  const preview = useMemo(() => parseCommand(inputValue, typoMode), [inputValue, typoMode]);
  const suggestion = useMemo(() => getAutocomplete(inputValue), [inputValue]);
  const prefixMatches = useMemo(() => getPrefixMatches(inputValue, 5), [inputValue]);
  const isInvalidTyping = useMemo(
    () => inputValue.trim().length > 0 && !hasValidPrefix(inputValue),
    [inputValue]
  );

  // Trigger shake animation cleanly via state WITHOUT remounting <input> (which previously dropped focus & stuck text!)
  const [shakeActive, setShakeActive] = useState(false);
  const [successPulse, setSuccessPulse] = useState(false);
  const [wpmTierFlash, setWpmTierFlash] = useState<WpmTier | null>(null);
  const bannerRef = useRef<HTMLDivElement>(null);
  const activePillRef = useRef<HTMLDivElement>(null);
  const vitalsRef = useRef<HTMLDivElement>(null);
  const levelRef = useRef<HTMLSpanElement>(null);
  const goldRef = useRef<HTMLSpanElement>(null);
  const scoreRef = useRef<HTMLSpanElement>(null);
  const prevHpRef = useRef(snap.hp);
  const prevLevelRef = useRef(snap.level);
  const prevGoldRef = useRef(snap.gold ?? 0);
  const prevScoreRef = useRef(snap.score);
  const prevActionIdRef = useRef<number | undefined>(snap.activeAction?.id);
  const successTimerRef = useRef<number | null>(null);
  const tierTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
      if (tierTimerRef.current !== null) window.clearTimeout(tierTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (snap.fizzleFlash === 0 && inputErrorFlash === 0) return;
    setShakeActive(true);
    const id = window.setTimeout(() => setShakeActive(false), 340);
    return () => window.clearTimeout(id);
  }, [snap.fizzleFlash, inputErrorFlash]);

  // Anime.js punch pop for dramatic combo / wave banners
  useEffect(() => {
    if (!snap.banner || !bannerRef.current || prefersReducedMotion()) return;
    anime.remove(bannerRef.current);
    anime({
      targets: bannerRef.current,
      scale: [1.42, 1],
      opacity: [0, 1],
      translateY: [-14, 0],
      duration: 420,
      easing: 'easeOutElastic(1, 0.58)',
    });
  }, [snap.banner?.id]);

  // Anime.js snappy pop on ACTIVE action feedback pill
  useEffect(() => {
    if (!snap.activeAction || !activePillRef.current || prefersReducedMotion()) return;
    anime.remove(activePillRef.current);
    anime({
      targets: activePillRef.current,
      scale: [0.68, 1.08, 1],
      opacity: [0, 1],
      translateY: [8, 0],
      duration: 300,
      easing: 'easeOutBack',
    });
  }, [snap.activeAction?.id]);

  // Command console success pulse & brief WPM tier flash on newly executed action (NO key changes!)
  useEffect(() => {
    const action = snap.activeAction;
    if (!action) {
      prevActionIdRef.current = undefined;
      return;
    }
    if (action.id === prevActionIdRef.current) return;
    prevActionIdRef.current = action.id;

    setSuccessPulse(true);
    if (successTimerRef.current !== null) window.clearTimeout(successTimerRef.current);
    successTimerRef.current = window.setTimeout(() => setSuccessPulse(false), 440);

    if (WPM_TIER_BADGE[action.tier]) {
      setWpmTierFlash(action.tier);
      if (tierTimerRef.current !== null) window.clearTimeout(tierTimerRef.current);
      tierTimerRef.current = window.setTimeout(() => setWpmTierFlash(null), 1000);
    }
  }, [snap.activeAction?.id]);

  // Anime.js micro-jolt on top vitals bar when taking damage
  useEffect(() => {
    if (snap.hp < prevHpRef.current && vitalsRef.current && !prefersReducedMotion()) {
      anime.remove(vitalsRef.current);
      anime({
        targets: vitalsRef.current,
        translateX: [-5, 5, -3, 3, 0],
        duration: 280,
        easing: 'easeOutQuad',
      });
    }
    prevHpRef.current = snap.hp;
  }, [snap.hp]);

  // Subtle LV pop on level-up
  useEffect(() => {
    if (snap.level > prevLevelRef.current && levelRef.current && !prefersReducedMotion()) {
      anime.remove(levelRef.current);
      anime({
        targets: levelRef.current,
        scale: [1, 1.38, 1],
        duration: 420,
        easing: 'easeOutBack',
      });
    }
    prevLevelRef.current = snap.level;
  }, [snap.level]);

  // Subtle Gold micro-pop when gaining gold
  const currentGold = snap.gold ?? 0;
  useEffect(() => {
    if (currentGold > prevGoldRef.current && goldRef.current && !prefersReducedMotion()) {
      anime.remove(goldRef.current);
      anime({
        targets: goldRef.current,
        scale: [1, 1.24, 1],
        duration: 280,
        easing: 'easeOutBack',
      });
    }
    prevGoldRef.current = currentGold;
  }, [currentGold]);

  // Subtle Score micro-pop when score jumps
  useEffect(() => {
    if (snap.score > prevScoreRef.current && scoreRef.current && !prefersReducedMotion()) {
      anime.remove(scoreRef.current);
      anime({
        targets: scoreRef.current,
        scale: [1, 1.16, 1],
        duration: 240,
        easing: 'easeOutQuad',
      });
    }
    prevScoreRef.current = snap.score;
  }, [snap.score]);
  const ghostSuffix = useMemo(() => {
    if (!suggestion || !inputValue) return '';
    const lower = inputValue.toLowerCase();
    if (suggestion.primary.startsWith(lower)) {
      return suggestion.primary.slice(inputValue.length);
    }
    return '';
  }, [suggestion, inputValue]);

  const activeDiscMeta = preview ? DISCIPLINE_META[preview.command.discipline] : null;
  const hpPct = Math.max(0, Math.min(100, (snap.hp / Math.max(1, snap.maxHp)) * 100));
  const manaPct = Math.max(0, Math.min(100, (snap.mana / Math.max(1, snap.maxMana)) * 100));
  const focusPct = Math.max(0, Math.min(100, (snap.focus / Math.max(1, snap.maxFocus)) * 100));
  const xpPct = Math.max(0, Math.min(100, (snap.xp / Math.max(1, snap.xpToNext)) * 100));
  const bossHpPct = snap.boss ? Math.max(0, Math.min(100, (snap.boss.hp / Math.max(1, snap.boss.maxHp)) * 100)) : 0;
  const bossResetKey = snap.boss ? `${snap.boss.name}:${snap.boss.maxHp}` : '';

  const { ghostPct: ghostHpPct, snapImmediate: snapHpGhost } = useGhostBar(hpPct);
  const { ghostPct: ghostBossHpPct, snapImmediate: snapBossGhost } = useGhostBar(bossHpPct, bossResetKey);
  const styleRankMeta = snap.styleRank ? getStyleRankMeta(snap.styleRank) : null;

  const weaponIcon =
    snap.weapon === 'sword' ? (
      <Sword className="w-3.5 h-3.5 text-amber-300" />
    ) : snap.weapon === 'magic' ? (
      <Sparkles className="w-3.5 h-3.5 text-purple-300" />
    ) : snap.weapon === 'gun' ? (
      <Crosshair className="w-3.5 h-3.5 text-teal-300" />
    ) : (
      <Flame className="w-3.5 h-3.5 text-orange-300" />
    );

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Reactive atmospheric edge vignettes */}
      {snap.isSlowMo && (
        <div
          className="fixed inset-0 transition-opacity duration-200"
          style={{
            boxShadow: 'inset 0 0 110px rgba(99, 102, 241, 0.34)',
          }}
        />
      )}
      {snap.damageVignette > 0.02 && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow: `inset 0 0 130px rgba(239, 68, 68, ${snap.damageVignette * 0.72})`,
          }}
        />
      )}
      {snap.parryFlash > 0.02 && (
        <div
          className="fixed inset-0"
          style={{
            background: `radial-gradient(circle, rgba(252,211,77,${snap.parryFlash * 0.25}) 0%, transparent 65%)`,
          }}
        />
      )}

      {/* World-projected Enemy HP / Status / Write'n'Slash Diegetic Action Words */}
      <div className="fixed inset-0">
        {snap.enemiesHud.map((e) => {
          if (!e.visible || e.isBoss) return null;
          const pct = Math.max(0, Math.min(100, (e.hp / Math.max(1, e.maxHp)) * 100));
          const spct = e.maxShield > 0 ? Math.max(0, Math.min(100, (e.shield / e.maxShield) * 100)) : 0;
          const wMeta = DISCIPLINE_META[e.weaknessDiscipline];
          // Pick crisp diegetic command word to display over enemy (Write'n'Slash style!)
          const suggestedWord = e.isTelegraphing
            ? 'parry'
            : e.statuses.freeze > 0
              ? 'kick'
              : e.shield > 0
                ? 'palm'
                : e.weaknessDiscipline === 'gun'
                  ? 'snipe'
                  : e.weaknessDiscipline === 'martial'
                    ? 'kick'
                    : e.weaknessDiscipline === 'magic'
                      ? 'fireball'
                      : 'slash';
          const cleanTyped = normalizeText(inputValue);
          const wordMatching = cleanTyped.length > 0 && suggestedWord.startsWith(cleanTyped);
          return (
            <div
              key={e.id}
              className="absolute flex flex-col items-center gap-0.5 pointer-events-none"
              style={{
                left: `${e.x}%`,
                top: `${e.y}%`,
                transform: 'translate(-50%, -100%)',
                zIndex: e.isTargeted || e.isTelegraphing ? 15 : 5,
              }}
            >
              {/* Diegetic Write'n'Slash Live Word Pill directly over enemy head! */}
              {(e.isTargeted || e.isTelegraphing || wordMatching) && (
                <div
                  className={`relative overflow-hidden px-2 ${
                    e.isTelegraphing ? 'pt-0.5 pb-1.5' : 'py-0.5'
                  } rounded-md border text-[11px] leading-none shadow-lg transition-transform duration-75 ${
                    e.isTelegraphing ? 'animate-pulse scale-110' : wordMatching ? 'scale-110' : ''
                  } ${isInvalidTyping && e.isTargeted ? 'anim-shake-x' : ''}`}
                  style={{
                    background: e.isTelegraphing
                      ? 'rgba(127, 29, 29, 0.94)'
                      : wordMatching
                        ? 'rgba(6, 40, 28, 0.94)'
                        : 'rgba(10, 12, 20, 0.88)',
                    borderColor: e.isTelegraphing
                      ? '#f87171'
                      : wordMatching
                        ? '#4ade80'
                        : isInvalidTyping && e.isTargeted
                          ? '#f43f5e'
                          : wMeta.border,
                    boxShadow: wordMatching
                      ? '0 0 14px rgba(74, 222, 128, 0.45)'
                      : e.isTelegraphing
                        ? '0 0 14px rgba(248, 113, 113, 0.55)'
                        : undefined,
                  }}
                >
                  <LiveWord
                    word={suggestedWord}
                    typed={inputValue}
                    accentColor={e.isTelegraphing ? '#fca5a5' : wMeta.color}
                    isError={isInvalidTyping && e.isTargeted}
                  />
                  {e.isTelegraphing && (
                    <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-black/55">
                      <div
                        className="h-full bg-gradient-to-r from-amber-300 via-rose-300 to-white transition-[width] duration-75"
                        style={{
                          width: `${Math.round(Math.max(0, Math.min(1, e.telegraphProgress)) * 100)}%`,
                        }}
                      />
                    </div>
                  )}
                </div>
              )}
              <div className="flex items-center gap-1 text-[9px] font-semibold tracking-wider uppercase px-1.5 py-0.5 rounded bg-black/65 border border-white/10">
                <span className={e.isTargeted ? 'text-amber-300' : 'text-amber-50/85'}>{e.name}</span>
                {e.isTargeted && (
                  <span className="px-1 rounded text-[8px]" style={{ color: wMeta.color, background: 'rgba(0,0,0,0.6)' }}>
                    {e.weaknessLabel}
                  </span>
                )}
              </div>
              <EnemyHpBar pct={pct} isTargeted={e.isTargeted} />
              {e.shield > 0 && (
                <div className="w-24 h-1 rounded-full bg-black/60 overflow-hidden">
                  <div className="h-full bg-purple-400" style={{ width: `${spct}%` }} />
                </div>
              )}
              {(e.statuses.burn > 0 || e.statuses.freeze > 0 || e.statuses.shock > 0 || e.statuses.stun > 0) && (
                <div className="flex items-center gap-1 text-[8px] font-bold tracking-wider">
                  {e.statuses.burn > 0 && (
                    <span className="px-1 py-0.5 rounded bg-orange-600/90 text-white flex items-center gap-0.5 leading-none border border-orange-300/40">
                      <Flame className="w-2 h-2 shrink-0" />
                      BURN
                    </span>
                  )}
                  {e.statuses.freeze > 0 && (
                    <span className="px-1 py-0.5 rounded bg-cyan-400/95 text-slate-950 flex items-center gap-0.5 leading-none border border-cyan-100/50">
                      <Snowflake className="w-2 h-2 shrink-0" />
                      ICE
                    </span>
                  )}
                  {e.statuses.shock > 0 && (
                    <span className="px-1 py-0.5 rounded bg-indigo-500/90 text-white flex items-center gap-0.5 leading-none border border-indigo-200/40">
                      <Zap className="w-2 h-2 shrink-0" />
                      SHOCK
                    </span>
                  )}
                  {e.statuses.stun > 0 && (
                    <span className="px-1 py-0.5 rounded bg-amber-300/95 text-slate-950 flex items-center gap-0.5 leading-none border border-amber-100/60">
                      <Star className="w-2 h-2 shrink-0" />
                      STUN
                    </span>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* Floating Damage / Combo Numbers */}
        {snap.floatingTexts.map((f) => (
          <div
            key={f.id}
            className="absolute anim-float-up text-center whitespace-nowrap drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]"
            style={{ left: `${f.x}%`, top: `${f.y}%`, color: f.color }}
          >
            <div className={f.size === 'lg' ? 'font-display font-black text-2xl' : f.size === 'md' ? 'font-display font-bold text-lg' : 'font-bold text-xs'}>
              {f.text}
            </div>
            {f.subtext && (
              <div className="text-[10px] tracking-widest uppercase font-semibold opacity-90">{f.subtext}</div>
            )}
          </div>
        ))}
      </div>

      {/* ==================== TOP BAR: MOBILE COMPACT 2-ROW HUD (<640px) ==================== */}
      <div className="relative z-10 flex sm:hidden flex-col gap-1.5 px-2.5 pt-[max(0.5rem,env(safe-area-inset-top))]">
        {/* Row 1: Compact Vitals Card + Right Rank/Score/Icon Bar */}
        <div className="flex items-start justify-between gap-1.5 min-w-0">
          {/* Compact Left Vitals */}
          <div className="lex-panel rounded-xl px-2.5 py-1.5 flex-1 min-w-0 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-1 text-[9.5px] font-mono-code min-w-0">
              <div className="flex items-center gap-1 font-sans uppercase tracking-wider font-semibold text-amber-100 min-w-0 truncate">
                {weaponIcon}
                <span className="truncate">{snap.heroName}</span>
                <span className="text-amber-300 font-bold shrink-0">L{snap.level}</span>
              </div>
              <span
                className={`shrink-0 text-[9px] ${
                  snap.overdrive >= 100
                    ? 'px-1 py-0.5 rounded-full border border-amber-300/85 bg-amber-500/25 text-amber-200 font-bold leading-none anim-overdrive'
                    : 'text-amber-100/60'
                }`}
              >
                OD {snap.overdrive}%
              </span>
            </div>

            {/* Mobile HP bar */}
            <div className="relative h-2 rounded-full bg-black/70 overflow-hidden border border-white/10">
              <div
                className="absolute inset-y-0 left-0 bg-amber-100/80 lex-ghost-bar"
                style={{
                  width: `${ghostHpPct}%`,
                  transition: snapHpGhost ? 'none' : undefined,
                }}
              />
              <div
                className="relative h-full transition-all duration-150 lex-bar-sheen"
                style={{
                  width: `${hpPct}%`,
                  background: 'linear-gradient(90deg, #b91c1c, #ef4444, #f59e0b)',
                }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[8px] font-mono-code font-bold text-white drop-shadow">
                {snap.hp}/{snap.maxHp}
              </span>
            </div>

            {/* Twin Slim Mana + Focus Bars */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className="h-1 rounded-full bg-black/65 overflow-hidden">
                <div className="h-full transition-all duration-100" style={{ width: `${manaPct}%`, background: 'linear-gradient(90deg, #7c3aed, #c084fc)' }} />
              </div>
              <div className="h-1 rounded-full bg-black/65 overflow-hidden">
                <div className="h-full transition-all duration-75" style={{ width: `${focusPct}%`, background: 'linear-gradient(90deg, #0284c7, #7dd3fc)' }} />
              </div>
            </div>

            {/* Compact Ammo / Potions / Gold / Stance strip */}
            <div className="flex items-center justify-between text-[8.5px] font-mono-code gap-1 text-amber-100/80">
              <span className="text-sky-300 uppercase truncate">{snap.stance}</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <span className="text-teal-300">A:{snap.ammo}</span>
                <span className="text-pink-300">P:{snap.potions}</span>
                <span className="text-amber-300 flex items-center gap-0.5">
                  <Coins className="w-2.5 h-2.5" />
                  {currentGold}
                </span>
              </div>
            </div>
          </div>

          {/* Right Cluster: Style Rank + Score + 5 Compact Icons */}
          <div className="flex flex-col items-end gap-1 shrink-0">
            <div className="flex items-center gap-1">
              {snap.styleRank && styleRankMeta && (
                <span
                  className={`px-1.5 py-0.5 rounded-full border text-[9px] font-display tracking-wider leading-tight backdrop-blur-sm ${styleRankMeta.className}`}
                  style={styleRankMeta.style}
                >
                  {snap.styleRank}
                </span>
              )}
              <div className="lex-panel rounded-full px-2 py-0.5 flex items-center gap-1.5 text-[9px] font-mono-code">
                <span className="text-amber-300 font-bold">
                  {snap.mode === 'dojo' ? 'DOJO' : `W${snap.wave}`}
                </span>
                <span className="text-amber-100 font-bold">{snap.score.toLocaleString()}</span>
              </div>
            </div>

            <div className="pointer-events-auto flex items-center gap-1">
              <button onClick={onOpenWorldMap} className="lex-panel rounded-md p-1.5 text-emerald-300 cursor-pointer" aria-label="World Map">
                <MapIcon className="w-3.5 h-3.5" />
              </button>
              <button onClick={onOpenJournal} className="lex-panel rounded-md p-1.5 text-amber-300 cursor-pointer" aria-label="Quest Journal">
                <ScrollText className="w-3.5 h-3.5" />
              </button>
              <button onClick={onOpenCodex} className="lex-panel rounded-md p-1.5 text-amber-100 cursor-pointer" aria-label="Grimoire">
                <BookOpen className="w-3.5 h-3.5" />
              </button>
              <button onClick={onOpenSettings} className="lex-panel rounded-md p-1.5 text-amber-100/80 cursor-pointer" aria-label="Settings">
                <Settings className="w-3.5 h-3.5" />
              </button>
              <button onClick={onPause} className="lex-panel rounded-md p-1.5 text-amber-100/80 cursor-pointer" aria-label="Pause">
                <Pause className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Row 2: Compact Circular Minimap + Quest Pill & Active Buff Chips */}
        <div className="flex items-start justify-between gap-2 min-w-0">
          <Minimap snap={snap} worldNpcs={snap.worldNpcs} compact />
          <div className="flex flex-col items-end gap-1 min-w-0 flex-1">
            {snap.questState && (
              <QuestTracker questState={snap.questState} onOpenJournal={onOpenJournal} />
            )}
            {(snap.isIgnitedBlade || snap.hasShield || snap.isLevitation || snap.isSlowMo) && (
              <div className="flex justify-end flex-wrap gap-1">
                {snap.isSlowMo && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/40 text-[7.5px] font-bold text-indigo-200 flex items-center gap-0.5 leading-none">
                    <Timer className="w-2 h-2 shrink-0" />SLOW
                  </span>
                )}
                {snap.isIgnitedBlade && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/30 border border-orange-400/40 text-[7.5px] font-bold text-orange-200 flex items-center gap-0.5 leading-none">
                    <Flame className="w-2 h-2 shrink-0" />FIRE
                  </span>
                )}
                {snap.hasShield && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400/40 text-[7.5px] font-bold text-sky-200 flex items-center gap-0.5 leading-none">
                    <Shield className="w-2 h-2 shrink-0" />WARD
                  </span>
                )}
              </div>
            )}
            {snap.boss && (
              <div className="lex-panel rounded-lg px-2 py-1 w-full max-w-[230px] flex flex-col gap-0.5 border-rose-400/50">
                <div className="flex items-center justify-between text-[9px] gap-1">
                  <span className="font-display font-bold uppercase tracking-wider text-amber-100 truncate">
                    {snap.boss.name}
                  </span>
                  <span className="font-mono-code text-[8.5px] text-rose-200 shrink-0">{snap.boss.hp}/{snap.boss.maxHp}</span>
                </div>
                <div className="relative h-1.5 rounded-full bg-black/75 overflow-hidden border border-rose-400/35">
                  <div
                    className="absolute inset-y-0 left-0 bg-amber-100/80 lex-ghost-bar"
                    style={{ width: `${ghostBossHpPct}%`, transition: snapBossGhost ? 'none' : undefined }}
                  />
                  <div
                    className="relative h-full transition-all duration-150"
                    style={{ width: `${bossHpPct}%`, background: 'linear-gradient(90deg, #991b1b, #ef4444, #f59e0b)' }}
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ==================== TOP BAR (DESKTOP >=640px): WIDE OPEN, AIRY, ZERO CLUTTER ==================== */}
      <div className="relative z-10 hidden sm:flex items-start justify-between px-4 pt-3 gap-3">
        {/* TOP-LEFT: Small Circular Radar Minimap */}
        <Minimap snap={snap} worldNpcs={snap.worldNpcs} />

        {/* TOP-CENTER: Sleek Wide Horizontal Vitals Bar (+ Boss bar neatly underneath) */}
        <div className="flex flex-col items-center gap-2 w-[min(490px,48vw)]">
          <div ref={vitalsRef} className="lex-panel rounded-2xl px-4 py-2 w-full flex flex-col gap-1.5">
            {/* Meta row: Hero · Stance · LV · Ammo · POT · Gold · OD */}
            <div className="flex items-center justify-between text-[10px] font-mono-code gap-2">
              <div className="flex items-center gap-1.5 font-sans uppercase tracking-wider font-semibold text-amber-100">
                {weaponIcon}
                <span>{snap.heroName}</span>
                <span className="opacity-35">·</span>
                <span className="text-sky-300">{snap.stance}</span>
                <span ref={levelRef} className="inline-block text-amber-300 font-bold ml-1">
                  LV{snap.level}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <div className="flex items-center gap-0.5" title="Gun Ammo">
                  {Array.from({ length: Math.min(8, snap.maxAmmo) }).map((_, i) => (
                    <span
                      key={i}
                      className={`w-1.5 h-2.5 rounded-sm ${i < snap.ammo ? 'bg-teal-300' : 'bg-white/15'}`}
                    />
                  ))}
                </div>
                <span className="text-pink-300">P:{snap.potions}</span>
                <span ref={goldRef} className="text-amber-300 flex items-center gap-0.5">
                  <Coins className="w-2.5 h-2.5" />
                  {currentGold}
                </span>
                <span
                  className={
                    snap.overdrive >= 100
                      ? 'px-1.5 py-0.5 rounded-full border border-amber-300/85 bg-amber-500/25 text-amber-200 font-bold leading-none anim-overdrive'
                      : 'text-amber-100/55'
                  }
                >
                  OD {snap.overdrive}%
                </span>
              </div>
            </div>

            {/* Main HP Bar with trailing ghost/rally damage bar */}
            <div className="relative h-2.5 rounded-full bg-black/70 overflow-hidden border border-white/10">
              <div
                className="absolute inset-y-0 left-0 bg-amber-100/80 lex-ghost-bar"
                style={{
                  width: `${ghostHpPct}%`,
                  transition: snapHpGhost ? 'none' : undefined,
                }}
              />
              <div
                className="relative h-full transition-all duration-150 lex-bar-sheen"
                style={{
                  width: `${hpPct}%`,
                  background: 'linear-gradient(90deg, #b91c1c, #ef4444, #f59e0b)',
                }}
              />
              <span className="absolute inset-0 flex items-center justify-center text-[9px] font-mono-code font-bold text-white drop-shadow">
                {snap.hp} / {snap.maxHp}{snap.hasShield ? ` (+${snap.shieldAmount})` : ''}
              </span>
            </div>

            {/* Twin Slim Mana + Focus Bars */}
            <div className="grid grid-cols-2 gap-2">
              <div className="h-1.5 rounded-full bg-black/65 overflow-hidden" title={`Mana ${snap.mana}/${snap.maxMana}`}>
                <div
                  className="h-full transition-all duration-100"
                  style={{ width: `${manaPct}%`, background: 'linear-gradient(90deg, #7c3aed, #c084fc)' }}
                />
              </div>
              <div className="h-1.5 rounded-full bg-black/65 overflow-hidden" title={`Focus ${snap.focus}%`}>
                <div
                  className="h-full transition-all duration-75"
                  style={{ width: `${focusPct}%`, background: 'linear-gradient(90deg, #0284c7, #7dd3fc)' }}
                />
              </div>
            </div>

            {/* Hairline XP strip */}
            <div className="h-0.5 w-full bg-white/10 rounded-full overflow-hidden">
              <div className="h-full bg-amber-300/80" style={{ width: `${xpPct}%` }} />
            </div>

            {/* Compact active buff chips with icons */}
            {(snap.isIgnitedBlade || snap.hasShield || snap.isLevitation || snap.isSlowMo) && (
              <div className="flex justify-center flex-wrap gap-1.5 pt-0.5">
                {snap.isSlowMo && (
                  <span className="px-1.5 py-0.5 rounded bg-indigo-500/30 border border-indigo-400/40 text-[8px] font-bold text-indigo-200 flex items-center gap-0.5 tracking-wider leading-none">
                    <Timer className="w-2.5 h-2.5 shrink-0" />
                    SLOW-MO
                  </span>
                )}
                {snap.isIgnitedBlade && (
                  <span className="px-1.5 py-0.5 rounded bg-orange-500/30 border border-orange-400/40 text-[8px] font-bold text-orange-200 flex items-center gap-0.5 tracking-wider leading-none">
                    <Flame className="w-2.5 h-2.5 shrink-0" />
                    IGNITED
                  </span>
                )}
                {snap.hasShield && (
                  <span className="px-1.5 py-0.5 rounded bg-sky-500/30 border border-sky-400/40 text-[8px] font-bold text-sky-200 flex items-center gap-0.5 tracking-wider leading-none">
                    <Shield className="w-2.5 h-2.5 shrink-0" />
                    WARD
                  </span>
                )}
                {snap.isLevitation && (
                  <span className="px-1.5 py-0.5 rounded bg-violet-500/30 border border-violet-400/40 text-[8px] font-bold text-violet-200 flex items-center gap-0.5 tracking-wider leading-none">
                    <Sparkles className="w-2.5 h-2.5 shrink-0" />
                    LEVITATE
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Boss Health Bar (appears cleanly beneath vitals ONLY during bosses!) */}
          {snap.boss && (
            <div className="lex-panel rounded-xl px-4 py-1.5 w-full flex flex-col gap-1 border-rose-400/50">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-display font-bold uppercase tracking-widest text-amber-100">
                  {snap.boss.name} <span className="text-rose-300 text-[10px] font-sans ml-1">{snap.boss.title}</span>
                </span>
                <span className="font-mono-code text-[10px] text-rose-200">{snap.boss.hp}/{snap.boss.maxHp}</span>
              </div>
              <div className="relative h-2.5 rounded-full bg-black/75 overflow-hidden border border-rose-400/35">
                <div
                  className="absolute inset-y-0 left-0 bg-amber-100/80 lex-ghost-bar"
                  style={{
                    width: `${ghostBossHpPct}%`,
                    transition: snapBossGhost ? 'none' : undefined,
                  }}
                />
                <div
                  className="relative h-full transition-all duration-150 lex-bar-sheen"
                  style={{
                    width: `${bossHpPct}%`,
                    background: 'linear-gradient(90deg, #991b1b, #ef4444, #f59e0b)',
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* TOP-RIGHT: Compact Score Strip + Style Rank Pill + Icon Bar + 1-Line Quest Pill */}
        <div className="flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1.5">
            {snap.styleRank && styleRankMeta && (
              <span
                className={`px-2 py-0.5 rounded-full border text-[10px] font-display tracking-wider leading-tight backdrop-blur-sm ${styleRankMeta.className}`}
                style={styleRankMeta.style}
                title={snap.styleTitle || `Style Rank: ${snap.styleRank}`}
              >
                {snap.styleRank}
              </span>
            )}
            <div className="lex-panel rounded-full px-3.5 py-1 flex items-center gap-3 text-[10px] font-mono-code">
              <span className="text-amber-300 font-bold">
                {snap.mode === 'dojo' ? 'DOJO' : `W${snap.wave}${snap.totalWaves ? `/${snap.totalWaves}` : ''}`}
              </span>
              <span ref={scoreRef} className="inline-block text-amber-100 font-bold">
                {snap.score.toLocaleString()}
              </span>
              <span className="text-sky-300 font-bold">×{snap.flow}</span>
              <span className="text-emerald-300 font-bold">{snap.lastWpm || '—'}w</span>
            </div>
          </div>

          <div className="pointer-events-auto flex items-center gap-1">
            <button onClick={onOpenWorldMap} className="lex-panel rounded-lg p-1.5 text-emerald-300 hover:border-emerald-300/70 cursor-pointer" title="World Map (map)">
              <MapIcon className="w-3.5 h-3.5" />
            </button>
            <button onClick={onOpenJournal} className="lex-panel rounded-lg p-1.5 text-amber-300 hover:border-amber-300/70 cursor-pointer" title="Quest Journal (quests)">
              <ScrollText className="w-3.5 h-3.5" />
            </button>
            <button onClick={onOpenCodex} className="lex-panel rounded-lg p-1.5 text-amber-100 hover:border-amber-300/70 cursor-pointer" title="Grimoire (codex)">
              <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button onClick={onOpenSettings} className="lex-panel rounded-lg p-1.5 text-amber-100/80 hover:border-amber-300/70 cursor-pointer" title="Settings">
              <Settings className="w-3.5 h-3.5" />
            </button>
            <button onClick={onPause} className="lex-panel rounded-lg p-1.5 text-amber-100/80 hover:border-amber-300/70 cursor-pointer" title="Pause (Esc)">
              <Pause className="w-3.5 h-3.5" />
            </button>
          </div>

          {snap.questState && (
            <QuestTracker questState={snap.questState} onOpenJournal={onOpenJournal} />
          )}
        </div>
      </div>

      {/* Center Dramatic Combo / Wave Banner */}
      {snap.banner && (
        <div className="fixed left-1/2 top-[30%] sm:top-[28%] -translate-x-1/2 w-[92vw] max-w-3xl px-2 text-center z-30 pointer-events-none">
          <div ref={bannerRef} key={snap.banner.id}>
            <div className="font-display font-black text-2xl sm:text-4xl md:text-5xl uppercase leading-tight break-words" style={{ color: snap.banner.color, textShadow: `0 0 24px ${snap.banner.color}66, 0 4px 18px rgba(0,0,0,0.95)` }}>
              {snap.banner.title}
            </div>
            {snap.banner.subtitle && (
              <div className="text-[10px] sm:text-xs tracking-[0.14em] sm:tracking-[0.26em] uppercase text-amber-50/90 mt-1 leading-snug break-words drop-shadow">
                {snap.banner.subtitle}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ==================== BOTTOM: STREAMLINED TYPING BAR ==================== */}
      <div className="fixed bottom-[max(0.625rem,env(safe-area-inset-bottom))] sm:bottom-3 left-1/2 -translate-x-1/2 w-[min(640px,95vw)] flex flex-col items-center gap-1.5 z-20">
        {/* Nearby NPC & Ready-Battle pills */}
        {(snap.nearbyNpc || (snap.enemiesRemaining > 0 && snap.worldHeroZ !== undefined && snap.worldHeroZ > 24)) && (
          <div className="pointer-events-auto flex items-center gap-2">
            {snap.nearbyNpc && (
              <button
                type="button"
                onClick={onTalkNpc}
                className="lex-panel rounded-full px-3.5 py-1 text-[11px] flex items-center gap-1.5 text-amber-100 hover:border-amber-300 cursor-pointer"
              >
                <span className="font-mono-code font-bold text-amber-300">talk</span>
                <span>{snap.nearbyNpc.name}</span>
              </button>
            )}
            {snap.nearbyNpc?.hasShop && (
              <button
                type="button"
                onClick={onOpenShop}
                className="lex-panel rounded-full px-3 py-1 text-[11px] flex items-center gap-1.5 text-emerald-200 hover:border-emerald-300 cursor-pointer"
              >
                <span className="font-mono-code font-bold text-emerald-300">buy</span>
                <span>Shop</span>
              </button>
            )}
            {snap.enemiesRemaining > 0 && snap.worldHeroZ !== undefined && snap.worldHeroZ > 24 && onEnterBattle && (
              <button
                type="button"
                onClick={onEnterBattle}
                className="lex-panel rounded-full px-3.5 py-1 text-[11px] flex items-center gap-1.5 text-rose-100 border-rose-400/60 hover:border-rose-300 cursor-pointer animate-pulse"
              >
                <span className="font-mono-code font-bold text-rose-300">fight</span>
                <span>Enter Battle</span>
              </button>
            )}
          </div>
        )}

        {/* Glowing ACTIVE feedback pill */}
        {snap.activeAction && (
          <div
            ref={activePillRef}
            key={snap.activeAction.id}
            className="px-3.5 py-0.5 rounded-full border backdrop-blur-sm flex items-center gap-2"
            style={{
              background: 'rgba(10,12,20,0.9)',
              borderColor: snap.activeAction.color,
            }}
          >
            <span className="font-display font-bold text-xs tracking-widest" style={{ color: snap.activeAction.color }}>
              {snap.activeAction.word}
            </span>
            <span className="text-[11px] text-amber-50/80">{snap.activeAction.label}</span>
          </div>
        )}

        {/* Live Prefix Matches (Write'n'Slash mode) OR Reactive Hint Chips */}
        {inputValue.trim().length > 0 ? (
          <div className="pointer-events-auto flex flex-wrap justify-center gap-1.5">
            {prefixMatches.length > 0 ? (
              prefixMatches.map((m) => {
                const dm = DISCIPLINE_META[m.command.discipline];
                return (
                  <button
                    key={m.command.id}
                    type="button"
                    onClick={() => onQuickChip(m.command.primary)}
                    className="px-2.5 py-0.5 rounded-md text-[11px] font-mono-code border cursor-pointer transition hover:scale-105 flex items-center gap-1"
                    style={{
                      background: 'rgba(8, 12, 22, 0.9)',
                      borderColor: dm.border,
                    }}
                  >
                    <LiveWord word={m.matchedTerm} typed={inputValue} accentColor={dm.color} />
                    {m.isInstantReady && inputMode === 'instant' && (
                      <span className="text-[9px] opacity-70" style={{ color: dm.color }} title="Auto-casts on last letter">
                        ⚡
                      </span>
                    )}
                  </button>
                );
              })
            ) : (
              <span className="px-2.5 py-0.5 rounded-md text-[10px] font-mono-code bg-rose-950/90 border border-rose-400/70 text-rose-200 anim-shake-x">
                No match — Backspace to fix
              </span>
            )}
          </div>
        ) : (
          snap.hints.length > 0 && (
            <div className="pointer-events-auto flex flex-wrap justify-center gap-1">
              {snap.hints.slice(0, 4).map((h) => {
                const dm = DISCIPLINE_META[h.discipline];
                return (
                  <button
                    key={h.command}
                    type="button"
                    onClick={() => onQuickChip(h.command)}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-mono-code border cursor-pointer transition hover:scale-105 ${h.urgent ? 'animate-pulse' : ''}`}
                    style={{
                      background: h.urgent ? 'rgba(180,30,45,0.5)' : 'rgba(10,12,20,0.68)',
                      borderColor: h.urgent ? '#f87171' : dm.border,
                      color: dm.color,
                    }}
                  >
                    {h.command}
                  </button>
                );
              })}
            </div>
          )
        )}

        {/* Collapsible Command Dock (defaults to closed pill!) */}
        <ActionDock snap={snap} onCast={onQuickChip} onToggleDock={onToggleDock} />

        {/* Sleek Lexicon Input Bar (NEVER put changing key={} around a live <input>!) */}
        <div
          className={`pointer-events-auto relative w-full lex-panel rounded-2xl px-3 sm:px-4 py-2 sm:py-2.5 flex items-center gap-2 sm:gap-3 transition-all ${
            preview && !isInvalidTyping ? 'lex-panel-glow' : ''
          } ${shakeActive ? 'anim-shake-x' : ''} ${successPulse ? 'lex-pulse-success' : ''}`}
          style={
            isInvalidTyping
              ? { borderColor: '#f43f5e', boxShadow: '0 0 18px rgba(244, 63, 94, 0.35)' }
              : activeDiscMeta
                ? { borderColor: activeDiscMeta.border }
                : undefined
          }
          onClick={() => inputRef.current?.focus()}
        >
          <Zap
            className="w-4 h-4 shrink-0"
            style={{
              color: isInvalidTyping
                ? '#f43f5e'
                : activeDiscMeta
                  ? activeDiscMeta.color
                  : inputMode === 'instant'
                    ? '#4ade80'
                    : '#f5c76b',
            }}
          />
          <div className="relative flex-1 flex items-center font-mono-code text-base md:text-lg tracking-wide">
            <div className="pointer-events-none absolute inset-0 flex items-center whitespace-pre overflow-hidden">
              <span className="text-transparent">{inputValue}</span>
              <span className="text-amber-200/35">{ghostSuffix}</span>
            </div>
            <input
              ref={inputRef}
              type="text"
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={onKeyDown}
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              placeholder={
                inputMode === 'instant'
                  ? 'Type word... (slash, kick, run)'
                  : 'Type command + Enter...'
              }
              className={`relative z-10 w-full bg-transparent outline-none placeholder:text-amber-100/30 placeholder:text-xs ${
                isInvalidTyping ? 'text-rose-300' : 'text-amber-50'
              }`}
            />
          </div>
          {inputValue.length > 0 && onClearInput && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClearInput();
              }}
              className="shrink-0 p-0.5 rounded-full text-amber-100/55 hover:text-amber-50 hover:bg-white/10 transition cursor-pointer"
              title="Clear input (Esc)"
              aria-label="Clear input"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          {wpmTierFlash && WPM_TIER_BADGE[wpmTierFlash] && (
            <span
              className={`shrink-0 px-1.5 py-0.5 rounded text-[9px] font-mono-code font-bold tracking-wider uppercase border ${WPM_TIER_BADGE[wpmTierFlash]!.className}`}
              style={WPM_TIER_BADGE[wpmTierFlash]!.style}
            >
              {WPM_TIER_BADGE[wpmTierFlash]!.label}
            </span>
          )}
          {isInvalidTyping ? (
            <span className="shrink-0 px-2 py-0.5 rounded text-[9px] font-bold tracking-widest uppercase border border-rose-400/60 bg-rose-500/20 text-rose-200">
              MISS
            </span>
          ) : activeDiscMeta ? (
            <span
              className="shrink-0 px-2 py-0.5 rounded text-[9px] font-bold tracking-widest uppercase border"
              style={{ color: activeDiscMeta.color, background: activeDiscMeta.bg, borderColor: activeDiscMeta.border }}
            >
              {activeDiscMeta.label}
            </span>
          ) : (
            <span className="shrink-0 text-[9px] font-mono-code text-emerald-300/75 hidden sm:inline">
              {inputMode === 'instant' ? '⚡ AUTO-CAST' : 'TAB · ENTER'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};
