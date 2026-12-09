import { DifficultyMode, DifficultyProfile, LevelConfig } from './types';

export const DIFFICULTY_ORDER: DifficultyMode[] = ['easy', 'medium', 'hard'];

export const DIFFICULTY_PROFILES: Record<DifficultyMode, DifficultyProfile> = {
  easy: {
    id: 'easy',
    label: 'Easy',
    title: 'Easy Mode',
    tierLabel: 'Apprentice Tier · 1 / 3',
    shortDescription:
      'Beginner-friendly scaffold grids with generous lime-curing timers, fewer obstacles, and live apprentice guidance.',
    estimatedTime: '2 – 3 min',
    levelCount: 2,
    hintMode: 'full',
    rulesSummary: {
      timer: 'Extended timers (120s / 105s)',
      gridAndObstacles: 'Compact 5×4 & 6×4 grids · 1–2 mosaic bosses',
      restrictions: 'Straight-rail charge rule · 2–3 integrity seals',
      hints: 'Full Apprentice Guide & live area preview',
    },
  },
  medium: {
    id: 'medium',
    label: 'Medium',
    title: 'Medium Mode',
    tierLabel: 'Surveyor Tier · 2 / 3',
    shortDescription:
      'Balanced Renaissance dome puzzles with classic grids, standard curing timers, full polarity pairs, and limited hints.',
    estimatedTime: '3 – 5 min',
    levelCount: 2,
    hintMode: 'limited',
    rulesSummary: {
      timer: 'Balanced timers (90s / 75s)',
      gridAndObstacles: 'Classic 6×4 & 8×5 grids · 2–4 mosaic bosses',
      restrictions: 'Full circuit rule on Stage 2 · 1–2 integrity seals',
      hints: 'Limited hints · no auto-match spoilers',
    },
  },
  hard: {
    id: 'hard',
    label: 'Hard',
    title: 'Hard Mode',
    tierLabel: 'Grand Master Tier · 3 / 3',
    shortDescription:
      'Demanding architectural commissions with tight timers, expanded grids, fractional target areas, strict circuit rules, and zero hints.',
    estimatedTime: '5 – 7 min',
    levelCount: 2,
    hintMode: 'none',
    rulesSummary: {
      timer: 'Short timers (60s / 50s)',
      gridAndObstacles: 'Expanded 7×5 & 9×5 grids · 4–6 mosaic bosses',
      restrictions: 'Strict circuit charge rule · 1 integrity seal',
      hints: 'No automatic hints or live area spoilers',
    },
  },
};

const EASY_LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: "Apprentice's Oculus",
    subtitle: 'Beginner Scaffold · 5×4 Grid',
    difficulty: 'Apprentice',
    cols: 5,
    rows: 4,
    timeLimitSeconds: 120,
    maxFractures: 3,
    strictLoopChargeRule: false,
    zones: [
      {
        id: 'main-oculus',
        label: 'Central Dome Bay',
        targetArea: 6,
        minX: 0,
        maxX: 5,
        minY: 0,
        maxY: 4,
      },
    ],
    chargedNodes: [
      { id: 'e1-c1', x: 2, y: 1, charge: 'COBALT' },
      { id: 'e1-v1', x: 3, y: 3, charge: 'VERMILION' },
    ],
    mosaicStructures: [{ x: 0, y: 0, label: 'Corner Medallion' }],
    guidanceSteps: [
      'Click or press Enter on any open brass peg to anchor your planimeter.',
      'Extend rails across pegs. Watch the green preview fill—enclose 6.0 u² without crossing rails.',
      'Return to your green starting peg to seal the exact 6.0 u² plaster territory.',
    ],
  },
  {
    id: 2,
    title: 'Dual-Bay Lantern',
    subtitle: 'Split-Lane Practice · 6×4 Grid',
    difficulty: 'Apprentice',
    cols: 6,
    rows: 4,
    timeLimitSeconds: 105,
    maxFractures: 2,
    strictLoopChargeRule: false,
    dividerColumn: 3,
    zones: [
      {
        id: 'west-bay',
        label: 'West Bay',
        targetArea: 4,
        minX: 0,
        maxX: 2,
        minY: 0,
        maxY: 4,
      },
      {
        id: 'east-bay',
        label: 'East Bay',
        targetArea: 6,
        minX: 4,
        maxX: 6,
        minY: 0,
        maxY: 4,
      },
    ],
    chargedNodes: [
      { id: 'e2-wc1', x: 0, y: 2, charge: 'COBALT' },
      { id: 'e2-wc2', x: 2, y: 2, charge: 'COBALT' },
      { id: 'e2-wv1', x: 1, y: 1, charge: 'VERMILION' },
      { id: 'e2-ec1', x: 4, y: 2, charge: 'COBALT' },
      { id: 'e2-ev1', x: 6, y: 3, charge: 'VERMILION' },
      { id: 'e2-ea1', x: 5, y: 1, charge: 'AMBER' },
    ],
    mosaicStructures: [
      { x: 0, y: 0, label: 'West Pier Boss' },
      { x: 6, y: 0, label: 'East Pier Boss' },
    ],
    guidanceSteps: [
      'Draft West Bay (4.0 u²) and East Bay (6.0 u²) separately on either side of the central pier.',
      'Avoid linking two Cobalt (+) nodes along the same straight rail segment.',
      'Seal both bays before the 105s lime plaster curing timer runs out.',
    ],
  },
];

// Classic balanced Medium Mode levels
export const LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: "Apprentice's Oculus",
    subtitle: 'Surveyor Stage · 6×4 Grid',
    difficulty: 'Apprentice',
    cols: 6,
    rows: 4,
    timeLimitSeconds: 90,
    maxFractures: 2,
    strictLoopChargeRule: false,
    zones: [
      {
        id: 'main-oculus',
        label: 'Central Dome Bay',
        targetArea: 6,
        minX: 0,
        maxX: 6,
        minY: 0,
        maxY: 4,
      },
    ],
    chargedNodes: [
      { id: 'c1', x: 2, y: 1, charge: 'COBALT' },
      { id: 'c2', x: 4, y: 1, charge: 'COBALT' },
      { id: 'v1', x: 2, y: 3, charge: 'VERMILION' },
      { id: 'v2', x: 4, y: 3, charge: 'VERMILION' },
    ],
    mosaicStructures: [
      { x: 0, y: 0, label: 'Corner Medallion' },
      { x: 6, y: 4, label: 'Corner Medallion' },
    ],
  },
  {
    id: 2,
    title: 'Dual-Bay Lantern',
    subtitle: 'Split-Lane Challenge · 8×5 Grid',
    difficulty: 'Master',
    cols: 8,
    rows: 5,
    timeLimitSeconds: 75,
    maxFractures: 1,
    strictLoopChargeRule: true,
    dividerColumn: 4,
    zones: [
      {
        id: 'west-bay',
        label: 'West Bay',
        targetArea: 6,
        minX: 0,
        maxX: 3,
        minY: 0,
        maxY: 5,
      },
      {
        id: 'east-bay',
        label: 'East Bay',
        targetArea: 7,
        minX: 5,
        maxX: 8,
        minY: 0,
        maxY: 5,
      },
    ],
    chargedNodes: [
      { id: 'w-c1', x: 0, y: 2, charge: 'COBALT' },
      { id: 'w-c2', x: 3, y: 2, charge: 'COBALT' },
      { id: 'w-v1', x: 1, y: 1, charge: 'VERMILION' },
      { id: 'w-v2', x: 1, y: 4, charge: 'VERMILION' },
      { id: 'w-a1', x: 2, y: 0, charge: 'AMBER' },
      { id: 'w-a2', x: 1, y: 3, charge: 'AMBER' },
      { id: 'e-c1', x: 6, y: 1, charge: 'COBALT' },
      { id: 'e-c2', x: 7, y: 3, charge: 'COBALT' },
      { id: 'e-v1', x: 6, y: 3, charge: 'VERMILION' },
      { id: 'e-v2', x: 8, y: 2, charge: 'VERMILION' },
      { id: 'e-a1', x: 5, y: 4, charge: 'AMBER' },
      { id: 'e-a2', x: 7, y: 1, charge: 'AMBER' },
    ],
    mosaicStructures: [
      { x: 0, y: 0, label: 'West Pier Boss' },
      { x: 3, y: 5, label: 'West Pier Boss' },
      { x: 5, y: 0, label: 'East Pier Boss' },
      { x: 8, y: 5, label: 'East Pier Boss' },
    ],
  },
];

const HARD_LEVELS: LevelConfig[] = [
  {
    id: 1,
    title: "Apprentice's Oculus",
    subtitle: 'Grand Master Grid · 7×5 Strict',
    difficulty: 'Master',
    cols: 7,
    rows: 5,
    timeLimitSeconds: 60,
    maxFractures: 1,
    strictLoopChargeRule: true,
    zones: [
      {
        id: 'main-oculus',
        label: 'Central Dome Bay',
        targetArea: 7.5,
        minX: 0,
        maxX: 7,
        minY: 0,
        maxY: 5,
      },
    ],
    chargedNodes: [
      { id: 'h1-c1', x: 1, y: 1, charge: 'COBALT' },
      { id: 'h1-c2', x: 5, y: 1, charge: 'COBALT' },
      { id: 'h1-v1', x: 2, y: 4, charge: 'VERMILION' },
      { id: 'h1-v2', x: 6, y: 3, charge: 'VERMILION' },
      { id: 'h1-a1', x: 4, y: 4, charge: 'AMBER' },
      { id: 'h1-a2', x: 1, y: 3, charge: 'AMBER' },
    ],
    mosaicStructures: [
      { x: 0, y: 0, label: 'Northwest Boss' },
      { x: 7, y: 0, label: 'Northeast Boss' },
      { x: 0, y: 5, label: 'Southwest Boss' },
      { x: 3, y: 2, label: 'Central Medallion' },
    ],
  },
  {
    id: 2,
    title: 'Dual-Bay Lantern',
    subtitle: 'Grand Master Split-Lane · 9×5 Strict',
    difficulty: 'Master',
    cols: 9,
    rows: 5,
    timeLimitSeconds: 50,
    maxFractures: 1,
    strictLoopChargeRule: true,
    dividerColumn: 4,
    zones: [
      {
        id: 'west-bay',
        label: 'West Bay',
        targetArea: 7.5,
        minX: 0,
        maxX: 3,
        minY: 0,
        maxY: 5,
      },
      {
        id: 'east-bay',
        label: 'East Bay',
        targetArea: 8.5,
        minX: 5,
        maxX: 9,
        minY: 0,
        maxY: 5,
      },
    ],
    chargedNodes: [
      { id: 'h2-wc1', x: 0, y: 2, charge: 'COBALT' },
      { id: 'h2-wc2', x: 3, y: 4, charge: 'COBALT' },
      { id: 'h2-wv1', x: 1, y: 4, charge: 'VERMILION' },
      { id: 'h2-wv2', x: 2, y: 1, charge: 'VERMILION' },
      { id: 'h2-wa1', x: 0, y: 4, charge: 'AMBER' },
      { id: 'h2-wa2', x: 2, y: 3, charge: 'AMBER' },
      { id: 'h2-ec1', x: 5, y: 2, charge: 'COBALT' },
      { id: 'h2-ec2', x: 8, y: 1, charge: 'COBALT' },
      { id: 'h2-ev1', x: 6, y: 4, charge: 'VERMILION' },
      { id: 'h2-ev2', x: 9, y: 3, charge: 'VERMILION' },
      { id: 'h2-ea1', x: 6, y: 1, charge: 'AMBER' },
      { id: 'h2-ea2', x: 8, y: 4, charge: 'AMBER' },
    ],
    mosaicStructures: [
      { x: 0, y: 0, label: 'West Pier Boss' },
      { x: 3, y: 5, label: 'West Pier Boss' },
      { x: 1, y: 2, label: 'West Medallion' },
      { x: 5, y: 0, label: 'East Pier Boss' },
      { x: 9, y: 5, label: 'East Pier Boss' },
      { x: 7, y: 2, label: 'East Medallion' },
    ],
  },
];

export const LEVELS_BY_DIFFICULTY: Record<DifficultyMode, LevelConfig[]> = {
  easy: EASY_LEVELS,
  medium: LEVELS,
  hard: HARD_LEVELS,
};

export function getLevelsForDifficulty(difficulty: DifficultyMode): LevelConfig[] {
  return LEVELS_BY_DIFFICULTY[difficulty] ?? LEVELS;
}

export function getDifficultyProfile(difficulty: DifficultyMode): DifficultyProfile {
  return DIFFICULTY_PROFILES[difficulty] ?? DIFFICULTY_PROFILES.medium;
}
