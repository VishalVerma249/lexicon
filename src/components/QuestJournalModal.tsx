import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Coins,
  Compass,
  Flame,
  Heart,
  MapPin,
  ScrollText,
  Shield,
  Sparkles,
  User,
  X,
} from 'lucide-react';

export interface QuestEntry {
  id: string;
  title: string;
  kind: 'main' | 'side';
  zoneName: string;
  giver: string;
  summary: string;
  objectiveText: string;
  progress: number;
  goal: number;
  rewardText: string;
  status: 'available' | 'active' | 'completed';
}

export interface LoreEntry {
  title: string;
  region: string;
  text: string;
}

export interface QuestJournalModalProps {
  quests: QuestEntry[];
  gold: number;
  virtues: Record<string, number>;
  loreEntries: LoreEntry[];
  onClose: () => void;
}

type TabId = 'main' | 'side' | 'lore';

const STATUS_ORDER: Record<QuestEntry['status'], number> = {
  active: 0,
  available: 1,
  completed: 2,
};

const VIRTUE_ORDER = ['COURAGE', 'WISDOM', 'MERCY', 'DEFIANCE'];

const getVirtueMeta = (key: string) => {
  const upper = key.trim().toUpperCase();
  if (upper === 'COURAGE') {
    return {
      label: 'Courage',
      color: '#fcd34d',
      bg: 'rgba(245, 158, 11, 0.12)',
      border: 'rgba(252, 211, 77, 0.36)',
      Icon: Flame,
    };
  }
  if (upper === 'WISDOM') {
    return {
      label: 'Wisdom',
      color: '#5ce1e6',
      bg: 'rgba(56, 189, 248, 0.12)',
      border: 'rgba(92, 225, 230, 0.36)',
      Icon: Sparkles,
    };
  }
  if (upper === 'MERCY') {
    return {
      label: 'Mercy',
      color: '#4ade80',
      bg: 'rgba(74, 222, 128, 0.12)',
      border: 'rgba(74, 222, 128, 0.36)',
      Icon: Heart,
    };
  }
  if (upper === 'DEFIANCE') {
    return {
      label: 'Defiance',
      color: '#fb7185',
      bg: 'rgba(244, 63, 94, 0.12)',
      border: 'rgba(251, 113, 133, 0.36)',
      Icon: Shield,
    };
  }
  const formatted = key.length > 0 ? key[0].toUpperCase() + key.slice(1).toLowerCase() : key;
  return {
    label: formatted,
    color: '#f0c975',
    bg: 'rgba(240, 201, 117, 0.11)',
    border: 'rgba(240, 201, 117, 0.34)',
    Icon: Award,
  };
};

const OrnateCorner: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 28 28"
    className={`w-6 h-6 pointer-events-none absolute ${className}`}
    fill="none"
    aria-hidden="true"
  >
    <path d="M2 24V7a5 5 0 0 1 5-5h17" stroke="#f0c975" strokeWidth="1.4" strokeOpacity="0.7" strokeLinecap="round" />
    <path d="M6 19V10a4 4 0 0 1 4-4h9" stroke="#ffe8ad" strokeWidth="0.9" strokeOpacity="0.45" strokeLinecap="round" />
    <path d="M2.5 2.5L7 7" stroke="#f0c975" strokeWidth="1" strokeOpacity="0.65" strokeLinecap="round" />
    <circle cx="7.5" cy="7.5" r="1.4" fill="#f0c975" fillOpacity="0.85" />
  </svg>
);

const EmeraldSeal: React.FC = () => (
  <div
    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full shrink-0 border"
    style={{
      background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.22) 0%, rgba(5, 150, 105, 0.14) 100%)',
      borderColor: 'rgba(74, 222, 128, 0.5)',
      boxShadow: '0 0 14px rgba(52, 211, 153, 0.2), inset 0 1px 0 rgba(209, 250, 229, 0.25)',
    }}
  >
    <svg viewBox="0 0 20 20" className="w-3.5 h-3.5 shrink-0" fill="none" aria-hidden="true">
      <path
        d="M10 1.8l2.1 1.6 2.6-.3 1 2.4 2.4 1-.3 2.6L19.4 11l-1.6 2.1.3 2.6-2.4 1-1 2.4-2.6-.3L10 20.4l-2.1-1.6-2.6.3-1-2.4-2.4-1 .3-2.6L.6 11l1.6-2.1-.3-2.6 2.4-1 1-2.4 2.6.3L10 1.8z"
        transform="scale(0.86) translate(1.6 0.4)"
        fill="rgba(74, 222, 128, 0.28)"
        stroke="#4ade80"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M6.8 10.2l2.1 2.1 4.4-4.5"
        stroke="#bbf7d0"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
    <span className="text-[10px] font-display font-bold tracking-[0.18em] uppercase text-emerald-300">
      Sealed
    </span>
  </div>
);

const QuestCard: React.FC<{ quest: QuestEntry; index: number }> = ({ quest, index }) => {
  const safeGoal = Math.max(1, quest.goal);
  const clampedProgress = Math.max(0, Math.min(safeGoal, quest.progress));
  const pct = quest.status === 'completed' ? 100 : Math.round((clampedProgress / safeGoal) * 100);

  const isCompleted = quest.status === 'completed';
  const isActive = quest.status === 'active';

  const cardBorder = isCompleted
    ? 'rgba(74, 222, 128, 0.32)'
    : isActive
      ? 'rgba(240, 201, 117, 0.42)'
      : 'rgba(255, 255, 255, 0.12)';

  const cardBg = isCompleted
    ? 'linear-gradient(180deg, rgba(12, 26, 20, 0.62) 0%, rgba(10, 16, 15, 0.72) 100%)'
    : isActive
      ? 'linear-gradient(180deg, rgba(28, 22, 16, 0.74) 0%, rgba(15, 13, 16, 0.84) 100%)'
      : 'linear-gradient(180deg, rgba(20, 18, 22, 0.60) 0%, rgba(12, 11, 16, 0.72) 100%)';

  return (
    <article
      className="relative lex-stagger-item rounded-xl border p-4 md:p-5 flex flex-col gap-3 transition-colors duration-200 overflow-hidden"
      style={{
        borderColor: cardBorder,
        background: cardBg,
        animationDelay: `${Math.min(index, 7) * 45}ms`,
        boxShadow: isActive
          ? '0 8px 24px rgba(0,0,0,0.38), inset 0 1px 0 rgba(255,232,173,0.12)'
          : '0 6px 18px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.05)',
      }}
    >
      {/* Subtle left status bar accent */}
      <div
        className="pointer-events-none absolute left-0 top-3 bottom-3 w-[3px] rounded-r-full"
        style={{
          background: isCompleted
            ? 'linear-gradient(180deg, #4ade80, #059669)'
            : isActive
              ? 'linear-gradient(180deg, #ffe8ad, #d97706)'
              : 'rgba(148, 163, 184, 0.35)',
        }}
      />

      {/* Top Row: Title + Metadata | Status Badge */}
      <div className="flex items-start justify-between gap-3 pl-2">
        <div className="flex flex-col gap-1 min-w-0">
          <h3
            className={`font-display font-bold text-base md:text-[17px] tracking-[0.06em] leading-snug ${
              isCompleted ? 'text-emerald-100' : isActive ? 'text-amber-100' : 'text-amber-50/85'
            }`}
          >
            {quest.title}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-amber-100/55">
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 text-amber-300/70" />
              {quest.zoneName}
            </span>
            <span className="text-amber-100/25">·</span>
            <span className="inline-flex items-center gap-1">
              <User className="w-3 h-3 text-amber-300/70" />
              {quest.giver}
            </span>
          </div>
        </div>

        {isCompleted ? (
          <EmeraldSeal />
        ) : isActive ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-amber-300/40 bg-amber-400/10 text-[10px] font-display font-bold tracking-[0.18em] uppercase text-amber-200 shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-300 anim-pulse-slow" />
            Active
          </span>
        ) : (
          <span className="inline-flex items-center px-2.5 py-1 rounded-full border border-white/15 bg-white/[0.04] text-[10px] font-display font-semibold tracking-[0.16em] uppercase text-amber-100/55 shrink-0">
            Available
          </span>
        )}
      </div>

      {/* Summary */}
      <p className="pl-2 text-[13px] leading-relaxed text-amber-50/75">{quest.summary}</p>

      {/* Objective + Progress Bar */}
      <div className="pl-2 flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className={isCompleted ? 'text-emerald-200/85' : 'text-amber-100/90'}>
            {quest.objectiveText}
          </span>
          <span
            className={`font-mono-code font-semibold shrink-0 ${
              isCompleted ? 'text-emerald-300' : isActive ? 'text-amber-300' : 'text-amber-100/55'
            }`}
          >
            {isCompleted ? `${safeGoal} / ${safeGoal}` : `${clampedProgress} / ${safeGoal}`}
          </span>
        </div>
        <div className="lex-track h-2 rounded-full overflow-hidden">
          <div
            className="lex-bar-sheen h-full rounded-full transition-all duration-500 ease-out"
            style={{
              width: `${pct}%`,
              background: isCompleted
                ? 'linear-gradient(90deg, #10b981 0%, #4ade80 100%)'
                : isActive
                  ? 'linear-gradient(90deg, #d97706 0%, #f5c76b 65%, #ffe8ad 100%)'
                  : 'linear-gradient(90deg, #64748b 0%, #94a3b8 100%)',
            }}
          />
        </div>
      </div>

      {/* Reward Footer */}
      <div className="pl-2 pt-1.5 flex items-center justify-between gap-2 border-t border-white/[0.06]">
        <span className="text-[10px] uppercase tracking-[0.2em] text-amber-100/40">Reward</span>
        <span
          className={`text-[11px] font-medium tracking-wide ${
            isCompleted ? 'text-emerald-300/85' : 'text-amber-300/95'
          }`}
        >
          {quest.rewardText}
        </span>
      </div>
    </article>
  );
};

export const QuestJournalModal: React.FC<QuestJournalModalProps> = ({
  quests,
  gold,
  virtues,
  loreEntries,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('main');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const { mainQuests, sideQuests, completedTotal } = useMemo(() => {
    const main = quests
      .filter((q) => q.kind === 'main')
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
    const side = quests
      .filter((q) => q.kind === 'side')
      .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
    const completed = quests.filter((q) => q.status === 'completed').length;
    return { mainQuests: main, sideQuests: side, completedTotal: completed };
  }, [quests]);

  const sortedVirtues = useMemo(() => {
    const entries = Object.entries(virtues);
    return entries.sort(([a], [b]) => {
      const ia = VIRTUE_ORDER.indexOf(a.trim().toUpperCase());
      const ib = VIRTUE_ORDER.indexOf(b.trim().toUpperCase());
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });
  }, [virtues]);

  const tabs: { id: TabId; label: string; count: number; activeCount?: number; Icon: React.FC<{ className?: string }> }[] = [
    {
      id: 'main',
      label: 'Main Quests',
      count: mainQuests.length,
      activeCount: mainQuests.filter((q) => q.status === 'active').length,
      Icon: ScrollText,
    },
    {
      id: 'side',
      label: 'Side Quests',
      count: sideQuests.length,
      activeCount: sideQuests.filter((q) => q.status === 'active').length,
      Icon: Compass,
    },
    {
      id: 'lore',
      label: 'Realm Lore',
      count: loreEntries.length,
      Icon: BookOpen,
    },
  ];

  const displayedQuests = activeTab === 'main' ? mainQuests : sideQuests;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-6 select-none lex-backdrop-enter"
      style={{
        background: 'radial-gradient(ellipse at center, rgba(10, 9, 14, 0.72) 0%, rgba(4, 4, 8, 0.88) 100%)',
        backdropFilter: 'blur(8px)',
        WebkitBackdropFilter: 'blur(8px)',
      }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quest Journal"
    >
      <div
        className="relative lex-panel lex-panel-ornate lex-modal-enter rounded-2xl w-[min(900px,96vw)] max-h-[85vh] flex flex-col overflow-hidden"
        style={{
          borderColor: 'rgba(240, 201, 117, 0.42)',
          boxShadow: '0 24px 64px rgba(0, 0, 0, 0.78), 0 0 42px rgba(240, 201, 117, 0.10), inset 0 1px 0 rgba(255, 240, 198, 0.18)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top gilded glow hairline + center jewel */}
        <div
          className="pointer-events-none absolute top-0 inset-x-12 h-[2px]"
          style={{
            background: 'linear-gradient(90deg, transparent 0%, #f0c975 50%, transparent 100%)',
            boxShadow: '0 0 12px rgba(240, 201, 117, 0.55)',
          }}
        />
        <div
          className="pointer-events-none absolute -top-[4px] left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 border border-amber-100 bg-amber-300"
          style={{ boxShadow: '0 0 10px rgba(245, 199, 107, 0.8)' }}
        />

        <OrnateCorner className="top-1.5 left-1.5" />
        <OrnateCorner className="top-1.5 right-1.5 scale-x-[-1]" />
        <OrnateCorner className="bottom-1.5 left-1.5 scale-y-[-1]" />
        <OrnateCorner className="bottom-1.5 right-1.5 scale-[-1]" />

        {/* Header */}
        <header className="relative z-10 px-6 pt-6 pb-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className="w-11 h-11 rounded-full flex items-center justify-center border border-amber-300/55 shrink-0"
              style={{
                background: 'radial-gradient(circle at 35% 30%, rgba(240, 201, 117, 0.24) 0%, rgba(15, 13, 18, 0.96) 72%)',
                boxShadow: '0 0 18px rgba(240, 201, 117, 0.22), inset 0 0 10px rgba(240, 201, 117, 0.14)',
              }}
            >
              <BookOpen className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-[0.3em] text-amber-300/75 font-medium">
                Chronicle of Valdoria
              </div>
              <h2 className="font-display font-black text-xl md:text-2xl tracking-[0.12em] text-amber-100 leading-tight">
                Quest Journal
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Gold Purse Readout */}
            <div
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-amber-300/40"
              style={{
                background: 'linear-gradient(180deg, rgba(45, 34, 16, 0.72) 0%, rgba(24, 18, 10, 0.85) 100%)',
                boxShadow: 'inset 0 1px 0 rgba(255, 232, 173, 0.18), 0 0 14px rgba(245, 199, 107, 0.12)',
              }}
              title="Gold Purse"
            >
              <Coins className="w-4 h-4 text-amber-300" />
              <span className="font-mono-code font-bold text-sm text-amber-200 tracking-wide">
                {gold.toLocaleString()}
              </span>
              <span className="text-[10px] uppercase tracking-[0.16em] text-amber-200/60">g</span>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-full border border-amber-200/20 bg-white/[0.05] text-amber-100/75 hover:text-amber-50 hover:border-amber-300/50 hover:bg-white/[0.1] transition flex items-center justify-center cursor-pointer"
              aria-label="Close journal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Virtue Affinity Strip */}
        {sortedVirtues.length > 0 && (
          <div className="relative z-10 px-6 pb-3.5 flex flex-wrap items-center gap-2">
            <span className="text-[10px] uppercase tracking-[0.22em] text-amber-100/45 mr-1">
              Virtues
            </span>
            {sortedVirtues.map(([key, value]) => {
              const meta = getVirtueMeta(key);
              const VirtueIcon = meta.Icon;
              return (
                <span
                  key={key}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10px] tracking-[0.16em] uppercase"
                  style={{
                    color: meta.color,
                    background: meta.bg,
                    borderColor: meta.border,
                  }}
                >
                  <VirtueIcon className="w-3 h-3 opacity-90" />
                  <span className="font-semibold">{meta.label}</span>
                  <span className="font-mono-code font-bold text-amber-50/90 ml-0.5">{value}</span>
                </span>
              );
            })}
          </div>
        )}

        <div className="lex-divider mx-6" />

        {/* Tab Bar */}
        <nav className="relative z-10 px-6 pt-3 flex items-center gap-2 border-b border-white/[0.08]" role="tablist">
          {tabs.map((tab) => {
            const isSelected = activeTab === tab.id;
            const TabIcon = tab.Icon;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`relative px-4 py-2.5 text-xs md:text-[13px] font-display font-bold tracking-[0.1em] uppercase flex items-center gap-2 transition cursor-pointer rounded-t-lg ${
                  isSelected
                    ? 'text-amber-200 bg-amber-300/[0.07]'
                    : 'text-amber-100/55 hover:text-amber-100/85 hover:bg-white/[0.03]'
                }`}
              >
                <TabIcon className={`w-3.5 h-3.5 ${isSelected ? 'text-amber-300' : 'text-amber-100/45'}`} />
                <span>{tab.label}</span>
                <span
                  className={`font-mono-code text-[10px] px-1.5 py-0.5 rounded-full border ${
                    isSelected
                      ? 'border-amber-300/40 bg-amber-300/15 text-amber-200'
                      : 'border-white/10 bg-white/[0.04] text-amber-100/50'
                  }`}
                >
                  {tab.count}
                </span>
                {(tab.activeCount ?? 0) > 0 && !isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-300" aria-hidden="true" />
                )}
                {isSelected && (
                  <span
                    className="absolute inset-x-2 -bottom-[1px] h-[2px] rounded-full"
                    style={{
                      background: 'linear-gradient(90deg, transparent, #fcd34d, transparent)',
                      boxShadow: '0 0 10px rgba(252, 211, 77, 0.75)',
                    }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Scrollable Content */}
        <div className="relative z-10 flex-1 overflow-y-auto lex-scroll px-6 py-5">
          <div key={activeTab} className="flex flex-col gap-3.5">
            {activeTab === 'lore' ? (
              loreEntries.length === 0 ? (
                <div className="py-12 text-center flex flex-col items-center gap-2 text-amber-100/50 lex-stagger-item">
                  <BookOpen className="w-8 h-8 text-amber-300/35" />
                  <p className="font-display text-sm tracking-[0.14em] uppercase">No Lore Recorded</p>
                  <p className="text-xs text-amber-100/40 max-w-sm">
                    Speak with wanderers and explore Valdoria to ink fragments of the realm&apos;s history.
                  </p>
                </div>
              ) : (
                loreEntries.map((entry, idx) => (
                  <article
                    key={`${entry.title}-${idx}`}
                    className="lex-stagger-item rounded-xl border border-amber-200/18 p-5 flex flex-col gap-2.5"
                    style={{
                      background: 'linear-gradient(180deg, rgba(24, 20, 18, 0.68) 0%, rgba(13, 11, 16, 0.80) 100%)',
                      boxShadow: '0 6px 20px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255, 232, 173, 0.08)',
                      animationDelay: `${Math.min(idx, 7) * 45}ms`,
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-base md:text-[17px] tracking-[0.07em] text-amber-200">
                        {entry.title}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border border-amber-300/25 bg-amber-300/[0.08] text-[10px] uppercase tracking-[0.18em] text-amber-200/80">
                        <MapPin className="w-2.5 h-2.5" />
                        {entry.region}
                      </span>
                    </div>
                    <div className="lex-divider opacity-60" />
                    <p className="text-[13.5px] leading-[1.7] text-amber-50/82">{entry.text}</p>
                  </article>
                ))
              )
            ) : displayedQuests.length === 0 ? (
              <div className="py-12 text-center flex flex-col items-center gap-2 text-amber-100/50 lex-stagger-item">
                {activeTab === 'main' ? (
                  <ScrollText className="w-8 h-8 text-amber-300/35" />
                ) : (
                  <Compass className="w-8 h-8 text-amber-300/35" />
                )}
                <p className="font-display text-sm tracking-[0.14em] uppercase">
                  No {activeTab === 'main' ? 'Main' : 'Side'} Quests
                </p>
                <p className="text-xs text-amber-100/40 max-w-sm">
                  Journey onward across the realm and listen for oaths waiting to be sworn.
                </p>
              </div>
            ) : (
              displayedQuests.map((quest, idx) => <QuestCard key={quest.id} quest={quest} index={idx} />)
            )}
          </div>
        </div>

        {/* Footer */}
        <footer className="relative z-10 px-6 py-3 border-t border-white/[0.08] flex items-center justify-between gap-3 text-[11px] text-amber-100/50">
          <div className="flex items-center gap-3">
            <span>
              <span className="font-mono-code font-semibold text-emerald-300">{completedTotal}</span>
              <span className="text-amber-100/35"> / </span>
              <span className="font-mono-code text-amber-100/75">{quests.length}</span>
              {' '}Quests Sealed
            </span>
            <span className="text-amber-100/20">·</span>
            <span>
              <span className="font-mono-code font-semibold text-amber-200">{loreEntries.length}</span>
              {' '}Lore Entries
            </span>
          </div>
          <span className="text-[10px] uppercase tracking-[0.2em] text-amber-100/45 hidden sm:inline">
            Esc or Click Outside to Close
          </span>
        </footer>
      </div>
    </div>
  );
};
