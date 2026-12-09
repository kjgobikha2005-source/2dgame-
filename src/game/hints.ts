import { computePolygonArea, findZoneForPoint } from './geometry';
import {
  ClosedTerritory,
  DifficultyMode,
  GridPoint,
  LevelConfig,
  TargetZone,
} from './types';

export interface HintEntry {
  title: string;
  body: string;
}

export interface ContextualHintPayload {
  zoneLabel: string;
  targetArea: number;
  hints: HintEntry[];
  liveObservation: string | null;
}

const SINGLE_ZONE_HINTS: Record<DifficultyMode, Record<number, HintEntry[]>> = {
  easy: {
    1: [
      {
        title: 'Shape & Area Plan',
        body: 'Enclose 6.0 u² with a clean rectangle—for example, 3 cells wide by 2 cells tall (3 × 2 = 6.0 u²).',
      },
      {
        title: 'Opposite Charges Are Safe',
        body: 'This bay holds one Cobalt (+) and one Vermilion (−) node. Unlike identical charges, opposite charges can safely share the same rail.',
      },
      {
        title: 'Avoid the Corner Boss',
        body: 'The Corner Medallion at top-left (A1) is blocked stone. Anchor your rectangle starting at row 2 or column B.',
      },
    ],
  },
  medium: {
    1: [
      {
        title: 'Target Dimensions',
        body: 'A 3 × 2 rectangle equals 6.0 u² cleanly. Keep the loop compact so it never crosses existing rails.',
      },
      {
        title: 'Watch Aligned Polarity Pairs',
        body: 'Two Cobalt (+) nodes sit along row 2 (C2, E2) and two Vermilion (−) nodes sit along row 4 (C4, E4). Never draw one straight horizontal rail across both matching nodes.',
      },
      {
        title: 'Clean Bay Corridor',
        body: 'Try placing your top rail along row 1 (y = 0) starting past the A1 medallion, spanning 3 cells across and 2 cells down.',
      },
    ],
  },
  hard: {
    1: [
      {
        title: 'Crafting Half-Unit (.5) Areas',
        body: 'A target of 7.5 u² requires at least one slanted diagonal rail. A right triangle of width 1 and height 3 adds or subtracts 1.5 u².',
      },
      {
        title: 'Bypass the Central Medallion',
        body: 'The stone medallion at D3 blocks the center of the scaffold. Frame your 7.5 u² perimeter on the right half (columns E–H).',
      },
      {
        title: 'Strict Circuit Discipline',
        body: 'In Hard Mode, identical charges cannot appear anywhere on the same closed loop. Combine a 2 × 3 block (6.0 u²) with a 1 × 3 slanted side (+1.5 u²) while keeping polarity pairs separate.',
      },
    ],
  },
};

const MULTI_ZONE_HINTS: Record<
  DifficultyMode,
  Record<string, HintEntry[]>
> = {
  easy: {
    'west-bay': [
      {
        title: 'West Bay · 4.0 u² Square',
        body: 'West Bay fits neatly inside columns A–C. A simple 2 × 2 square gives the exact 4.0 u² target.',
      },
      {
        title: 'Dodge the Cobalt Row',
        body: 'Two Cobalt (+) nodes sit on row 3 (A3 and C3). Avoid running one straight horizontal rail across row 3, or place your square above or below it.',
      },
      {
        title: 'Clear the Pier Boss',
        body: 'The West Pier Boss blocks top-left (A1). Starting your 2 × 2 square one row lower keeps every corner on open brass pegs.',
      },
    ],
    'east-bay': [
      {
        title: 'East Bay · 6.0 u² Target',
        body: 'East Bay spans columns E–G. A 2-wide by 3-tall rectangle encloses the full 6.0 u² target.',
      },
      {
        title: 'Distinct Polarities',
        body: 'East Bay has one Cobalt (+), one Vermilion (−), and one Amber (⚡) node—none share a polarity, so no charge arcs can trigger here.',
      },
      {
        title: 'Mind the Top-Right Boss',
        body: 'The East Pier Boss blocks G1. Start your 2 × 3 rectangle from row 2 downward to seal East Bay safely.',
      },
    ],
  },
  medium: {
    'west-bay': [
      {
        title: 'West Bay · 6.0 u² & Strict Rule',
        body: 'Stage 2 enforces the Strict Circuit Rule: no two identically charged nodes may touch anywhere on the same closed loop.',
      },
      {
        title: 'Compact 2 × 3 Frame',
        body: 'A 2 × 3 rectangle inside columns A–C measures 6.0 u². Look for vertical corridors that dodge the corner bosses at A1 and D6.',
      },
      {
        title: 'Isolate the Vermilion Pair',
        body: 'Two Vermilion (−) nodes lie along column B (B2 and B5). Keep your horizontal spans clear of touching both.',
      },
    ],
    'east-bay': [
      {
        title: 'East Bay · Shaping 7.0 u²',
        body: 'An area of 7.0 u² inside a 3-column bay needs a slanted corner—combine a rectangle with a triangle or trapezoid.',
      },
      {
        title: 'Diagonal Area Math',
        body: 'Start by picturing a 2 × 3 rectangle (6.0 u²), then slant an outer corner outward by 1 cell across height 2 to gain +1.0 u².',
      },
      {
        title: 'Keep Circuit Charges Unique',
        body: 'Check the lower columns (F–I) where at most one Amber (⚡) or Vermilion (−) node sits along the boundary.',
      },
    ],
  },
  hard: {
    'west-bay': [
      {
        title: 'West Bay · 7.5 u² Geometry',
        body: 'You can reach 7.5 u² by forming a 2 × 3 rectangle (6.0 u²) and angling one side outward across a 1 × 3 span (+1.5 u²), or trimming 0.5 u² from an 8.0 u² shape.',
      },
      {
        title: 'Navigate the West Medallion',
        body: 'The medallion at B3 blocks the middle of column B. Route around its upper and right edges (columns B–D) to keep the loop unobstructed.',
      },
      {
        title: 'Strict Circuit Isolation',
        body: 'Watch the bottom rows where Amber (⚡) and Vermilion (−) cluster. Keep your circuit high along rows 1–4 to avoid duplicate charges.',
      },
    ],
    'east-bay': [
      {
        title: 'East Bay · 8.5 u² Target',
        body: '8.5 u² is just 0.5 u² shy of a 3 × 3 square (9.0 u²). Beveling a single 1 × 1 corner off a 3 × 3 grid shaves off exactly 0.5 u².',
      },
      {
        title: 'Route Around the East Medallion',
        body: 'The stone medallion at H3 blocks the center of East Bay—build your beveled 3 × 3 square toward the top-right columns (G–J, rows 1–4).',
      },
      {
        title: 'Check All Three Charges',
        body: 'With Strict Circuit active, trace your beveled perimeter carefully so it touches at most one Cobalt (+), one Vermilion (−), and one Amber (⚡).',
      },
    ],
  },
};

function selectActiveZone(
  level: LevelConfig,
  draftPath: GridPoint[],
  closedTerritories: ClosedTerritory[]
): TargetZone {
  if (draftPath.length > 0) {
    const active = findZoneForPoint(level, draftPath[0]);
    if (active) return active;
  }

  // Prefer any closed mismatched zone needing adjustment
  const mismatched = closedTerritories.find((ct) => !ct.isExactMatch);
  if (mismatched) {
    const z = level.zones.find((zone) => zone.id === mismatched.zoneId);
    if (z) return z;
  }

  // Otherwise pick the first unsealed zone
  const openZone = level.zones.find(
    (z) => !closedTerritories.some((ct) => ct.zoneId === z.id && ct.isExactMatch)
  );
  return openZone ?? level.zones[0];
}

/**
 * Generates contextual, progressive hints matched to the active difficulty,
 * level configuration, and current player drafting state without spoiling the full solution.
 */
export function getContextualHints(
  level: LevelConfig,
  difficulty: DifficultyMode,
  draftPath: GridPoint[],
  closedTerritories: ClosedTerritory[]
): ContextualHintPayload {
  const activeZone = selectActiveZone(level, draftPath, closedTerritories);

  let hints: HintEntry[] = [];
  if (level.zones.length === 1) {
    hints = SINGLE_ZONE_HINTS[difficulty]?.[level.id] ?? [
      {
        title: 'Target Territory Plan',
        body: `Draw a closed non-intersecting loop enclosing exactly ${activeZone.targetArea.toFixed(
          1
        )} u² without linking identical charges.`,
      },
    ];
  } else {
    hints = MULTI_ZONE_HINTS[difficulty]?.[activeZone.id] ?? [
      {
        title: `${activeZone.label} Plan`,
        body: `Enclose ${activeZone.targetArea.toFixed(1)} u² inside ${
          activeZone.label
        } without crossing the central pier.`,
      },
    ];
  }

  // Build live puzzle-state observation
  let liveObservation: string | null = null;
  const closedForZone = closedTerritories.find((ct) => ct.zoneId === activeZone.id);

  if (closedForZone && !closedForZone.isExactMatch) {
    const diff = closedForZone.area - activeZone.targetArea;
    if (diff > 0) {
      liveObservation = `${activeZone.label} is ${diff.toFixed(
        1
      )} u² too large (${closedForZone.area.toFixed(1)} vs ${activeZone.targetArea.toFixed(
        1
      )} u²). Clear it and trim a corner or pull one edge inward.`;
    } else {
      liveObservation = `${activeZone.label} is ${Math.abs(diff).toFixed(
        1
      )} u² too small (${closedForZone.area.toFixed(1)} vs ${activeZone.targetArea.toFixed(
        1
      )} u²). Clear it and expand an edge or add a diagonal corner.`;
    }
  } else if (draftPath.length >= 3) {
    const projected = computePolygonArea(draftPath);
    const diff = projected - activeZone.targetArea;
    if (Math.abs(diff) < 1e-6) {
      liveObservation = `Your current draft loop encloses ${activeZone.targetArea.toFixed(
        1
      )} u²—return to the green start peg to seal it.`;
    } else if (diff > 0) {
      liveObservation = `Your open draft currently spans ${projected.toFixed(
        1
      )} u² (${diff.toFixed(1)} u² over ${activeZone.targetArea.toFixed(
        1
      )} u²). Undo a corner or angle inward before closing.`;
    } else {
      liveObservation = `Your open draft spans ${projected.toFixed(
        1
      )} u² (${Math.abs(diff).toFixed(1)} u² under ${activeZone.targetArea.toFixed(
        1
      )} u²). Extend further before returning to the start peg.`;
    }
  } else if (draftPath.length > 0) {
    liveObservation = `Active draft started in ${activeZone.label} (${
      draftPath.length
    } peg${draftPath.length === 1 ? '' : 's'} placed). Connect at least 3 pegs before closing.`;
  }

  return {
    zoneLabel: activeZone.label,
    targetArea: activeZone.targetArea,
    hints,
    liveObservation,
  };
}
