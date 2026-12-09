export type GameScreenState =
  | 'TITLE_MENU'
  | 'DIFFICULTY_SELECT'
  | 'LEVEL_SELECT'
  | 'PLAYING'
  | 'LEVEL_COMPLETE'
  | 'GAME_OVER';

export type DifficultyMode = 'easy' | 'medium' | 'hard';

export type HintMode = 'full' | 'limited' | 'none';

export type ChargePolarity = 'COBALT' | 'VERMILION' | 'AMBER';

export type LevelDifficulty = 'Apprentice' | 'Master';

export interface DifficultyProfile {
  id: DifficultyMode;
  label: string;
  title: string;
  tierLabel: string;
  shortDescription: string;
  estimatedTime: string;
  levelCount: number;
  hintMode: HintMode;
  rulesSummary: {
    timer: string;
    gridAndObstacles: string;
    restrictions: string;
    hints: string;
  };
}

export interface LevelProgressRecord {
  levelId: number;
  completed: boolean;
  bestScore: number;
  bestCompletionSeconds: number;
  stars: number; // 0 to 3
  bestTimeRemaining: number;
  highestAchievement: string;
}

export interface PlayerProgressState {
  unlockedLevelIds: number[];
  levels: Record<number, LevelProgressRecord>;
}

export interface MultiDifficultyProgressState {
  selectedDifficulty: DifficultyMode;
  byDifficulty: Record<DifficultyMode, PlayerProgressState>;
}

export interface LevelCompletionSummary {
  difficulty: DifficultyMode;
  levelId: number;
  score: number;
  isNewBestScore: boolean;
  completionSeconds: number;
  isNewBestTime: boolean;
  stars: number;
  achievement: string;
  newlyUnlockedLevelId: number | null;
  breakdown: {
    baseScore: number;
    timeBonus: number;
    integrityBonus: number;
    efficiencyBonus: number;
    moveDeduction?: number;
    parMoves?: number;
  };
}

export interface GridPoint {
  x: number;
  y: number;
}

export interface ChargedNode {
  id: string;
  x: number;
  y: number;
  charge: ChargePolarity;
}

export interface MosaicStructure {
  x: number;
  y: number;
  label?: string;
}

export interface TargetZone {
  id: string;
  label: string;
  targetArea: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

export interface LevelConfig {
  id: number;
  title: string;
  subtitle: string;
  difficulty: LevelDifficulty;
  cols: number; // number of cells horizontally (vertices: 0..cols)
  rows: number; // number of cells vertically (vertices: 0..rows)
  timeLimitSeconds: number;
  maxFractures: number; // how many charge-arc violations trigger plaster shatter
  strictLoopChargeRule: boolean; // Level 2 rule: no two identical charges anywhere on the same closed loop
  dividerColumn?: number; // Split-lane masonry pier along x = dividerColumn
  zones: TargetZone[];
  chargedNodes: ChargedNode[];
  mosaicStructures: MosaicStructure[];
  guidanceSteps?: string[];
}

export interface ClosedTerritory {
  zoneId: string;
  vertices: GridPoint[];
  area: number;
  isExactMatch: boolean;
}

export type MoveViolationKind =
  | 'OUT_OF_BOUNDS'
  | 'SAME_POINT'
  | 'DIVIDER_CROSS'
  | 'MOSAIC_OBSTACLE'
  | 'RAIL_COLLISION'
  | 'CHARGE_ARC_STRAIGHT'
  | 'CHARGE_ARC_LOOP'
  | 'ZONE_MISMATCH'
  | 'ZERO_AREA';

export interface MoveValidationResult {
  valid: boolean;
  violationKind?: MoveViolationKind;
  reason?: string;
  conflictingNodes?: ChargedNode[];
  isChargeViolation?: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
}

export interface RippleEffect {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}
