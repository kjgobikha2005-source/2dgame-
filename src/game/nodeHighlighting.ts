import {
  getCollinearLatticePoints,
  pointsEqual,
  validateRailMove,
} from './geometry';
import {
  ChargedNode,
  ClosedTerritory,
  GridPoint,
  HintMode,
  LevelConfig,
  MoveValidationResult,
} from './types';

export function pointKey(pt: GridPoint): string {
  return `${pt.x},${pt.y}`;
}

export interface ConnectedNodeState {
  selectedKey: string | null;
  startKey: string | null;
  isCloseable: boolean;
  draftVertexKeys: Set<string>;
  draftRailKeys: Set<string>;
  closedExactKeys: Set<string>;
  closedMismatchKeys: Set<string>;
}

/**
 * Derives all connected, selected, start, and sealed node keys directly from
 * authoritative draftPath and closedTerritories state so Undo, Clear, Restart,
 * and Level changes always stay 100% consistent.
 */
export function computeConnectedNodeState(
  draftPath: GridPoint[],
  closedTerritories: ClosedTerritory[]
): ConnectedNodeState {
  const draftVertexKeys = new Set<string>();
  const draftRailKeys = new Set<string>();
  const closedExactKeys = new Set<string>();
  const closedMismatchKeys = new Set<string>();

  for (let i = 0; i < draftPath.length; i++) {
    const v = draftPath[i];
    const k = pointKey(v);
    draftVertexKeys.add(k);
    draftRailKeys.add(k);
    if (i < draftPath.length - 1) {
      const span = getCollinearLatticePoints(v, draftPath[i + 1]);
      for (const lp of span) {
        draftRailKeys.add(pointKey(lp));
      }
    }
  }

  for (const territory of closedTerritories) {
    const targetSet = territory.isExactMatch ? closedExactKeys : closedMismatchKeys;
    const verts = territory.vertices;
    for (let i = 0; i < verts.length; i++) {
      const v1 = verts[i];
      const v2 = verts[(i + 1) % verts.length];
      targetSet.add(pointKey(v1));
      const span = getCollinearLatticePoints(v1, v2);
      for (const lp of span) {
        targetSet.add(pointKey(lp));
      }
    }
  }

  return {
    selectedKey: draftPath.length > 0 ? pointKey(draftPath[draftPath.length - 1]) : null,
    startKey: draftPath.length > 0 ? pointKey(draftPath[0]) : null,
    isCloseable: draftPath.length >= 3,
    draftVertexKeys,
    draftRailKeys,
    closedExactKeys,
    closedMismatchKeys,
  };
}

export type TargetHighlightTone = 'valid' | 'close_ready' | 'invalid' | 'neutral';

export interface TargetHighlightEvaluation {
  tone: TargetHighlightTone;
  validation: MoveValidationResult | null;
  conflictingNodes: ChargedNode[];
  conflictingNodeIds: Set<string>;
}

/**
 * Evaluates live green/red connection highlight feedback for a hovered or keyboard-focused peg.
 * Respects Hard Mode ('none') by keeping unclicked pre-hover feedback neutral while still
 * allowing post-click feedback bursts to highlight valid/invalid outcomes.
 */
export function evaluateTargetHighlight(
  level: LevelConfig,
  draftPath: GridPoint[],
  closedTerritories: ClosedTerritory[],
  targetPt: GridPoint | null,
  hintMode: HintMode
): TargetHighlightEvaluation {
  if (!targetPt || hintMode === 'none') {
    return {
      tone: 'neutral',
      validation: null,
      conflictingNodes: [],
      conflictingNodeIds: new Set<string>(),
    };
  }

  const isCurrentSelected =
    draftPath.length > 0 && pointsEqual(targetPt, draftPath[draftPath.length - 1]);
  if (isCurrentSelected) {
    return {
      tone: 'neutral',
      validation: null,
      conflictingNodes: [],
      conflictingNodeIds: new Set<string>(),
    };
  }

  const validation = validateRailMove(level, draftPath, closedTerritories, targetPt);
  const conflictingNodes = validation.conflictingNodes ?? [];
  const conflictingNodeIds = new Set(conflictingNodes.map((n) => n.id));

  if (!validation.valid) {
    return {
      tone: 'invalid',
      validation,
      conflictingNodes,
      conflictingNodeIds,
    };
  }

  const isCloseReady = draftPath.length >= 3 && pointsEqual(targetPt, draftPath[0]);
  return {
    tone: isCloseReady ? 'close_ready' : 'valid',
    validation,
    conflictingNodes,
    conflictingNodeIds,
  };
}
