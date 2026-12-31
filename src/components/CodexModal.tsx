import React, { useMemo, useState } from 'react';
import { BookOpen, Flame, Search, X } from 'lucide-react';
import { COMBO_RECIPES, COMMANDS, DISCIPLINE_META } from '../game/commands';
import { Discipline } from '../game/types';

interface Props {
  discoveredCombos: string[];
  onClose: () => void;
}

export const CodexModal: React.FC<Props> = ({ discoveredCombos, onClose }) => {
  const [filter, setFilter] = useState<Discipline | 'all' | 'combos'>('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMANDS.filter((c) => {
      if (filter !== 'all' && filter !== 'combos' && c.discipline !== filter) return false;
      if (!q) return true;
      return (
        c.primary.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.synonyms.some((s) => s.toLowerCase().includes(q))
      );
    });
  }, [filter, query]);

  const tabs: { id: Discipline | 'all' | 'combos'; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'combos', label: 'Combos' },
    { id: 'move', label: 'Motion' },
    { id: 'sword', label: 'Sword' },
    { id: 'martial', label: 'Martial' },
    { id: 'magic', label: 'Magic' },
    { id: 'gun', label: 'Guns' },
    { id: 'utility', label: 'Grimoire' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-2.5 sm:p-4 lex-backdrop-enter">
      <div className="lex-panel lex-modal-enter rounded-2xl sm:rounded-3xl w-[min(920px,96vw)] max-h-[90dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 sm:px-6 sm:py-4 border-b border-amber-300/20">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-amber-300" />
            <div>
              <h2 className="font-display font-bold text-xl tracking-wider text-amber-100">
                COMMAND GRIMOIRE
              </h2>
              <p className="text-xs text-amber-100/60">
                {COMMANDS.length} spells, strikes, gun arts &amp; natural synonyms
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 hover:bg-white/10 text-amber-100 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Controls */}
        <div className="px-4 py-2.5 sm:px-6 sm:py-3 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-2 border-b border-white/10">
          <div className="flex flex-nowrap sm:flex-wrap items-center gap-1.5 overflow-x-auto lex-scroll-x pb-0.5 sm:pb-0">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setFilter(t.id)}
                className={`shrink-0 whitespace-nowrap px-2.5 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold uppercase tracking-wider transition cursor-pointer ${
                  filter === t.id
                    ? 'bg-amber-400 text-[#18120a]'
                    : 'bg-white/5 text-amber-100/75 hover:bg-white/10'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          {filter !== 'combos' && (
            <div className="sm:ml-auto relative flex items-center w-full sm:w-auto">
              <Search className="w-3.5 h-3.5 text-amber-200/50 absolute left-3" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search command..."
                className="w-full sm:w-44 bg-black/40 border border-white/15 rounded-lg pl-8 pr-3 py-1.5 text-xs text-amber-50 outline-none focus:border-amber-300/60"
              />
            </div>
          )}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto lex-scroll flex-1">
          {filter === 'combos' ? (
            <div key={filter} className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {COMBO_RECIPES.map((r, idx) => {
                const found = discoveredCombos.includes(r.id);
                return (
                  <div
                    key={r.id}
                    className="lex-stagger-item rounded-2xl p-4 border bg-white/5"
                    style={{
                      borderColor: found ? r.color : 'rgba(255,255,255,0.12)',
                      animationDelay: `${Math.min(idx, 7) * 45}ms`,
                    }}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-display font-bold text-base flex items-center gap-2" style={{ color: r.color }}>
                        <Flame className="w-4 h-4" />
                        {r.name}
                      </span>
                      {found && (
                        <span className="text-[9px] uppercase tracking-widest px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                          Discovered
                        </span>
                      )}
                    </div>
                    <div className="font-mono-code text-xs text-amber-200 mb-1.5">{r.steps}</div>
                    <div className="text-xs text-amber-50/70">{r.effect}</div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div key={filter} className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {filtered.map((c, idx) => {
                const dm = DISCIPLINE_META[c.discipline];
                return (
                  <div
                    key={c.id}
                    className="lex-stagger-item rounded-xl p-3.5 bg-white/[0.04] border border-white/10 hover:border-amber-300/35 transition"
                    style={{ animationDelay: `${Math.min(idx, 7) * 45}ms` }}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono-code font-bold text-sm" style={{ color: dm.color }}>
                        {c.primary}
                      </span>
                      <div className="flex items-center gap-1.5 text-[10px]">
                        {c.manaCost && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-200">
                            {c.manaCost} MP
                          </span>
                        )}
                        {c.ammoCost && (
                          <span className="px-1.5 py-0.5 rounded bg-teal-500/20 text-teal-200">
                            {c.ammoCost} AMMO
                          </span>
                        )}
                        <span
                          className="px-1.5 py-0.5 rounded text-[9px] font-bold tracking-wider uppercase"
                          style={{ background: dm.bg, color: dm.color }}
                        >
                          {dm.label}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-amber-50/75 leading-snug mb-1.5">{c.description}</p>
                    {c.synonyms.length > 0 && (
                      <div className="text-[10px] text-amber-200/50 font-mono-code">
                        Also accepts: {c.synonyms.slice(0, 5).join(', ')}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
