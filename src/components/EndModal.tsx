import React from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Layers,
  RotateCcw,
  Star,
  TriangleAlert,
  Unlock,
} from 'lucide-react';
import { getDifficultyProfile } from '../game/levels';
import {
  ClosedTerritory,
  DifficultyMode,
  LevelCompletionSummary,
  LevelConfig,
} from '../game/types';

interface EndModalProps {
  outcome: 'WIN' | 'LOSE';
  selectedDifficulty: DifficultyMode;
  level: LevelConfig;
  hasNextLevel: boolean;
  loseReason: string;
  remainingTime: number;
  movesCount?: number;
  closedTerritories: ClosedTerritory[];
  completionSummary?: LevelCompletionSummary | null;
  onRestartLevel: () => void;
  onNextLevel: () => void;
  onOpenLevelSelect: () => void;
  onReturnToTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  outcome,
  selectedDifficulty,
  level,
  hasNextLevel,
  loseReason,
  remainingTime,
  movesCount,
  closedTerritories,
  completionSummary,
  onRestartLevel,
  onNextLevel,
  onOpenLevelSelect,
  onReturnToTitle,
}) => {
  const shouldReduceMotion = useReducedMotion();
  const isWin = outcome === 'WIN';
  const elapsed = Math.max(0, level.timeLimitSeconds - remainingTime);
  const difficultyProfile = getDifficultyProfile(selectedDifficulty);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-[#0d0b09]/80 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-2xl border border-[#d4a34a]/30 bg-[#1b1714] p-7 text-[#f4ede2] shadow-2xl">
        <div className="flex items-center gap-3">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isWin
                ? 'bg-[#2fa37c]/20 text-[#5eead4] border border-[#2fa37c]/40'
                : 'bg-[#e05a47]/20 text-[#fca5a5] border border-[#e05a47]/40'
            }`}
          >
            {isWin ? (
              <Award className="w-5 h-5" aria-hidden="true" />
            ) : (
              <TriangleAlert className="w-5 h-5" aria-hidden="true" />
            )}
          </div>
          <div>
            <p className="text-xs text-[#b5a792]">
              {difficultyProfile.title} · Level {level.id} · {level.title}
            </p>
            <h2 className="font-display text-2xl font-bold text-[#f4ede2]">
              {isWin
                ? hasNextLevel
                  ? 'Stage Complete'
                  : 'Dome Restoration Complete'
                : 'Scaffold Failed'}
            </h2>
          </div>
        </div>

        <p className="mt-4 text-sm text-[#c7baa6] leading-relaxed">
          {isWin
            ? hasNextLevel
              ? 'All plaster-mosaic territory targets in this bay were enclosed with zero charge conflicts.'
              : `You mastered all stages in ${difficultyProfile.title} and sealed every territory before the lime dried.`
            : loseReason}
        </p>

        {/* Stars, Score & Achievement Summary on Win */}
        {isWin && completionSummary && (
          <div className="mt-4 pt-4 border-t border-[#d4a34a]/15 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#b5a792]">Mastery Stars</span>
              <div className="flex items-center gap-2">
                <div
                  className="flex items-center gap-1"
                  aria-label={`${completionSummary.stars} out of 3 stars`}
                >
                  {[1, 2, 3].map((s) => (
                    <Star
                      key={s}
                      className={`w-4 h-4 ${
                        completionSummary.stars >= s
                          ? 'text-[#eab85d] fill-[#eab85d]'
                          : 'text-[#5b4e3f]'
                      }`}
                      aria-hidden="true"
                    />
                  ))}
                </div>
                <span className="font-mono text-xs text-[#eab85d] tabular-nums">
                  {completionSummary.stars} / 3
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#b5a792]">Stage Score</span>
              <motion.span
                initial={shouldReduceMotion ? false : { scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                className="font-mono font-semibold text-[#f4ede2] tabular-nums"
              >
                {completionSummary.score.toLocaleString()} pts
                {completionSummary.isNewBestScore && (
                  <span className="ml-2 text-[#5eead4]">New Best</span>
                )}
              </motion.span>
            </div>

            {/* Score Breakdown */}
            <div className="rounded-lg border border-[#d4a34a]/15 bg-[#15120f] px-3 py-2 space-y-1 text-[11px] text-[#b5a792]">
              <div className="flex items-center justify-between">
                <span>Territory &amp; Accuracy</span>
                <span className="font-mono text-[#e5d9c6] tabular-nums">
                  +{completionSummary.breakdown.baseScore.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Speed &amp; Time Bonus</span>
                <span className="font-mono text-[#e5d9c6] tabular-nums">
                  +{completionSummary.breakdown.timeBonus.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>
                  Move Efficiency
                  {completionSummary.breakdown.moveDeduction &&
                  completionSummary.breakdown.moveDeduction > 0
                    ? ` (-${completionSummary.breakdown.moveDeduction} extra moves)`
                    : ''}
                </span>
                <span className="font-mono text-[#5eead4] tabular-nums">
                  +{completionSummary.breakdown.efficiencyBonus.toLocaleString()}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Scaffold Integrity</span>
                <span className="font-mono text-[#e5d9c6] tabular-nums">
                  +{completionSummary.breakdown.integrityBonus.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#b5a792]">Completion Time</span>
              <span className="font-mono font-semibold text-[#f4ede2] tabular-nums">
                {completionSummary.completionSeconds.toFixed(1)}s
                {completionSummary.isNewBestTime && (
                  <span className="ml-2 text-[#5eead4]">Fastest</span>
                )}
              </span>
            </div>

            <div className="flex items-center justify-between text-xs">
              <span className="text-[#b5a792]">Achievement Earned</span>
              <span className="font-medium text-[#eab85d]">
                {completionSummary.achievement}
              </span>
            </div>

            {completionSummary.newlyUnlockedLevelId !== null && (
              <div className="pt-2 border-t border-[#d4a34a]/15 flex items-center gap-2 text-xs font-medium text-[#5eead4]">
                <Unlock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Level {completionSummary.newlyUnlockedLevelId} unlocked in {difficultyProfile.title}!
                </span>
              </div>
            )}
          </div>
        )}

        {/* Metrics Summary */}
        <div className="mt-4 pt-4 border-t border-[#d4a34a]/15 space-y-2 text-xs">
          {!isWin && (
            <div className="flex items-center justify-between text-[#b5a792]">
              <span>Time Remaining</span>
              <span className="font-mono text-[#f4ede2] tabular-nums">
                {remainingTime.toFixed(1)}s
              </span>
            </div>
          )}
          {isWin && !completionSummary && (
            <div className="flex items-center justify-between text-[#b5a792]">
              <span>Time Elapsed</span>
              <span className="font-mono text-[#f4ede2] tabular-nums">
                {elapsed.toFixed(1)}s
              </span>
            </div>
          )}
          {typeof movesCount === 'number' && (
            <div className="flex items-center justify-between text-[#b5a792]">
              <span>Moves Made</span>
              <span className="font-mono text-[#f4ede2] tabular-nums">
                {movesCount} {movesCount === 1 ? 'move' : 'moves'}
              </span>
            </div>
          )}
          {level.zones.map((z) => {
            const ct = closedTerritories.find((t) => t.zoneId === z.id);
            return (
              <div key={z.id} className="flex items-center justify-between text-[#b5a792]">
                <span>{z.label}</span>
                <span
                  className={`font-mono tabular-nums ${
                    ct?.isExactMatch ? 'text-[#5eead4]' : 'text-[#fde68a]'
                  }`}
                >
                  {ct
                    ? `${ct.area.toFixed(1)} / ${z.targetArea.toFixed(1)} u²`
                    : `0.0 / ${z.targetArea.toFixed(1)} u²`}
                </span>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          {isWin && hasNextLevel && (
            <button
              type="button"
              onClick={onNextLevel}
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#2fa37c] text-[#091c15] text-sm font-semibold hover:bg-[#3cc093] transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Next Level</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onRestartLevel}
            className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              isWin && hasNextLevel
                ? 'border border-[#d4a34a]/30 text-[#f4ede2] hover:bg-[#26201a]'
                : 'bg-[#eab85d] text-[#14110f] hover:bg-[#f1c77a]'
            }`}
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            <span>{isWin && !hasNextLevel ? 'Play Again' : 'Restart Level'}</span>
          </button>

          <button
            type="button"
            onClick={onOpenLevelSelect}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#d4a34a]/25 text-xs font-medium text-[#e5d9c6] hover:border-[#eab85d]/60 hover:bg-[#26201a] transition-colors whitespace-nowrap cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5 text-[#eab85d]" aria-hidden="true" />
            <span>Level Select</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="px-3.5 py-2.5 rounded-lg text-xs font-medium text-[#b5a792] hover:text-[#f4ede2] transition-colors whitespace-nowrap cursor-pointer"
          >
            Title Menu
          </button>
        </div>
      </div>
    </div>
  );
};
