import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Crosshair, Flame, Heart, Move, Sparkles, Sword } from 'lucide-react';
import { COMMANDS, DISCIPLINE_META } from '../game/commands';
import { Discipline, GameSnapshot } from '../game/types';

interface Props {
  snap: GameSnapshot;
  onCast: (cmd: string) => void;
  onToggleDock: () => void;
}

const DOCK_TABS: { id: Discipline; label: string; icon: React.ReactNode; ids: string[] }[] = [
  {
    id: 'move',
    label: 'Move',
    icon: <Move className="w-3 h-3" />,
    ids: ['walk', 'run', 'sprint', 'stop', 'forward', 'backward', 'left', 'right', 'center', 'jump', 'dodge', 'dash', 'backstep', 'circle', 'target'],
  },
  {
    id: 'sword',
    label: 'Sword',
    icon: <Sword className="w-3 h-3" />,
    ids: ['draw', 'slash', 'cleave', 'thrust', 'parry', 'whirlwind', 'tempest', 'execute', 'slam', 'cross'],
  },
  {
    id: 'martial',
    label: 'Martial',
    icon: <Flame className="w-3 h-3" />,
    ids: ['jab', 'kick', 'roundhouse', 'dragon_kick', 'sweep', 'uppercut', 'palm', 'grapple', 'block', 'flurry'],
  },
  {
    id: 'magic',
    label: 'Magic',
    icon: <Sparkles className="w-3 h-3" />,
    ids: ['fireball', 'ignite', 'freeze', 'frost_nova', 'icewall', 'lightning', 'sanctuary', 'heal', 'meteor_rain', 'slow'],
  },
  {
    id: 'gun',
    label: 'Gun',
    icon: <Crosshair className="w-3 h-3" />,
    ids: ['aim', 'shoot', 'burst', 'fan', 'snipe', 'railgun', 'shadow_step', 'reload', 'ricochet', 'cannon'],
  },
  {
    id: 'utility',
    label: 'World',
    icon: <Heart className="w-3 h-3" />,
    ids: ['talk', 'buy', 'quests', 'potion', 'meditate', 'inspect', 'overdrive'],
  },
];

export const ActionDock: React.FC<Props> = ({ snap, onCast, onToggleDock }) => {
  const [tab, setTab] = useState<Discipline>('sword');

  const activeTabDef = DOCK_TABS.find((t) => t.id === tab) ?? DOCK_TABS[1];
  const cmds = activeTabDef.ids
    .map((id) => COMMANDS.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const isCommandActive = (id: string): boolean => {
    if (id === 'run' && snap.stance === 'run') return true;
    if (id === 'walk' && snap.stance === 'walk') return true;
    if (id === 'sprint' && snap.stance === 'sprint') return true;
    if (id === 'stop' && snap.stance === 'idle') return true;
    if (id === 'circle' && snap.stance === 'circle') return true;
    if (id === 'ignite' && snap.isIgnitedBlade) return true;
    if (id === 'shield' && snap.hasShield) return true;
    if (id === 'parry' && snap.isParrying) return true;
    if (id === 'block' && snap.isBlocking) return true;
    if (id === 'aim' && snap.isAimed) return true;
    if (id === 'overdrive' && snap.overdrive >= 100) return true;
    return false;
  };

  if (!snap.showActionDock) {
    return (
      <div className="pointer-events-auto flex justify-center">
        <button
          type="button"
          onClick={onToggleDock}
          className="lex-panel rounded-full px-3.5 py-1 text-[10px] font-display uppercase tracking-[0.22em] text-amber-200/90 hover:text-amber-100 hover:border-amber-300/60 flex items-center gap-1.5 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 motion-reduce:transition-none cursor-pointer"
        >
          <ChevronUp className="w-3 h-3 text-amber-300" />
          Command List
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto lex-panel lex-panel-ornate lex-dock-enter origin-bottom rounded-xl px-2.5 sm:px-3 py-2 w-full flex flex-col gap-2">
      {/* Sleek Discipline Tab Strip with Gilded Underlines */}
      <div className="flex items-center justify-between gap-1.5 border-b border-amber-200/15">
        <div className="flex flex-nowrap sm:flex-wrap items-center gap-0.5 overflow-x-auto lex-scroll-x min-w-0 pb-0.5 sm:pb-0">
          {DOCK_TABS.map((t) => {
            const dm = DISCIPLINE_META[t.id];
            const selected = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className="relative shrink-0 whitespace-nowrap px-2 sm:px-2.5 pb-1.5 pt-0.5 text-[10px] font-display uppercase tracking-[0.12em] sm:tracking-[0.16em] font-bold flex items-center gap-1 sm:gap-1.5 transition-colors duration-200 active:scale-[0.97] motion-reduce:transition-none cursor-pointer hover:text-amber-50"
                style={{
                  color: selected ? dm.color : 'rgba(248, 241, 226, 0.52)',
                }}
              >
                <span
                  className={`transition-all duration-200 motion-reduce:transition-none ${
                    selected ? 'drop-shadow-[0_0_6px_currentColor]' : 'opacity-80'
                  }`}
                >
                  {t.icon}
                </span>
                <span>{t.label}</span>
                {/* Subtle gilded underline indicator with smooth glowing transition */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-1.5 -bottom-px h-[2px] rounded-full origin-center transition-all duration-200 ease-out motion-reduce:transition-none ${
                    selected ? 'opacity-100 scale-x-100' : 'opacity-0 scale-x-50'
                  }`}
                  style={{
                    background: `linear-gradient(90deg, transparent 0%, ${dm.color} 50%, transparent 100%)`,
                    boxShadow: selected ? `0 0 10px ${dm.color}, 0 0 4px ${dm.color}` : 'none',
                  }}
                />
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onToggleDock}
          className="p-1 mb-0.5 rounded hover:bg-amber-200/10 text-amber-200/55 hover:text-amber-100 transition-all duration-150 active:scale-90 motion-reduce:transition-none cursor-pointer"
          title="Collapse Command List (or type dock)"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Compact Command Buttons with Active Glow & Cooldown Tint */}
      <div key={tab} className="flex flex-wrap gap-1 max-h-[116px] sm:max-h-none overflow-y-auto lex-scroll">
        {cmds.map((c, i) => {
          const dm = DISCIPLINE_META[c.discipline];
          const cd = snap.cooldowns[c.id] ?? 0;
          const onCooldown = cd > 0;
          const active = isCommandActive(c.id);
          const lowMana = Boolean(c.manaCost && snap.mana < c.manaCost);
          const lowAmmo = Boolean(c.ammoCost && snap.ammo < c.ammoCost);
          const noOverdrive = c.id === 'overdrive' && snap.overdrive < 100;
          const unavailable = lowMana || lowAmmo || noOverdrive;
          const maxCd = Math.max(c.cooldown || 0, cd, 0.01);
          const cdRatio = onCooldown ? Math.min(1, cd / maxCd) : 0;

          return (
            <button
              key={c.id}
              type="button"
              onClick={() => onCast(c.primary)}
              title={c.description}
              className={`lex-stagger-item relative overflow-hidden px-2 py-1 rounded-md border text-left transition-all duration-150 active:scale-95 motion-reduce:transition-none cursor-pointer flex items-center gap-1.5 ${
                onCooldown || unavailable ? 'opacity-55' : 'hover:scale-[1.03] hover:brightness-110'
              }`}
              style={{
                animationDelay: `${Math.min(i * 18, 140)}ms`,
                background: active
                  ? `linear-gradient(180deg, ${dm.bg} 0%, rgba(12,10,16,0.88) 100%)`
                  : 'rgba(10, 9, 14, 0.72)',
                borderColor: active ? dm.color : 'rgba(235, 194, 108, 0.16)',
                boxShadow: active ? `0 0 12px ${dm.bg}, inset 0 1px 0 rgba(255,255,255,0.18)` : undefined,
              }}
            >
              {/* Smooth Cooldown Tint Overlay */}
              {onCooldown && (
                <span
                  className="pointer-events-none absolute inset-y-0 left-0 transition-all duration-100 motion-reduce:transition-none"
                  style={{
                    width: `${cdRatio * 100}%`,
                    background: 'linear-gradient(90deg, rgba(0,0,0,0.58) 0%, rgba(245,199,107,0.16) 100%)',
                    borderRight: '1px solid rgba(245,199,107,0.45)',
                  }}
                />
              )}

              {/* Active / Cooldown / Low-Mana micro dot indicator */}
              {active ? (
                <span
                  aria-hidden="true"
                  className="relative w-1.5 h-1.5 rounded-full shrink-0"
                  style={{
                    backgroundColor: dm.color,
                    boxShadow: `0 0 6px ${dm.color}`,
                  }}
                />
              ) : onCooldown ? (
                <span
                  aria-hidden="true"
                  className="relative w-1.5 h-1.5 rounded-full shrink-0 bg-amber-300/90"
                  style={{ boxShadow: '0 0 5px rgba(252, 211, 77, 0.7)' }}
                />
              ) : lowMana ? (
                <span
                  aria-hidden="true"
                  className="relative w-1.5 h-1.5 rounded-full shrink-0 bg-sky-400/90"
                  style={{ boxShadow: '0 0 5px rgba(56, 189, 248, 0.7)' }}
                />
              ) : null}

              <span
                className="relative font-mono-code text-[11px] font-bold leading-none"
                style={{ color: dm.color }}
              >
                {c.primary}
              </span>

              <span
                className={`relative text-[9px] leading-none hidden sm:inline ${
                  active
                    ? 'font-bold tracking-wider text-amber-100'
                    : onCooldown
                      ? 'font-mono-code text-amber-200/90'
                      : 'text-amber-50/55'
                }`}
              >
                {onCooldown
                  ? `${cd.toFixed(1)}s`
                  : lowMana
                    ? `${c.manaCost}mp`
                    : lowAmmo
                      ? 'empty'
                      : active
                        ? 'ACTIVE'
                        : c.shortHint}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
