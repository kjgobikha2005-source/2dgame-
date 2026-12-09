import {
  ClosedTerritory,
  DifficultyMode,
  LevelCompletionSummary,
  LevelConfig,
} from './types';

export function getDifficultyScoreMultiplier(difficulty: DifficultyMode): number {
  if (difficulty === 'hard') return 1.5;
  if (difficulty === 'easy') return 0.85;
  return 1.0;
}

export function getLevelParMoves(level: LevelConfig): number {
  return level.zones.length * 6;
}

export interface LiveScoreBreakdown {
  score: number;
  exactBayCount: number;
  mismatchedBayCount: number;
  parMoves: number;
  extraMoves: number;
  extraMoveDeduction: number;
  fractureDeduction: number;
}

/**
 * Deterministic live gameplay score derived purely from current board state,
 * moves used, accuracy, and plaster fractures. Because it is state-derived,
 * repeated Undo/Redo cycles cannot create duplicate points.
 */
export function calculateLiveGameplayScore(params: {
  difficulty: DifficultyMode;
  level: LevelConfig;
  closedTerritories: ClosedTerritory[];
  movesCount: number;
  fractures: number;
}): LiveScoreBreakdown {
  const { difficulty, level, closedTerritories, movesCount, fractures } = params;
  const diffMultiplier = getDifficultyScoreMultiplier(difficulty);
  const parMoves = getLevelParMoves(level);

  const exactBayCount = level.zones.filter((z) =>
    closedTerritories.some((ct) => ct.zoneId === z.id && ct.isExactMatch)
  ).length;
  const mismatchedBayCount = closedTerritories.filter((ct) => !ct.isExactMatch).length;

  const exactBayPoints = exactBayCount * Math.round(500 * diffMultiplier);
  const mismatchPenalty = mismatchedBayCount * Math.round(60 * diffMultiplier);
  const extraMoves = Math.max(0, movesCount - parMoves);
  const extraMoveDeduction = Math.round(extraMoves * 25 * diffMultiplier);
  const fractureDeduction = Math.round(fractures * 100 * diffMultiplier);

  const score = Math.max(
    0,
    exactBayPoints - mismatchPenalty - extraMoveDeduction - fractureDeduction
  );

  return {
    score,
    exactBayCount,
    mismatchedBayCount,
    parMoves,
    extraMoves,
    extraMoveDeduction,
    fractureDeduction,
  };
}

export function calculateCompletionBreakdown(params: {
  difficulty: DifficultyMode;
  level: LevelConfig;
  remainingTime: number;
  movesCount: number;
  fractures: number;
}): {
  score: number;
  completionSeconds: number;
  timeRatio: number;
  breakdown: LevelCompletionSummary['breakdown'];
} {
  const { difficulty, level, remainingTime, movesCount, fractures } = params;
  const clampedRemaining = Math.max(0, Math.min(level.timeLimitSeconds, remainingTime));
  const completionSeconds = Number(
    Math.max(0.1, level.timeLimitSeconds - clampedRemaining).toFixed(1)
  );
  const diffMultiplier = getDifficultyScoreMultiplier(difficulty);
  const parMoves = getLevelParMoves(level);

  const rawBase = level.id === 1 ? 1000 : 1500 + (level.id - 2) * 500;
  const baseScore = Math.round(rawBase * diffMultiplier);
  const timeBonus = Math.round(clampedRemaining * 20 * diffMultiplier);
  const integrityBonus =
    fractures === 0
      ? Math.round(400 * diffMultiplier)
      : Math.max(0, (level.maxFractures - fractures) * 150);

  const underParMoves = Math.max(0, parMoves - movesCount);
  const extraMoves = Math.max(0, movesCount - parMoves);
  const moveDeduction = Math.round(extraMoves * 25 * diffMultiplier);
  const efficiencyBonus = Math.max(
    0,
    Math.round((300 + underParMoves * 40) * diffMultiplier) - moveDeduction
  );

  const score = baseScore + timeBonus + integrityBonus + efficiencyBonus;
  const timeRatio = clampedRemaining / Math.max(1, level.timeLimitSeconds);

  return {
    score,
    completionSeconds,
    timeRatio,
    breakdown: {
      baseScore,
      timeBonus,
      integrityBonus,
      efficiencyBonus,
      moveDeduction,
      parMoves,
    },
  };
}
