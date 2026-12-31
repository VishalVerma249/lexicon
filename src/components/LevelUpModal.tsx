import React, { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { UpgradeCard } from '../game/types';

interface Props {
  level: number;
  choices: UpgradeCard[];
  onPick: (keywordOrId: string) => void;
}

export const LevelUpModal: React.FC<Props> = ({ level, choices, onPick }) => {
  const [typed, setTyped] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typed.trim()) return;
    onPick(typed.trim());
    setTyped('');
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/68 backdrop-blur-sm p-4 lex-backdrop-enter">
      <div className="lex-panel lex-panel-glow lex-modal-enter rounded-3xl w-[min(820px,95vw)] p-6 md:p-8 flex flex-col items-center">
        <div className="flex items-center gap-2 text-amber-300 text-xs uppercase tracking-[0.35em] mb-1">
          <Sparkles className="w-4 h-4" />
          Level {level} Reached
        </div>
        <h2 className="font-display font-black text-3xl tracking-wider text-amber-100 mb-6">
          Choose Your Boon
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 w-full">
          {choices.map((c, idx) => (
            <button
              key={c.id}
              onClick={() => onPick(c.id)}
              className="group lex-stagger-item text-left rounded-2xl p-5 bg-white/[0.04] border transition transform hover:-translate-y-1 hover:bg-white/[0.09] cursor-pointer flex flex-col justify-between"
              style={{
                borderColor: `${c.color}66`,
                animationDelay: `${Math.min(idx, 5) * 45}ms`,
              }}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="font-mono-code text-[11px] font-bold px-2 py-0.5 rounded uppercase"
                    style={{ background: `${c.color}22`, color: c.color }}
                  >
                    Type: {c.keyword}
                  </span>
                </div>
                <h3 className="font-display font-bold text-lg text-amber-50 mb-1.5">{c.title}</h3>
                <p className="text-xs text-amber-50/70 leading-relaxed mb-4">{c.description}</p>
              </div>
              <div className="text-xs font-bold tracking-wide" style={{ color: c.color }}>
                {c.statText}
              </div>
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="mt-6 w-full max-w-sm">
          <input
            autoFocus
            type="text"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type card keyword + Enter (or click)"
            className="w-full text-center font-mono-code text-sm px-4 py-2.5 rounded-xl bg-black/50 border border-amber-300/35 text-amber-50 outline-none focus:border-amber-300"
          />
        </form>
      </div>
    </div>
  );
};
