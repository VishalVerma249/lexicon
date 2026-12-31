import React from 'react';
import { Settings, X } from 'lucide-react';
import { GameSettings } from '../game/types';

interface Props {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ settings, onChange, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4 lex-backdrop-enter">
      <div className="lex-panel lex-modal-enter rounded-2xl sm:rounded-3xl w-[min(480px,96vw)] max-h-[90dvh] overflow-y-auto lex-scroll p-4 sm:p-6 flex flex-col gap-4 sm:gap-5">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Settings className="w-5 h-5 text-amber-300" />
            <h2 className="font-display font-bold text-xl tracking-wider text-amber-100">
              SETTINGS
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 hover:bg-white/10 text-amber-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Input Mode (Write'n'Slash Instant Auto-Cast vs Enter) */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-amber-50">Input Mode</div>
            <div className="text-xs text-amber-100/55">
              Instant auto-casts on last letter (Write&apos;n&apos;Slash style)
            </div>
          </div>
          <div className="flex rounded-lg overflow-hidden border border-white/15">
            {(['instant', 'enter'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onChange({ inputMode: m })}
                className={`px-3 py-1.5 text-xs uppercase font-semibold cursor-pointer ${
                  settings.inputMode === m ? 'bg-emerald-400 text-[#081912]' : 'bg-white/5 text-amber-100/70'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Typo tolerance */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-amber-50">Typo Matching</div>
            <div className="text-xs text-amber-100/55">Forgiving accepts minor typos at 70–86% power</div>
          </div>
          <div className="flex rounded-lg overflow-hidden border border-white/15">
            {(['forgiving', 'strict'] as const).map((m) => (
              <button
                key={m}
                onClick={() => onChange({ typoMode: m })}
                className={`px-3 py-1.5 text-xs uppercase font-semibold cursor-pointer ${
                  settings.typoMode === m ? 'bg-amber-400 text-[#18120a]' : 'bg-white/5 text-amber-100/70'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>

        {/* Focus Slow-Mo */}
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-semibold text-amber-50">Focus Slow-Mo While Typing</div>
              <div className="text-xs text-amber-100/55">Slows enemies to {Math.round(settings.slowMoStrength * 100)}% speed</div>
            </div>
            <button
              onClick={() => onChange({ slowMoEnabled: !settings.slowMoEnabled })}
              className={`px-3 py-1 rounded-lg text-xs font-bold uppercase cursor-pointer ${
                settings.slowMoEnabled ? 'bg-sky-400 text-[#0c1824]' : 'bg-white/10 text-amber-100/60'
              }`}
            >
              {settings.slowMoEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
          <input
            type="range"
            min={0.22}
            max={0.65}
            step={0.02}
            value={settings.slowMoStrength}
            onChange={(e) => onChange({ slowMoStrength: parseFloat(e.target.value) })}
            className="w-full accent-sky-400"
          />
        </div>

        {/* Volumes */}
        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-amber-100/80">
            <span>Master Volume</span>
            <span className="font-mono-code">{Math.round(settings.masterVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.masterVolume}
            onChange={(e) => onChange({ masterVolume: parseFloat(e.target.value) })}
            className="w-full accent-amber-400"
          />
        </div>

        <div className="flex flex-col gap-1">
          <div className="flex justify-between text-xs text-amber-100/80">
            <span>Ambient Music</span>
            <span className="font-mono-code">{Math.round(settings.musicVolume * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={settings.musicVolume}
            onChange={(e) => onChange({ musicVolume: parseFloat(e.target.value) })}
            className="w-full accent-purple-400"
          />
        </div>

        {/* Graphics Quality */}
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-amber-50">Graphics Quality</div>
          <div className="flex rounded-lg overflow-hidden border border-white/15">
            {(['low', 'medium', 'high'] as const).map((q) => (
              <button
                key={q}
                onClick={() => onChange({ graphicsQuality: q })}
                className={`px-3 py-1.5 text-xs uppercase font-semibold cursor-pointer ${
                  settings.graphicsQuality === q ? 'bg-amber-400 text-[#18120a]' : 'bg-white/5 text-amber-100/70'
                }`}
              >
                {q}
              </button>
            ))}
          </div>
        </div>

        {/* Camera Distance */}
        <div className="flex items-center justify-between">
          <div className="text-sm font-semibold text-amber-50">Camera Distance</div>
          <div className="flex rounded-lg overflow-hidden border border-white/15">
            {(['close', 'normal', 'wide'] as const).map((d) => (
              <button
                key={d}
                onClick={() => onChange({ cameraDistance: d })}
                className={`px-3 py-1.5 text-xs uppercase font-semibold cursor-pointer ${
                  settings.cameraDistance === d ? 'bg-amber-400 text-[#18120a]' : 'bg-white/5 text-amber-100/70'
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        {/* Contextual hints toggle */}
        <div className="flex items-center justify-between">
          <div>
            <div className="text-sm font-semibold text-amber-50">Smart Command Hints</div>
            <div className="text-xs text-amber-100/55">Show reactive weakness chips above input</div>
          </div>
          <button
            onClick={() => onChange({ showHints: !settings.showHints })}
            className={`px-3 py-1 rounded-lg text-xs font-bold uppercase cursor-pointer ${
              settings.showHints ? 'bg-emerald-400 text-[#0a1c14]' : 'bg-white/10 text-amber-100/60'
            }`}
          >
            {settings.showHints ? 'ON' : 'OFF'}
          </button>
        </div>
      </div>
    </div>
  );
};
