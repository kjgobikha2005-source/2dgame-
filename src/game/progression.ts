import { DIFFICULTY_ORDER, getLevelsForDifficulty, LEVELS } from './levels';
import { calculateCompletionBreakdown } from './scoring';
import {
  DifficultyMode,
  LevelCompletionSummary,
  LevelConfig,
  LevelProgressRecord,
  MultiDifficultyProgressState,
  PlayerProgressState,
} from './types';

export const LEGACY_PROGRESS_STORAGE_KEY = 'plaster_planimeter_progress_v1';
export const PROGRESS_STORAGE_KEY = 'plaster_planimeter_progress_v2';

const ACHIEVEMENTS_BY_DIFFICULTY: Record<
  DifficultyMode,
  Record<number, { tier1: string; tier2: string; tier3: string }>
> = {
  easy: {
    1: {
      tier1: 'Oculus Initiate',
      tier2: 'Steady Apprentice',
      tier3: 'Bright Oculus Seal',
    },
    2: {
      tier1: 'Lantern Novice',
      tier2: 'Bay Drafter',
      tier3: 'Apprentice Masterwork',
    },
  },
  medium: {
    1: {
      tier1: 'Apprentice Drafter',
      tier2: 'Guild Surveyor',
      tier3: 'Flawless Oculus Seal',
    },
    2: {
      tier1: 'Split-Bay Mason',
      tier2: 'Lantern Architect',
      tier3: 'Grand Planimeter Master',
    },
  },
  hard: {
    1: {
      tier1: 'Iron Compass',
      tier2: 'Master Geometrician',
      tier3: 'Sovereign Oculus Seal',
    },
    2: {
      tier1: 'Dome Virtuoso',
      tier2: 'Cupola Architect',
      tier3: 'Supreme Dome Laureate',
    },
  },
};

function getAchievementTitle(
  difficulty: DifficultyMode,
  levelId: number,
  stars: number
): string {
  const titles = ACHIEVEMENTS_BY_DIFFICULTY[difficulty]?.[levelId] ?? {
    tier1: 'Stage Complete',
    tier2: 'Master Surveyor',
    tier3: 'Grand Planimeter Master',
  };
  if (stars >= 3) return titles.tier3;
  if (stars === 2) return titles.tier2;
  if (stars === 1) return titles.tier1;
  return 'Not Yet Earned';
}

function getAchievementRank(
  difficulty: DifficultyMode,
  levelId: number,
  achievement: string
): number {
  const titles = ACHIEVEMENTS_BY_DIFFICULTY[difficulty]?.[levelId];
  if (!titles) return 0;
  if (achievement === titles.tier3) return 3;
  if (achievement === titles.tier2) return 2;
  if (achievement === titles.tier1) return 1;
  return 0;
}

export function createDefaultPlayerProgress(
  difficulty: DifficultyMode = 'medium'
): PlayerProgressState {
  const modeLevels = getLevelsForDifficulty(difficulty);
  const firstLevelId = modeLevels[0]?.id ?? 1;
  return {
    unlockedLevelIds: [firstLevelId],
    levels: {},
  };
}

export function createDefaultMultiProgress(): MultiDifficultyProgressState {
  return {
    selectedDifficulty: 'medium',
    byDifficulty: {
      easy: createDefaultPlayerProgress('easy'),
      medium: createDefaultPlayerProgress('medium'),
      hard: createDefaultPlayerProgress('hard'),
    },
  };
}

function sanitizePlayerProgress(
  raw: unknown,
  difficulty: DifficultyMode
): PlayerProgressState {
  const modeLevels = getLevelsForDifficulty(difficulty);
  const fallback = createDefaultPlayerProgress(difficulty);
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return fallback;
  }

  const validLevelIds = new Set(modeLevels.map((l) => l.id));
  const obj = raw as Record<string, unknown>;
  const unlockedSet = new Set<number>([modeLevels[0]?.id ?? 1]);

  if (Array.isArray(obj.unlockedLevelIds)) {
    for (const entry of obj.unlockedLevelIds) {
      if (typeof entry === 'number' && Number.isInteger(entry) && validLevelIds.has(entry)) {
        unlockedSet.add(entry);
      }
    }
  }

  const sanitizedLevels: Record<number, LevelProgressRecord> = {};
  if (obj.levels && typeof obj.levels === 'object' && !Array.isArray(obj.levels)) {
    const rawLevels = obj.levels as Record<string, unknown>;
    for (const level of modeLevels) {
      const candidate = rawLevels[String(level.id)];
      if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
        continue;
      }
      const rec = candidate as Record<string, unknown>;
      const completed = rec.completed === true;
      const bestScore =
        typeof rec.bestScore === 'number' && Number.isFinite(rec.bestScore) && rec.bestScore >= 0
          ? Math.round(rec.bestScore)
          : 0;
      const stars =
        typeof rec.stars === 'number' && Number.isFinite(rec.stars)
          ? Math.max(0, Math.min(3, Math.round(rec.stars)))
          : completed
            ? 1
            : 0;
      const bestTimeRemaining =
        typeof rec.bestTimeRemaining === 'number' &&
        Number.isFinite(rec.bestTimeRemaining) &&
        rec.bestTimeRemaining >= 0
          ? Math.min(level.timeLimitSeconds, Number(rec.bestTimeRemaining.toFixed(1)))
          : 0;
      const bestCompletionSeconds =
        typeof rec.bestCompletionSeconds === 'number' &&
        Number.isFinite(rec.bestCompletionSeconds) &&
        rec.bestCompletionSeconds >= 0
          ? Math.min(level.timeLimitSeconds, Number(rec.bestCompletionSeconds.toFixed(1)))
          : completed
            ? Number(Math.max(0, level.timeLimitSeconds - bestTimeRemaining).toFixed(1))
            : 0;

      const derivedAchievement = completed
        ? getAchievementTitle(difficulty, level.id, stars)
        : 'Not Yet Earned';
      const storedAchievement =
        typeof rec.highestAchievement === 'string' && rec.highestAchievement.trim().length > 0
          ? rec.highestAchievement.trim()
          : derivedAchievement;

      const bestAchievement =
        getAchievementRank(difficulty, level.id, storedAchievement) >=
        getAchievementRank(difficulty, level.id, derivedAchievement)
          ? storedAchievement
          : derivedAchievement;

      sanitizedLevels[level.id] = {
        levelId: level.id,
        completed,
        bestScore,
        bestCompletionSeconds,
        stars,
        bestTimeRemaining,
        highestAchievement: bestAchievement,
      };

      if (completed) {
        unlockedSet.add(level.id);
        const idx = modeLevels.findIndex((l) => l.id === level.id);
        if (idx >= 0 && idx + 1 < modeLevels.length) {
          unlockedSet.add(modeLevels[idx + 1].id);
        }
      }
    }
  }

  return {
    unlockedLevelIds: Array.from(unlockedSet).sort((a, b) => a - b),
    levels: sanitizedLevels,
  };
}

/**
 * Safely loads and sanitizes multi-difficulty progress from localStorage.
 * Migrates legacy v1 single-mode saves into Medium mode automatically.
 */
export function loadAllProgress(): MultiDifficultyProgressState {
  const fallback = createDefaultMultiProgress();
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const rawV2 = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (rawV2) {
      const parsed: unknown = JSON.parse(rawV2);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        const selectedDifficulty: DifficultyMode =
          obj.selectedDifficulty === 'easy' ||
          obj.selectedDifficulty === 'medium' ||
          obj.selectedDifficulty === 'hard'
            ? obj.selectedDifficulty
            : 'medium';

        const rawByDiff =
          obj.byDifficulty && typeof obj.byDifficulty === 'object' && !Array.isArray(obj.byDifficulty)
            ? (obj.byDifficulty as Record<string, unknown>)
            : {};

        return {
          selectedDifficulty,
          byDifficulty: {
            easy: sanitizePlayerProgress(rawByDiff.easy, 'easy'),
            medium: sanitizePlayerProgress(rawByDiff.medium, 'medium'),
            hard: sanitizePlayerProgress(rawByDiff.hard, 'hard'),
          },
        };
      }
    }

    // Seamless migration from v1 progress into Medium Mode
    const rawV1 = window.localStorage.getItem(LEGACY_PROGRESS_STORAGE_KEY);
    if (rawV1) {
      const parsedV1: unknown = JSON.parse(rawV1);
      const migratedMedium = sanitizePlayerProgress(parsedV1, 'medium');
      const migrated: MultiDifficultyProgressState = {
        selectedDifficulty: 'medium',
        byDifficulty: {
          easy: createDefaultPlayerProgress('easy'),
          medium: migratedMedium,
          hard: createDefaultPlayerProgress('hard'),
        },
      };
      saveAllProgress(migrated);
      return migrated;
    }

    return fallback;
  } catch {
    return fallback;
  }
}

export function saveAllProgress(state: MultiDifficultyProgressState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions safely
  }
}

export function setSelectedDifficultyInProgress(
  state: MultiDifficultyProgressState,
  difficulty: DifficultyMode
): MultiDifficultyProgressState {
  const next: MultiDifficultyProgressState = {
    ...state,
    selectedDifficulty: difficulty,
  };
  saveAllProgress(next);
  return next;
}

export function isLevelUnlocked(
  progress: PlayerProgressState,
  levelId: number
): boolean {
  if (levelId === 1) return true;
  return progress.unlockedLevelIds.includes(levelId);
}

export function getLevelRecord(
  progress: PlayerProgressState,
  levelId: number
): LevelProgressRecord {
  const existing = progress.levels[levelId];
  if (existing) return existing;
  return {
    levelId,
    completed: false,
    bestScore: 0,
    bestCompletionSeconds: 0,
    stars: 0,
    bestTimeRemaining: 0,
    highestAchievement: 'Not Yet Earned',
  };
}

export function calculateLevelResult(
  difficulty: DifficultyMode,
  level: LevelConfig,
  remainingTime: number,
  movesCount: number,
  fractures: number
): {
  score: number;
  stars: number;
  completionSeconds: number;
  achievement: string;
  breakdown: LevelCompletionSummary['breakdown'];
} {
  const { score, completionSeconds, timeRatio, breakdown } =
    calculateCompletionBreakdown({
      difficulty,
      level,
      remainingTime,
      movesCount,
      fractures,
    });

  let stars = 1;
  if (fractures === 0 && timeRatio >= 0.42) {
    stars = 3;
  } else if (timeRatio >= 0.2) {
    stars = 2;
  }

  return {
    score,
    stars,
    completionSeconds,
    achievement: getAchievementTitle(difficulty, level.id, stars),
    breakdown,
  };
}

export function recordDifficultyLevelCompletion(
  currentState: MultiDifficultyProgressState,
  difficulty: DifficultyMode,
  level: LevelConfig,
  remainingTime: number,
  movesCount: number,
  fractures: number
): {
  nextState: MultiDifficultyProgressState;
  summary: LevelCompletionSummary;
} {
  const currentProgress = currentState.byDifficulty[difficulty];
  const modeLevels = getLevelsForDifficulty(difficulty);
  const result = calculateLevelResult(difficulty, level, remainingTime, movesCount, fractures);
  const prevRecord = getLevelRecord(currentProgress, level.id);

  const isNewBestScore = result.score > prevRecord.bestScore;
  const isNewBestTime =
    !prevRecord.completed ||
    prevRecord.bestCompletionSeconds <= 0 ||
    result.completionSeconds < prevRecord.bestCompletionSeconds;

  const bestScore = Math.max(prevRecord.bestScore, result.score);
  const bestCompletionSeconds =
    prevRecord.completed && prevRecord.bestCompletionSeconds > 0
      ? Math.min(prevRecord.bestCompletionSeconds, result.completionSeconds)
      : result.completionSeconds;
  const bestStars = Math.max(prevRecord.stars, result.stars);
  const bestTimeRemaining = Math.max(
    prevRecord.bestTimeRemaining,
    Number(Math.max(0, remainingTime).toFixed(1))
  );
  const highestAchievement =
    getAchievementRank(difficulty, level.id, result.achievement) >=
    getAchievementRank(difficulty, level.id, prevRecord.highestAchievement)
      ? result.achievement
      : prevRecord.highestAchievement;

  const unlockedSet = new Set<number>([
    modeLevels[0]?.id ?? 1,
    ...currentProgress.unlockedLevelIds,
    level.id,
  ]);

  let newlyUnlockedLevelId: number | null = null;
  const currentIdx = modeLevels.findIndex((l) => l.id === level.id);
  if (currentIdx >= 0 && currentIdx + 1 < modeLevels.length) {
    const nextLevelId = modeLevels[currentIdx + 1].id;
    if (!unlockedSet.has(nextLevelId)) {
      newlyUnlockedLevelId = nextLevelId;
    }
    unlockedSet.add(nextLevelId);
  }

  const nextDiffProgress: PlayerProgressState = {
    unlockedLevelIds: Array.from(unlockedSet).sort((a, b) => a - b),
    levels: {
      ...currentProgress.levels,
      [level.id]: {
        levelId: level.id,
        completed: true,
        bestScore,
        bestCompletionSeconds,
        stars: bestStars,
        bestTimeRemaining,
        highestAchievement,
      },
    },
  };

  const nextState: MultiDifficultyProgressState = {
    ...currentState,
    byDifficulty: {
      ...currentState.byDifficulty,
      [difficulty]: nextDiffProgress,
    },
  };

  saveAllProgress(nextState);

  return {
    nextState,
    summary: {
      difficulty,
      levelId: level.id,
      score: result.score,
      isNewBestScore,
      completionSeconds: result.completionSeconds,
      isNewBestTime,
      stars: result.stars,
      achievement: result.achievement,
      newlyUnlockedLevelId,
      breakdown: result.breakdown,
    },
  };
}

export function getCampaignStats(
  progress: PlayerProgressState,
  levels: LevelConfig[] = LEVELS
): {
  unlockedCount: number;
  completedCount: number;
  earnedStars: number;
  totalStars: number;
  totalBestScore: number;
} {
  let unlockedCount = 0;
  let completedCount = 0;
  let earnedStars = 0;
  let totalBestScore = 0;

  for (const level of levels) {
    if (isLevelUnlocked(progress, level.id)) {
      unlockedCount += 1;
    }
    const rec = getLevelRecord(progress, level.id);
    if (rec.completed) {
      completedCount += 1;
    }
    earnedStars += rec.stars;
    totalBestScore += rec.bestScore;
  }

  return {
    unlockedCount,
    completedCount,
    earnedStars,
    totalStars: levels.length * 3,
    totalBestScore,
  };
}

export function getGlobalCampaignTotals(state: MultiDifficultyProgressState): {
  totalCompleted: number;
  totalPossible: number;
  totalStars: number;
  maxStars: number;
} {
  let totalCompleted = 0;
  let totalPossible = 0;
  let totalStars = 0;
  let maxStars = 0;

  for (const diff of DIFFICULTY_ORDER) {
    const modeLevels = getLevelsForDifficulty(diff);
    const stats = getCampaignStats(state.byDifficulty[diff], modeLevels);
    totalCompleted += stats.completedCount;
    totalPossible += modeLevels.length;
    totalStars += stats.earnedStars;
    maxStars += stats.totalStars;
  }

  return { totalCompleted, totalPossible, totalStars, maxStars };
}
