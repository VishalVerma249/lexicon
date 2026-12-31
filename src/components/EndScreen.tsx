import React from 'react';
import { Home, RotateCcw, Trophy } from 'lucide-react';
import { GameMode, GameSnapshot, SaveData } from '../game/types';

interface Props {
  snap: GameSnapshot;
  save: SaveData;
  onRestart: (mode: GameMode) => void;
  onTitle: () => void;
}

export const EndScreen: React.FC<Props> = ({ snap, save, onRestart, onTitle }) => {
  const victory = snap.phase === 'victory';
  const accuracy =
    snap.commandsTyped > 0
      ? Math.round((snap.cleanCommands / snap.commandsTyped) * 100)
      : 100;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 lex-backdrop-enter">
      <div className="lex-panel lex-modal-enter rounded-3xl w-[min(680px,95vw)] p-6 md:p-8 flex flex-col items-center max-h-[90vh] overflow-y-auto lex-scroll">
        <div
          className={`text-xs uppercase tracking-[0.4em] font-semibold mb-1 ${
            victory ? 'text-amber-300' : 'text-rose-400'
          }`}
        >
          {victory ? 'Campaign Victory' : 'Fallen in Battle'}
        </div>
        <h2 className="font-display font-black text-4xl tracking-wider text-amber-50 mb-4">
          {victory ? 'REALM LIBERATED' : 'THE QUILL BREAKS'}
        </h2>

        {/* Rank badge */}
        <div
          className="font-display font-black text-5xl w-24 h-24 rounded-full flex items-center justify-center border-2 mb-6"
          style={{
            borderColor: victory ? '#fcd34d' : '#f87171',
            color: victory ? '#fcd34d' : '#fca5a5',
            background: victory ? 'rgba(252,211,77,0.12)' : 'rgba(248,113,113,0.12)',
            boxShadow: victory ? '0 0 36px rgba(252,211,77,0.35)' : undefined,
          }}
        >
          {snap.rank}
        </div>

        {/* Stat grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 w-full mb-6">
          {[
            { label: 'Score', val: snap.score.toLocaleString(), color: '#fcd34d' },
            { label: 'Best WPM', val: `${snap.bestWpm}`, color: '#7dd3fc' },
            { label: 'Avg WPM', val: `${snap.avgWpm}`, color: '#5eead4' },
            { label: 'Accuracy', val: `${accuracy}%`, color: '#4ade80' },
            { label: 'Max Flow', val: `×${snap.maxFlow}`, color: '#c084fc' },
            { label: 'Combos', val: `${snap.combosCount}`, color: '#fb923c' },
            { label: 'Parries', val: `${snap.parries}`, color: '#f472b6' },
            { label: 'Kills', val: `${snap.kills}`, color: '#fca5a5' },
          ].map((s) => (
            <div key={s.label} className="rounded-xl bg-white/[0.04] border border-white/10 p-3 text-center">
              <div className="text-[10px] uppercase tracking-widest text-amber-100/60">{s.label}</div>
              <div className="font-mono-code font-bold text-lg mt-0.5" style={{ color: s.color }}>
                {s.val}
              </div>
            </div>
          ))}
        </div>

        {/* Top leaderboard */}
        {save.leaderboard.length > 0 && (
          <div className="w-full mb-6">
            <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-amber-300/85 mb-2">
              <Trophy className="w-3.5 h-3.5" />
              Local Hall of Scribes
            </div>
            <div className="rounded-xl border border-white/10 overflow-hidden bg-black/30">
              {save.leaderboard.slice(0, 5).map((entry, idx) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between px-4 py-2 text-xs border-b border-white/5 last:border-b-0 font-mono-code"
                >
                  <span className="text-amber-200/75">
                    #{idx + 1} · {entry.mode.toUpperCase()} · W{entry.wave}
                  </span>
                  <span className="text-amber-100 font-bold">{entry.score.toLocaleString()}</span>
                  <span className="text-sky-300">{entry.bestWpm} WPM</span>
                  <span className="text-amber-300 font-bold w-6 text-right">{entry.rank}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          <button
            onClick={() => onRestart(snap.mode)}
            className="rounded-xl px-7 py-3 font-display font-bold tracking-widest uppercase text-sm text-[#18120a] flex items-center gap-2 cursor-pointer"
            style={{ background: 'linear-gradient(135deg, #fde68a, #f5c76b)' }}
          >
            <RotateCcw className="w-4 h-4" />
            Play Again
          </button>
          <button
            onClick={onTitle}
            className="lex-panel rounded-xl px-6 py-3 font-display font-bold tracking-widest uppercase text-sm text-amber-100 flex items-center gap-2 hover:border-amber-300/60 cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Title
          </button>
        </div>
      </div>
    </div>
  );
};
