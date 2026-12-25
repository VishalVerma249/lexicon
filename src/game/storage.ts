import { GameSettings, HighScoreEntry, SaveData } from './types';

const STORAGE_KEY = 'lexicon_typed_grimoire_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  inputMode: 'instant',
  typoMode: 'forgiving',
  slowMoEnabled: true,
  slowMoStrength: 0.36,
  masterVolume: 0.72,
  musicVolume: 0.42,
  graphicsQuality: 'high',
  cameraDistance: 'normal',
  showHints: true,
  showActionDock: false,
};

export const DEFAULT_SAVE: SaveData = {
  settings: { ...DEFAULT_SETTINGS },
  leaderboard: [],
  lifetimeCommands: 0,
  lifetimeKills: 0,
  lifetimeCombos: 0,
  bestWpmEver: 0,
  bestScoreEver: 0,
  discoveredCombos: [],
  campaignsWon: 0,
  selectedOrigin: 'bladescribe',
  unlockedNodes: ['act1_courtyard'],
  completedNodes: [],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS }, leaderboard: [], discoveredCombos: [] };
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    return {
      ...DEFAULT_SAVE,
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
      leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 12) : [],
      discoveredCombos: Array.isArray(parsed.discoveredCombos) ? parsed.discoveredCombos : [],
      unlockedNodes:
        Array.isArray(parsed.unlockedNodes) && parsed.unlockedNodes.length > 0
          ? parsed.unlockedNodes
          : ['act1_courtyard'],
      completedNodes: Array.isArray(parsed.completedNodes) ? parsed.completedNodes : [],
      selectedOrigin: parsed.selectedOrigin ?? 'bladescribe',
    };
  } catch {
    return { ...DEFAULT_SAVE, settings: { ...DEFAULT_SETTINGS }, leaderboard: [], discoveredCombos: [] };
  }
}

export function persistSave(save: SaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota issues
  }
}

export function recordHighScore(save: SaveData, entry: HighScoreEntry): SaveData {
  const leaderboard = [...save.leaderboard, entry]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
  const next: SaveData = {
    ...save,
    leaderboard,
    bestScoreEver: Math.max(save.bestScoreEver, entry.score),
    bestWpmEver: Math.max(save.bestWpmEver, entry.bestWpm),
    campaignsWon: save.campaignsWon + (entry.victory && entry.mode === 'campaign' ? 1 : 0),
  };
  persistSave(next);
  return next;
}
