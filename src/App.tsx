import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, Home, Play, Settings } from 'lucide-react';
import { GameEngine } from './game/GameEngine';
import {
  getAutocomplete,
  getInstantMatch,
  hasValidPrefix,
  parseCommand,
  shouldSpaceSubmit,
} from './game/commands';
import { GameMode, GameSettings, GameSnapshot, SaveData } from './game/types';
import { DEFAULT_SAVE } from './game/storage';
import { TitleOverlay } from './components/TitleOverlay';
import { HUD } from './components/HUD';
import { CodexModal } from './components/CodexModal';
import { LevelUpModal } from './components/LevelUpModal';
import { EndScreen } from './components/EndScreen';
import { SettingsModal } from './components/SettingsModal';
import { WorldMapModal } from './components/WorldMapModal';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { StoryOverlay } from './components/StoryOverlay';
import { QuestJournalModal } from './components/QuestJournalModal';
import { ShopModal } from './components/ShopModal';
import { ALL_QUESTS } from './game/quests';
import { WORLD_CODEX_LORE } from './game/lore';

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [snap, setSnap] = useState<GameSnapshot | null>(null);
  const [save, setSave] = useState<SaveData>(DEFAULT_SAVE);
  const [inputValue, setInputValue] = useState('');
  const [inputErrorFlash, setInputErrorFlash] = useState(0);
  const wasInvalidRef = useRef(false);

  // Typing speed tracking refs
  const startTypingAtRef = useRef<number | null>(null);
  const backspacesRef = useRef<number>(0);

  // Also capture quick command buffer on Title screen!
  const titleBufRef = useRef('');

  useEffect(() => {
    if (!mountRef.current) return;
    const engine = new GameEngine(mountRef.current, (nextSnap) => {
      setSnap(nextSnap);
      setSave(engine.getSave());
    });
    engineRef.current = engine;
    setSave(engine.getSave());
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const clearInputBuffer = useCallback(() => {
    setInputValue('');
    if (inputRef.current) inputRef.current.value = '';
    startTypingAtRef.current = null;
    backspacesRef.current = 0;
    wasInvalidRef.current = false;
    engineRef.current?.setTypingActive(false);
  }, []);

  // Auto-focus Lexicon bar when entering gameplay; ALWAYS clear stale text when leaving gameplay!
  useEffect(() => {
    if (snap?.phase === 'playing') {
      requestAnimationFrame(() => inputRef.current?.focus());
    } else if (snap?.phase) {
      clearInputBuffer();
      titleBufRef.current = '';
    }
  }, [snap?.phase, clearInputBuffer]);

  // Global keyboard channeling so players NEVER lose focus while typing
  useEffect(() => {
    const onGlobalKeyDown = (e: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine || !snap) return;

      if (e.key === 'Escape') {
        if (
          snap.phase === 'codex' ||
          snap.phase === 'settings' ||
          snap.phase === 'paused' ||
          snap.phase === 'journal' ||
          snap.phase === 'shop'
        ) {
          engine.closeOverlay();
          e.preventDefault();
        } else if (snap.phase === 'playing') {
          if (inputValue.length > 0) {
            clearInputBuffer();
            inputRef.current?.focus();
          } else {
            engine.openOverlay('paused');
          }
          e.preventDefault();
        }
        return;
      }

      // Let players literally type "start", "endless", "dojo", "codex" on the title screen!
      if (snap.phase === 'title') {
        if (e.key === 'Enter') {
          if (titleBufRef.current.trim()) {
            engine.submitCommand(titleBufRef.current, 600, 0);
            titleBufRef.current = '';
          }
        } else if (e.key === 'Backspace') {
          titleBufRef.current = titleBufRef.current.slice(0, -1);
        } else if (e.key.length === 1 && /^[a-zA-Z ]$/.test(e.key)) {
          titleBufRef.current += e.key.toLowerCase();
          engine.notifyKeystroke(true);
        }
        return;
      }

      // Redirect letters or Backspace typed while in gameplay directly into the Lexicon input!
      if (snap.phase === 'playing' && document.activeElement !== inputRef.current) {
        if (e.key === 'Backspace') {
          e.preventDefault();
          inputRef.current?.focus();
          if (e.ctrlKey || e.metaKey) {
            clearInputBuffer();
          } else if (inputValue.length > 0) {
            setInputValue((prev) => prev.slice(0, -1));
            backspacesRef.current += 1;
          }
        } else if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key)) {
          inputRef.current?.focus();
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown);
    return () => window.removeEventListener('keydown', onGlobalKeyDown);
  }, [snap, inputValue, clearInputBuffer]);

  const executeBuffer = useCallback((text: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const trimmed = text.trim();
    if (!trimmed) {
      clearInputBuffer();
      return;
    }
    const elapsed =
      startTypingAtRef.current !== null
        ? performance.now() - startTypingAtRef.current
        : 520;
    engine.submitCommand(trimmed, elapsed, backspacesRef.current);
    clearInputBuffer();
  }, [clearInputBuffer]);

  const handleInputChange = useCallback(
    (val: string) => {
      const engine = engineRef.current;
      if (!engine) return;
      if (val.length > 0 && startTypingAtRef.current === null) {
        startTypingAtRef.current = performance.now();
        backspacesRef.current = 0;
      }
      if (val.length === 0) {
        startTypingAtRef.current = null;
        backspacesRef.current = 0;
        wasInvalidRef.current = false;
      }

      // Write'n'Slash Instant Auto-Cast: fire unambiguous primary commands on the very last keystroke!
      if (save.settings.inputMode === 'instant' && snap?.phase === 'playing') {
        const instantCmd = getInstantMatch(val);
        if (instantCmd) {
          executeBuffer(val);
          return;
        }
      }

      setInputValue(val);
      engine.setTypingActive(val.trim().length > 0);
      const valid =
        val.trim().length === 0 ||
        hasValidPrefix(val) ||
        Boolean(getAutocomplete(val) || parseCommand(val, save.settings.typoMode));
      if (!valid && !wasInvalidRef.current) {
        wasInvalidRef.current = true;
        setInputErrorFlash((c) => c + 1);
      } else if (valid) {
        wasInvalidRef.current = false;
      }
      engine.notifyKeystroke(valid);
    },
    [executeBuffer, save.settings.inputMode, save.settings.typoMode, snap?.phase]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      const engine = engineRef.current;
      if (!engine) return;

      if (e.key === 'Backspace') {
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          clearInputBuffer();
          return;
        }
        backspacesRef.current += 1;
        return;
      }

      if (e.key === 'Tab') {
        e.preventDefault();
        const sug = getAutocomplete(inputValue);
        if (sug) {
          setInputValue(sug.primary);
          engine.notifyKeystroke(true);
        }
        return;
      }

      // Write'n'Slash Spacebar rhythm chain: executes completed single-word commands instantly!
      if (
        e.key === ' ' &&
        save.settings.inputMode === 'instant' &&
        snap?.phase === 'playing' &&
        shouldSpaceSubmit(inputValue)
      ) {
        e.preventDefault();
        executeBuffer(inputValue);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (!inputValue.trim()) return;
        executeBuffer(inputValue);
      }
    },
    [executeBuffer, clearInputBuffer, inputValue, save.settings.inputMode, snap?.phase]
  );

  const handleQuickChip = useCallback((cmd: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    clearInputBuffer();
    engine.submitCommand(cmd, 520, 0);
    inputRef.current?.focus();
  }, [clearInputBuffer]);

  const handleStart = useCallback((mode: GameMode) => {
    titleBufRef.current = '';
    clearInputBuffer();
    engineRef.current?.startNewGame(mode);
  }, [clearInputBuffer]);

  const handleSettingsChange = useCallback((patch: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(patch);
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090a10]">
      {/* Live 3D WebGL Canvas */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Title Screen */}
      {snap?.phase === 'title' && (
        <TitleOverlay
          save={save}
          onStart={handleStart}
          onOpenWorldMap={() => engineRef.current?.openWorldMap()}
          onOpenHeroSelect={() => engineRef.current?.openHeroSelect()}
          onOpenCodex={() => engineRef.current?.openOverlay('codex')}
          onOpenSettings={() => engineRef.current?.openOverlay('settings')}
        />
      )}

      {/* Character Origin Select */}
      {snap?.phase === 'hero_select' && (
        <CharacterSelectModal
          selectedOrigin={save.selectedOrigin}
          onSelect={(id) => engineRef.current?.selectOrigin(id)}
          onConfirm={() => engineRef.current?.openWorldMap()}
          onClose={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Interactive Realm World Map */}
      {snap?.phase === 'world_map' && (
        <WorldMapModal
          unlockedNodes={snap.unlockedNodes}
          completedNodes={snap.completedNodes}
          currentNodeId={snap.currentNodeId}
          worldNpcs={snap.worldNpcs}
          onSelectNode={(node) => engineRef.current?.startMapNode(node.id)}
          onStartMode={handleStart}
          onClose={() => engineRef.current?.returnToTitle()}
        />
      )}

      {/* Story Cutscene / Dialogue with Branching Choices */}
      {snap?.phase === 'story' && (
        <StoryOverlay
          lines={snap.storyLines}
          choices={snap.storyChoices}
          onChooseChoice={(ch) => engineRef.current?.chooseStoryChoice(ch.id)}
          onComplete={() => engineRef.current?.finishStory()}
          onClose={() => engineRef.current?.finishStory()}
          finishLabel={
            snap.worldHeroZ !== undefined && snap.worldHeroZ > 24
              ? 'Continue'
              : 'Begin Battle'
          }
        />
      )}

      {/* Quest & Lore Journal */}
      {snap?.phase === 'journal' && snap.questState && (
        <QuestJournalModal
          quests={ALL_QUESTS.map((q) => {
            const p = snap.questState![q.id];
            return {
              id: q.id,
              title: q.title,
              kind: q.category,
              zoneName: q.region,
              giver: q.npcId ? q.npcId.toUpperCase() : 'Realm Order',
              summary: q.description,
              objectiveText: q.objective,
              progress: p?.progress ?? 0,
              goal: q.target,
              rewardText: `${q.reward.gold}g · ${q.reward.xp} XP`,
              status: p?.status === 'completed' ? 'completed' : p?.status === 'active' ? 'active' : 'available',
            };
          })}
          gold={snap.gold ?? 0}
          virtues={snap.virtues ?? {}}
          loreEntries={WORLD_CODEX_LORE.map((l) => ({
            title: l.title,
            region: l.zoneLabel,
            text: l.excerpt,
          }))}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {/* Village Blacksmith / Apothecary / Scholar Shop */}
      {snap?.phase === 'shop' && snap.shopNpcId && (
        <ShopModal
          npcId={snap.shopNpcId}
          gold={snap.gold ?? 0}
          purchasedCounts={snap.purchasedItems ?? {}}
          onBuy={(item) => engineRef.current?.purchaseItem(item)}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {/* Active Gameplay HUD */}
      {snap &&
        (snap.phase === 'playing' ||
          snap.phase === 'levelup' ||
          snap.phase === 'paused' ||
          snap.phase === 'transition') && (
          <HUD
            snap={snap}
            inputValue={inputValue}
            inputRef={inputRef}
            onInputChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onQuickChip={handleQuickChip}
            onClearInput={() => {
              clearInputBuffer();
              inputRef.current?.focus();
            }}
            onToggleDock={() => engineRef.current?.toggleActionDock()}
            onOpenWorldMap={() => engineRef.current?.openWorldMap()}
            onOpenCodex={() => engineRef.current?.openOverlay('codex')}
            onOpenJournal={() => engineRef.current?.openJournal()}
            onOpenSettings={() => engineRef.current?.openOverlay('settings')}
            onPause={() => engineRef.current?.openOverlay('paused')}
            onTalkNpc={() => engineRef.current?.talkToNearestNpc()}
            onOpenShop={() => engineRef.current?.openShop()}
            onEnterBattle={() => engineRef.current?.enterActiveBattle()}
            typoMode={save.settings.typoMode}
            inputMode={save.settings.inputMode}
            inputErrorFlash={inputErrorFlash}
          />
        )}

      {/* Act Biome Transition Banner */}
      {snap?.phase === 'transition' && snap.transitionInfo && (
        <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/65 backdrop-blur-sm">
          <div className="text-center px-6">
            <div className="text-xs uppercase tracking-[0.45em] text-amber-300 mb-2">
              Act {snap.transitionInfo.act}
            </div>
            <h2 className="font-display font-black text-5xl tracking-[0.14em] text-amber-50 mb-3">
              {snap.transitionInfo.biomeName}
            </h2>
            <p className="text-sm text-amber-100/80 max-w-md mx-auto">
              {snap.transitionInfo.tagline}
            </p>
          </div>
        </div>
      )}

      {/* Level Up Boon Picker */}
      {snap?.phase === 'levelup' && (
        <LevelUpModal
          level={snap.level}
          choices={snap.upgradeChoices}
          onPick={(kw) => engineRef.current?.chooseUpgrade(kw)}
        />
      )}

      {/* Pause Overlay */}
      {snap?.phase === 'paused' && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4">
          <div className="lex-panel rounded-3xl p-8 w-[min(360px,92vw)] flex flex-col items-center gap-3">
            <h2 className="font-display font-black text-3xl tracking-widest text-amber-100 mb-2">
              PAUSED
            </h2>
            <button
              onClick={() => engineRef.current?.closeOverlay()}
              className="w-full py-3 rounded-xl font-display font-bold uppercase tracking-widest text-sm text-[#18120a] flex items-center justify-center gap-2 cursor-pointer"
              style={{ background: 'linear-gradient(135deg, #fde68a, #f5c76b)' }}
            >
              <Play className="w-4 h-4" />
              Resume
            </button>
            <button
              onClick={() => engineRef.current?.openOverlay('codex')}
              className="w-full py-2.5 rounded-xl bg-white/5 border border-white/15 text-amber-100 text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 hover:bg-white/10 cursor-pointer"
            >
              <BookOpen className="w-4 h-4 text-amber-300" />
              Command Grimoire
            </button>
            <button
              onClick={() => engineRef.current?.openOverlay('settings')}
              className="w-full py-2.5 rounded-xl bg-white/5 border border-white/15 text-amber-100 text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 hover:bg-white/10 cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              Settings
            </button>
            <button
              onClick={() => engineRef.current?.returnToTitle()}
              className="w-full py-2.5 rounded-xl bg-white/5 border border-white/15 text-rose-200 text-xs uppercase tracking-widest font-semibold flex items-center justify-center gap-2 hover:bg-rose-500/15 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              Return to Title
            </button>
          </div>
        </div>
      )}

      {/* Codex Modal */}
      {snap?.phase === 'codex' && (
        <CodexModal
          discoveredCombos={save.discoveredCombos}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {/* Settings Modal */}
      {snap?.phase === 'settings' && (
        <SettingsModal
          settings={save.settings}
          onChange={handleSettingsChange}
          onClose={() => engineRef.current?.closeOverlay()}
        />
      )}

      {/* Victory / Defeat */}
      {snap && (snap.phase === 'victory' || snap.phase === 'defeat') && (
        <EndScreen
          snap={snap}
          save={save}
          onRestart={handleStart}
          onTitle={() => engineRef.current?.returnToTitle()}
        />
      )}
    </div>
  );
};
