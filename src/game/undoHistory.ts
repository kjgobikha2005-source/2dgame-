import { ClosedTerritory, GridPoint } from './types';

export type StatusTone = 'neutral' | 'success' | 'warning' | 'danger';

export interface UndoSnapshot {
  draftPath: GridPoint[];
  closedTerritories: ClosedTerritory[];
  movesCount: number;
  statusMessage: string;
  statusTone: StatusTone;
  playerPosition: GridPoint | null;
}

export function cloneGridPoints(points: GridPoint[]): GridPoint[] {
  return points.map((p) => ({ x: p.x, y: p.y }));
}

export function cloneClosedTerritories(
  territories: ClosedTerritory[]
): ClosedTerritory[] {
  return territories.map((t) => ({
    zoneId: t.zoneId,
    vertices: cloneGridPoints(t.vertices),
    area: t.area,
    isExactMatch: t.isExactMatch,
  }));
}

export function createUndoSnapshot(params: {
  draftPath: GridPoint[];
  closedTerritories: ClosedTerritory[];
  movesCount: number;
  statusMessage: string;
  statusTone: StatusTone;
  playerPosition?: GridPoint | null;
}): UndoSnapshot {
  const clonedDraft = cloneGridPoints(params.draftPath);
  const derivedPos =
    params.playerPosition !== undefined
      ? params.playerPosition
        ? { x: params.playerPosition.x, y: params.playerPosition.y }
        : null
      : clonedDraft.length > 0
        ? { ...clonedDraft[clonedDraft.length - 1] }
        : null;

  return {
    draftPath: clonedDraft,
    closedTerritories: cloneClosedTerritories(params.closedTerritories),
    movesCount: params.movesCount,
    statusMessage: params.statusMessage,
    statusTone: params.statusTone,
    playerPosition: derivedPos,
  };
}

export function pushUndoSnapshot(
  stack: UndoSnapshot[],
  snapshot: UndoSnapshot
): UndoSnapshot[] {
  return [...stack, snapshot];
}

export function popUndoSnapshot(
  stack: UndoSnapshot[]
): { previous: UndoSnapshot; remaining: UndoSnapshot[] } | null {
  if (stack.length === 0) return null;
  return {
    previous: stack[stack.length - 1],
    remaining: stack.slice(0, -1),
  };
}
