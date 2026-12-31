import React, { useEffect, useRef, useState } from 'react';
import { ScrollText } from 'lucide-react';
import { getActiveMainQuest, getQuestSummary, QuestState } from '../game/quests';

interface Props {
  questState: QuestState;
  onOpenJournal: () => void;
}

/**
 * Ultra-slim 1-line compact active quest pill so the 3D world stays wide open!
 * Click (or type "quests") to open the full Quest & Lore Journal.
 */
export const QuestTracker: React.FC<Props> = ({ questState, onOpenJournal }) => {
  const main = getActiveMainQuest(questState);
  const summary = getQuestSummary(questState);

  const currentProgress = main?.progress.progress ?? 0;
  const currentTotalDone = summary.totalDone;
  const progressPct = main
    ? main.progress.target > 0
      ? Math.max(0, Math.min(100, (main.progress.progress / main.progress.target) * 100))
      : 0
    : summary.totalQuests > 0
      ? Math.max(0, Math.min(100, (summary.totalDone / summary.totalQuests) * 100))
      : 0;

  const prevRef = useRef({ progress: currentProgress, totalDone: currentTotalDone });
  const [ticked, setTicked] = useState(false);

  useEffect(() => {
    const prev = prevRef.current;
    const increased = currentProgress > prev.progress || currentTotalDone > prev.totalDone;
    prevRef.current = { progress: currentProgress, totalDone: currentTotalDone };
    if (!increased) return;

    setTicked(true);
    const timer = window.setTimeout(() => setTicked(false), 460);
    return () => window.clearTimeout(timer);
  }, [currentProgress, currentTotalDone]);

  return (
    <button
      type="button"
      onClick={onOpenJournal}
      title="Open Quest Journal (type quests)"
      className={`pointer-events-auto relative overflow-hidden lex-panel rounded-full px-2.5 sm:px-3 py-1 flex items-center gap-1.5 sm:gap-2 text-[9.5px] sm:text-[10px] hover:border-amber-300/65 transition-[border-color,transform] duration-200 motion-reduce:transition-none motion-reduce:transform-none cursor-pointer max-w-[172px] sm:max-w-[240px] ${
        ticked ? 'lex-pulse-success border-amber-300/80 scale-[1.035]' : ''
      }`}
    >
      <ScrollText
        className={`w-3 h-3 shrink-0 transition-colors duration-200 motion-reduce:transition-none ${
          ticked ? 'text-amber-100' : 'text-amber-300'
        }`}
      />
      <span className="text-amber-100/95 font-medium truncate">
        {main ? main.def.title : `${summary.totalDone}/${summary.totalQuests} Done`}
      </span>
      {main && (
        <span
          className={`font-mono-code font-bold shrink-0 transition-colors duration-200 motion-reduce:transition-none ${
            ticked ? 'text-amber-100' : 'text-amber-300'
          }`}
        >
          {main.progress.progress}/{main.progress.target}
        </span>
      )}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-amber-200/10"
      >
        <span
          className={`block h-full transition-[width] duration-300 ease-out motion-reduce:transition-none ${
            ticked
              ? 'bg-gradient-to-r from-amber-300 via-amber-100 to-white'
              : 'bg-gradient-to-r from-amber-500/85 via-amber-300 to-amber-100'
          }`}
          style={{ width: `${progressPct}%` }}
        />
      </span>
    </button>
  );
};
