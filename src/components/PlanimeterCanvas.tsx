import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  computePolygonArea,
  computePolygonCentroid,
  findZoneForPoint,
  getCollinearLatticePoints,
  pointsEqual,
  validateRailMove,
} from '../game/geometry';
import {
  computeConnectedNodeState,
  evaluateTargetHighlight,
  pointKey,
  TargetHighlightTone,
} from '../game/nodeHighlighting';
import {
  ChargePolarity,
  ChargedNode,
  ClosedTerritory,
  GridPoint,
  HintMode,
  LevelConfig,
  MoveValidationResult,
  Particle,
  RippleEffect,
} from '../game/types';

interface PlanimeterCanvasProps {
  level: LevelConfig;
  attemptId?: number;
  hintMode?: HintMode;
  draftPath: GridPoint[];
  closedTerritories: ClosedTerritory[];
  remainingTime: number;
  isPlaying: boolean;
  onAttemptPoint: (pt: GridPoint, isExplicitCommit: boolean) => MoveValidationResult;
  onUndoLastSegment: () => void;
  onRedoLastMove: () => void;
  onClearDraft: () => void;
  onRestartLevel: () => void;
  onTogglePause: () => void;
  onClearZone: (zoneId: string) => void;
  lastFeedback: {
    id: number;
    kind:
      | 'connect'
      | 'close_exact'
      | 'close_mismatch'
      | 'violation'
      | 'charge_arc'
      | 'undo'
      | 'redo';
    point?: GridPoint;
    undonePoint?: GridPoint;
    message?: string;
    conflictingNodes?: ChargedNode[];
  } | null;
}

interface GridMetrics {
  width: number;
  height: number;
  dpr: number;
  cellSize: number;
  originX: number;
  originY: number;
}

interface SegmentAnim {
  from: GridPoint;
  to: GridPoint;
  startTime: number;
  duration: number;
}

interface CanvasToast {
  kind: 'close_exact' | 'close_mismatch' | 'violation' | 'charge_arc' | 'undo' | 'redo';
  text: string;
  until: number;
}

const CHARGE_STYLES: Record<
  ChargePolarity,
  {
    fillLight: string;
    fillDark: string;
    stroke: string;
    glowInner: string;
    glowMid: string;
    glowOuter: string;
    symbol: string;
    label: string;
  }
> = {
  COBALT: {
    fillLight: '#60A5FA',
    fillDark: '#1D4ED8',
    stroke: '#DBEAFE',
    glowInner: 'rgba(96, 165, 250, 0.72)',
    glowMid: 'rgba(59, 130, 246, 0.34)',
    glowOuter: 'rgba(37, 99, 235, 0)',
    symbol: '+',
    label: 'Positive (+)',
  },
  VERMILION: {
    fillLight: '#F87171',
    fillDark: '#B91C1C',
    stroke: '#FEE2E2',
    glowInner: 'rgba(248, 113, 113, 0.72)',
    glowMid: 'rgba(239, 68, 68, 0.34)',
    glowOuter: 'rgba(220, 38, 38, 0)',
    symbol: '−',
    label: 'Negative (−)',
  },
  AMBER: {
    fillLight: '#FBBF24',
    fillDark: '#B45309',
    stroke: '#FEF3C7',
    glowInner: 'rgba(251, 191, 36, 0.65)',
    glowMid: 'rgba(245, 158, 11, 0.3)',
    glowOuter: 'rgba(217, 119, 6, 0)',
    symbol: '⚡',
    label: 'Amber (⚡)',
  },
};

function findInitialCursorPoint(level: LevelConfig): GridPoint {
  const firstZone = level.zones[0];
  const minX = firstZone ? firstZone.minX : 0;
  const maxX = firstZone ? firstZone.maxX : level.cols;
  const minY = firstZone ? firstZone.minY : 0;
  const maxY = firstZone ? firstZone.maxY : level.rows;

  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (level.dividerColumn !== undefined && x === level.dividerColumn) continue;
      if (level.mosaicStructures.some((m) => m.x === x && m.y === y)) continue;
      if (!level.chargedNodes.some((n) => n.x === x && n.y === y)) {
        return { x, y };
      }
    }
  }
  return { x: minX, y: minY };
}

function getColumnLetter(col: number): string {
  return String.fromCharCode(65 + (col % 26));
}

export const PlanimeterCanvas: React.FC<PlanimeterCanvasProps> = ({
  level,
  attemptId = 0,
  hintMode = 'limited',
  draftPath,
  closedTerritories,
  remainingTime,
  isPlaying,
  onAttemptPoint,
  onUndoLastSegment,
  onRedoLastMove,
  onClearDraft,
  onRestartLevel,
  onTogglePause,
  onClearZone,
  lastFeedback,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const staticCacheKeyRef = useRef<string>('');

  const metricsRef = useRef<GridMetrics>({
    width: 800,
    height: 520,
    dpr: 1,
    cellSize: 80,
    originX: 120,
    originY: 80,
  });

  // High-frequency interaction state kept in refs to avoid unnecessary React re-renders
  const hoveredPointRef = useRef<GridPoint | null>(null);
  const hoveredClearZoneRef = useRef<string | null>(null);
  const pointerPosRef = useRef<{ x: number; y: number } | null>(null);
  const activeTouchPointRef = useRef<{ pt: GridPoint; until: number } | null>(null);
  const cursorPointRef = useRef<GridPoint>(findInitialCursorPoint(level));
  const keyboardActiveRef = useRef<boolean>(false);
  const isDraggingRef = useRef<boolean>(false);
  const lastDragPointRef = useRef<GridPoint | null>(null);
  const isFocusedRef = useRef<boolean>(false);

  // Subtle screen-reader announcement without per-pixel re-renders
  const [srAnnouncement, setSrAnnouncement] = useState<string>('');

  // Visual animation state refs
  const particlesRef = useRef<Particle[]>([]);
  const ripplesRef = useRef<RippleEffect[]>([]);
  const flashConflictRef = useRef<{ nodes: ChargedNode[]; until: number } | null>(null);
  const nodeFeedbackFlashRef = useRef<
    Map<string, { kind: 'valid' | 'invalid'; until: number }>
  >(new Map());
  const toastRef = useRef<CanvasToast | null>(null);
  const nodeScalesRef = useRef<Map<string, number>>(new Map());
  const prevDraftLenRef = useRef<number>(0);
  const segmentAnimsRef = useRef<Map<number, SegmentAnim>>(new Map());
  const undoRetractAnimRef = useRef<SegmentAnim | null>(null);
  const territoryAnimRef = useRef<Map<string, number>>(new Map());
  const reducedMotionRef = useRef<boolean>(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const sync = () => {
      reducedMotionRef.current = Boolean(mq?.matches);
    };
    sync();
    mq?.addEventListener?.('change', sync);
    return () => mq?.removeEventListener?.('change', sync);
  }, []);

  const gridToScreen = useCallback((pt: { x: number; y: number }, m: GridMetrics) => {
    return {
      sx: m.originX + pt.x * m.cellSize,
      sy: m.originY + pt.y * m.cellSize,
    };
  }, []);

  const getCanvasPoint = useCallback((clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    return {
      px: clientX - rect.left,
      py: clientY - rect.top,
    };
  }, []);

  const screenToGrid = useCallback(
    (clientX: number, clientY: number, pointerType?: string): GridPoint | null => {
      const pos = getCanvasPoint(clientX, clientY);
      if (!pos) return null;
      const m = metricsRef.current;

      const gx = Math.round((pos.px - m.originX) / m.cellSize);
      const gy = Math.round((pos.py - m.originY) / m.cellSize);

      if (gx < 0 || gx > level.cols || gy < 0 || gy > level.rows) {
        return null;
      }

      const { sx, sy } = gridToScreen({ x: gx, y: gy }, m);
      const dist = Math.hypot(pos.px - sx, pos.py - sy);
      // Generous responsive hit radius (at least ~22px half-width for touch accessibility)
      const factor = pointerType === 'touch' ? 0.49 : 0.46;
      const snapRadius = Math.max(Math.min(24, m.cellSize * 0.49), m.cellSize * factor);
      if (dist <= snapRadius) {
        return { x: gx, y: gy };
      }
      return null;
    },
    [getCanvasPoint, gridToScreen, level.cols, level.rows]
  );

  const findHoveredMismatchedBadge = useCallback(
    (px: number, py: number, territories: ClosedTerritory[]): string | null => {
      const m = metricsRef.current;
      for (const ct of territories) {
        if (!ct.isExactMatch && ct.vertices.length >= 3) {
          const c = computePolygonCentroid(ct.vertices);
          const { sx, sy } = gridToScreen(c, m);
          if (Math.abs(px - sx) <= 68 && Math.abs(py - sy) <= 20) {
            return ct.zoneId;
          }
        }
      }
      return null;
    },
    [gridToScreen]
  );

  // Track newly added draft rail segments and keep animations consistent on Undo/Reopen/Clear
  useEffect(() => {
    const prevLen = prevDraftLenRef.current;
    const nextLen = draftPath.length;
    const now = performance.now();

    if (nextLen === 0) {
      segmentAnimsRef.current.clear();
    } else if (nextLen === prevLen + 1 && nextLen >= 2) {
      const idx = nextLen - 2;
      segmentAnimsRef.current.set(idx, {
        from: draftPath[idx],
        to: draftPath[idx + 1],
        startTime: now,
        duration: reducedMotionRef.current ? 1 : 145,
      });
      nodeFeedbackFlashRef.current.set(pointKey(draftPath[nextLen - 1]), {
        kind: 'valid',
        until: now + (reducedMotionRef.current ? 120 : 340),
      });
    } else if (nextLen - prevLen > 1) {
      // Reopened a previously closed territory via Undo: clear partial segment anims cleanly
      segmentAnimsRef.current.clear();
    } else if (nextLen < prevLen) {
      for (const key of segmentAnimsRef.current.keys()) {
        if (key >= nextLen - 1) {
          segmentAnimsRef.current.delete(key);
        }
      }
      // Remove stale valid-flash highlights for undone points
      const activeSet = new Set(draftPath.map(pointKey));
      for (const [k, v] of nodeFeedbackFlashRef.current.entries()) {
        if (v.kind === 'valid' && !activeSet.has(k)) {
          nodeFeedbackFlashRef.current.delete(k);
        }
      }
    }

    prevDraftLenRef.current = nextLen;
  }, [draftPath]);

  // Track newly sealed closed territories for subtle fade-in
  useEffect(() => {
    const now = performance.now();
    const activeIds = new Set(closedTerritories.map((ct) => ct.zoneId));
    for (const key of territoryAnimRef.current.keys()) {
      if (!activeIds.has(key)) {
        territoryAnimRef.current.delete(key);
      }
    }
    for (const ct of closedTerritories) {
      if (!territoryAnimRef.current.has(ct.zoneId)) {
        territoryAnimRef.current.set(ct.zoneId, now);
      }
    }
  }, [closedTerritories]);

  // Trigger visual particles, ripples, node flashes, conflict lightning, and in-canvas toast on feedback
  useEffect(() => {
    if (!lastFeedback) {
      flashConflictRef.current = null;
      toastRef.current = null;
      undoRetractAnimRef.current = null;
      nodeFeedbackFlashRef.current.clear();
      return;
    }
    const m = metricsRef.current;
    const now = performance.now();
    const pt = lastFeedback.point;

    if (lastFeedback.kind === 'undo') {
      const targetPos = lastFeedback.point ?? lastFeedback.undonePoint;
      if (targetPos) {
        cursorPointRef.current = { x: targetPos.x, y: targetPos.y };
      }

      if (
        lastFeedback.undonePoint &&
        lastFeedback.point &&
        !pointsEqual(lastFeedback.undonePoint, lastFeedback.point) &&
        !reducedMotionRef.current
      ) {
        undoRetractAnimRef.current = {
          from: lastFeedback.undonePoint,
          to: lastFeedback.point,
          startTime: now,
          duration: 190,
        };
      } else {
        undoRetractAnimRef.current = null;
      }

      const rippleOrigin = lastFeedback.undonePoint ?? lastFeedback.point;
      if (rippleOrigin) {
        const { sx, sy } = gridToScreen(rippleOrigin, m);
        ripplesRef.current.push({
          x: sx,
          y: sy,
          radius: 5,
          maxRadius: m.cellSize * 0.65,
          life: 0.36,
          maxLife: 0.36,
          color: '#EAB85D',
        });
      }

      if (lastFeedback.point) {
        nodeFeedbackFlashRef.current.set(pointKey(lastFeedback.point), {
          kind: 'valid',
          until: now + (reducedMotionRef.current ? 120 : 280),
        });
      }

      toastRef.current = {
        kind: 'undo',
        text: lastFeedback.message || 'Previous move undone',
        until: now + 1150,
      };
      return;
    }

    if (lastFeedback.kind === 'redo') {
      undoRetractAnimRef.current = null;
      const targetPos = lastFeedback.point ?? lastFeedback.undonePoint;
      if (targetPos) {
        cursorPointRef.current = { x: targetPos.x, y: targetPos.y };
        const { sx, sy } = gridToScreen(targetPos, m);
        ripplesRef.current.push({
          x: sx,
          y: sy,
          radius: 5,
          maxRadius: m.cellSize * 0.72,
          life: 0.4,
          maxLife: 0.4,
          color: '#34D399',
        });
        nodeFeedbackFlashRef.current.set(pointKey(targetPos), {
          kind: 'valid',
          until: now + (reducedMotionRef.current ? 120 : 320),
        });
      }

      toastRef.current = {
        kind: 'redo',
        text: lastFeedback.message || 'Move restored',
        until: now + 1150,
      };
      return;
    }

    if (pt) {
      const { sx, sy } = gridToScreen(pt, m);
      let color = '#D4A34A';
      let count = reducedMotionRef.current ? 0 : 10;
      if (lastFeedback.kind === 'close_exact') {
        color = '#2FA37C';
        count = reducedMotionRef.current ? 0 : 24;
        nodeFeedbackFlashRef.current.set(pointKey(pt), { kind: 'valid', until: now + 450 });
      } else if (lastFeedback.kind === 'connect') {
        color = '#34D399';
        count = reducedMotionRef.current ? 0 : 10;
        nodeFeedbackFlashRef.current.set(pointKey(pt), { kind: 'valid', until: now + 320 });
      } else if (lastFeedback.kind === 'close_mismatch') {
        color = '#F59E0B';
        count = reducedMotionRef.current ? 0 : 14;
      } else if (lastFeedback.kind === 'charge_arc' || lastFeedback.kind === 'violation') {
        color = '#EF4444';
        count = reducedMotionRef.current ? 0 : 18;
        nodeFeedbackFlashRef.current.set(pointKey(pt), { kind: 'invalid', until: now + 750 });
      }

      ripplesRef.current.push({
        x: sx,
        y: sy,
        radius: 6,
        maxRadius:
          lastFeedback.kind === 'close_exact' ? m.cellSize * 1.15 : m.cellSize * 0.72,
        life: 0.45,
        maxLife: 0.45,
        color,
      });

      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
        const speed = 55 + Math.random() * 110;
        particlesRef.current.push({
          x: sx,
          y: sy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0.38 + Math.random() * 0.24,
          maxLife: 0.62,
          color,
          size: 2 + Math.random() * 2.4,
        });
      }
    }

    if (lastFeedback.conflictingNodes && lastFeedback.conflictingNodes.length > 0) {
      flashConflictRef.current = {
        nodes: lastFeedback.conflictingNodes,
        until: now + 1200,
      };
      for (const cn of lastFeedback.conflictingNodes) {
        nodeFeedbackFlashRef.current.set(pointKey(cn), { kind: 'invalid', until: now + 1200 });
      }
    }

    if (lastFeedback.kind !== 'connect') {
      const fallbackText =
        lastFeedback.kind === 'close_exact'
          ? 'Exact Target Territory Sealed'
          : lastFeedback.kind === 'close_mismatch'
            ? 'Area Mismatch — Tap Center Label or Undo to Adjust'
            : lastFeedback.kind === 'charge_arc'
              ? 'Charge Arc Warning: Identical Charges on Rail'
              : 'Invalid Rail Move';
      toastRef.current = {
        kind: lastFeedback.kind,
        text: lastFeedback.message || fallbackText,
        until: now + (lastFeedback.kind === 'charge_arc' ? 2500 : 2000),
      };
    }
  }, [lastFeedback, gridToScreen]);

  // Reset all visual & highlight refs cleanly when level or attemptId changes (including Restart)
  useEffect(() => {
    cursorPointRef.current = findInitialCursorPoint(level);
    hoveredPointRef.current = null;
    hoveredClearZoneRef.current = null;
    pointerPosRef.current = null;
    activeTouchPointRef.current = null;
    keyboardActiveRef.current = false;
    isDraggingRef.current = false;
    lastDragPointRef.current = null;
    prevDraftLenRef.current = 0;
    particlesRef.current = [];
    ripplesRef.current = [];
    segmentAnimsRef.current.clear();
    undoRetractAnimRef.current = null;
    territoryAnimRef.current.clear();
    nodeScalesRef.current.clear();
    nodeFeedbackFlashRef.current.clear();
    flashConflictRef.current = null;
    toastRef.current = null;
    staticCacheKeyRef.current = '';
  }, [level, attemptId]);

  // Clear active drag/hover state immediately whenever gameplay pauses or stops
  useEffect(() => {
    if (!isPlaying) {
      isDraggingRef.current = false;
      hoveredPointRef.current = null;
      hoveredClearZoneRef.current = null;
      pointerPosRef.current = null;
      activeTouchPointRef.current = null;
      lastDragPointRef.current = null;
      if (canvasRef.current) {
        canvasRef.current.style.cursor = 'default';
      }
    }
  }, [isPlaying]);

  // Keyboard navigation & shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept typing if an input/range/button is actively being operated except global shortcuts
      const targetEl = e.target as HTMLElement | null;
      const isTextOrRange =
        targetEl?.tagName === 'INPUT' || targetEl?.tagName === 'TEXTAREA';

      const key = e.key;

      if (key === 'Escape' || key === 'p' || key === 'P') {
        e.preventDefault();
        onTogglePause();
        return;
      }

      if (!isPlaying || isTextOrRange) {
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Enter'].includes(key)) {
        // Allow Enter/Space on non-canvas focused buttons to trigger those buttons naturally
        if (
          (key === 'Enter' || key === ' ') &&
          targetEl &&
          targetEl !== canvasRef.current &&
          targetEl.closest('button')
        ) {
          return;
        }
        e.preventDefault();
      }

      if (key === 'r' || key === 'R') {
        onRestartLevel();
        return;
      }
      if (
        key === 'y' ||
        key === 'Y' ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'z' || key === 'Z'))
      ) {
        e.preventDefault();
        onRedoLastMove();
        return;
      }
      if (key === 'z' || key === 'Z' || key === 'Backspace') {
        onUndoLastSegment();
        return;
      }
      if (key === 'c' || key === 'C') {
        onClearDraft();
        return;
      }

      let dx = 0;
      let dy = 0;
      if (key === 'ArrowLeft' || key === 'a' || key === 'A') dx = -1;
      if (key === 'ArrowRight' || key === 'd' || key === 'D') dx = 1;
      if (key === 'ArrowUp' || key === 'w' || key === 'W') dy = -1;
      if (key === 'ArrowDown' || key === 's' || key === 'S') dy = 1;

      if (dx !== 0 || dy !== 0) {
        keyboardActiveRef.current = true;
        const prev = cursorPointRef.current;
        let nx = Math.max(0, Math.min(level.cols, prev.x + dx));
        const ny = Math.max(0, Math.min(level.rows, prev.y + dy));
        if (level.dividerColumn !== undefined && nx === level.dividerColumn) {
          nx = Math.max(0, Math.min(level.cols, nx + dx));
        }
        const nextPt = { x: nx, y: ny };
        cursorPointRef.current = nextPt;

        const node = level.chargedNodes.find((n) => n.x === nx && n.y === ny);
        const mosaic = level.mosaicStructures.some((m) => m.x === nx && m.y === ny);
        const desc = mosaic
          ? 'Blocked Mosaic Boss'
          : node
            ? CHARGE_STYLES[node.charge].label
            : 'Brass Peg';
        setSrAnnouncement(`Peg ${getColumnLetter(nx)}${ny + 1}: ${desc}`);
        return;
      }

      if (key === 'Enter' || key === ' ') {
        keyboardActiveRef.current = true;
        onAttemptPoint(cursorPointRef.current, true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    isPlaying,
    level.cols,
    level.rows,
    level.dividerColumn,
    level.chargedNodes,
    level.mosaicStructures,
    onAttemptPoint,
    onUndoLastSegment,
    onRedoLastMove,
    onClearDraft,
    onRestartLevel,
    onTogglePause,
  ]);

  // Mouse / Touch / Pen Pointer Handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlaying) return;
    if (e.button === 2) {
      e.preventDefault();
      onUndoLastSegment();
      return;
    }

    const pos = getCanvasPoint(e.clientX, e.clientY);
    if (pos) {
      pointerPosRef.current = { x: pos.px, y: pos.py };
    }

    const pt = screenToGrid(e.clientX, e.clientY, e.pointerType);
    if (!pt) {
      if (pos) {
        const clearZoneId = findHoveredMismatchedBadge(pos.px, pos.py, closedTerritories);
        if (clearZoneId) {
          onClearZone(clearZoneId);
          return;
        }
      }
      return;
    }

    keyboardActiveRef.current = false;
    hoveredPointRef.current = pt;
    cursorPointRef.current = pt;
    if (e.pointerType === 'touch') {
      activeTouchPointRef.current = { pt, until: performance.now() + 280 };
    }

    // Clicking/tapping the current active endpoint (with >=2 points) cleanly undoes the last rail
    if (draftPath.length >= 2 && pointsEqual(pt, draftPath[draftPath.length - 1])) {
      onUndoLastSegment();
      return;
    }

    const res = onAttemptPoint(pt, true);
    if (res.valid) {
      isDraggingRef.current = true;
      lastDragPointRef.current = pt;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore pointer capture restriction in synthetic environments
      }
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isPlaying) return;

    const pos = getCanvasPoint(e.clientX, e.clientY);
    pointerPosRef.current = pos ? { x: pos.px, y: pos.py } : null;

    const pt = screenToGrid(e.clientX, e.clientY, e.pointerType);
    hoveredPointRef.current = pt;

    if (pt) {
      keyboardActiveRef.current = false;
      hoveredClearZoneRef.current = null;
      if (e.pointerType === 'touch' && isDraggingRef.current) {
        activeTouchPointRef.current = { pt, until: performance.now() + 220 };
      }
      if (canvasRef.current) {
        canvasRef.current.style.cursor = 'pointer';
      }
    } else if (pos) {
      const clearZone = findHoveredMismatchedBadge(pos.px, pos.py, closedTerritories);
      hoveredClearZoneRef.current = clearZone;
      if (canvasRef.current) {
        canvasRef.current.style.cursor = clearZone ? 'pointer' : 'crosshair';
      }
    }

    if (isDraggingRef.current && pt) {
      if (lastDragPointRef.current && pointsEqual(pt, lastDragPointRef.current)) {
        return;
      }
      // During drag, commit valid rail extensions or close back to start cleanly
      if (draftPath.length > 0) {
        const previewCheck = validateRailMove(level, draftPath, closedTerritories, pt);
        if (previewCheck.valid) {
          onAttemptPoint(pt, false);
          lastDragPointRef.current = pt;
        }
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === 'touch') {
      hoveredPointRef.current = null;
      pointerPosRef.current = null;
    }
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      lastDragPointRef.current = null;
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
    }
  };

  const latestStateRef = useRef({
    level,
    hintMode,
    draftPath,
    closedTerritories,
    remainingTime,
    isPlaying,
  });
  latestStateRef.current = {
    level,
    hintMode,
    draftPath,
    closedTerritories,
    remainingTime,
    isPlaying,
  };

  // Dedicated ResizeObserver effect (schedules backing-store resize via RAF to avoid ResizeObserver loops)
  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let resizeRaf = 0;

    const updateCanvasSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(280, Math.floor(rect.width));
      const h = Math.max(280, Math.floor(rect.height));

      const targetW = w * dpr;
      const targetH = h * dpr;
      if (canvas.width !== targetW) canvas.width = targetW;
      if (canvas.height !== targetH) canvas.height = targetH;

      const isCompact = w < 540;
      const padX = isCompact ? Math.max(24, w * 0.065) : Math.max(52, w * 0.08);
      const padTop = isCompact
        ? level.zones.length > 1
          ? 52
          : 44
        : level.zones.length > 1
          ? 66
          : 54;
      const padBottom = isCompact ? 36 : 48;
      const availW = Math.max(120, w - padX * 2);
      const availH = Math.max(120, h - padTop - padBottom);
      const cellSize = Math.max(
        24,
        Math.floor(Math.min(availW / level.cols, availH / level.rows))
      );
      const gridW = cellSize * level.cols;
      const gridH = cellSize * level.rows;

      metricsRef.current = {
        width: w,
        height: h,
        dpr,
        cellSize,
        originX: Math.round((w - gridW) / 2),
        originY: Math.round(padTop + (availH - gridH) / 2),
      };
      staticCacheKeyRef.current = '';
    };

    updateCanvasSize();
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(resizeRaf);
      resizeRaf = requestAnimationFrame(updateCanvasSize);
    });
    observer.observe(container);

    return () => {
      cancelAnimationFrame(resizeRaf);
      observer.disconnect();
    };
  }, [level.cols, level.rows, level.zones.length]);

  // Main 60fps Canvas Render Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rafId = 0;
    let prevTime = performance.now();

    const ensureStaticLayer = (m: GridMetrics, lvl: LevelConfig): HTMLCanvasElement | null => {
      const key = `${m.width}x${m.height}@${m.dpr}:${lvl.id}:${lvl.cols}x${lvl.rows}:${lvl.zones
        .map((z) => z.id)
        .join(',')}`;
      if (staticCacheKeyRef.current === key && staticCanvasRef.current) {
        return staticCanvasRef.current;
      }

      if (!staticCanvasRef.current) {
        staticCanvasRef.current = document.createElement('canvas');
      }
      const off = staticCanvasRef.current;
      const targetW = Math.max(1, Math.round(m.width * m.dpr));
      const targetH = Math.max(1, Math.round(m.height * m.dpr));
      if (off.width !== targetW) off.width = targetW;
      if (off.height !== targetH) off.height = targetH;

      const sctx = off.getContext('2d');
      if (!sctx) return null;

      sctx.save();
      sctx.scale(m.dpr, m.dpr);

      // 1. Renaissance Dome Oculus & Coffered Vault Backdrop
      const cx = m.width * 0.5;
      const cy = m.height * 0.48;
      const bgGrad = sctx.createRadialGradient(
        cx,
        cy,
        m.cellSize * 0.45,
        cx,
        cy,
        Math.max(m.width, m.height) * 0.78
      );
      bgGrad.addColorStop(0, '#2B231C');
      bgGrad.addColorStop(0.5, '#1B1714');
      bgGrad.addColorStop(1, '#110E0C');
      sctx.fillStyle = bgGrad;
      sctx.fillRect(0, 0, m.width, m.height);

      // Concentric coffer rings & 16 radial vault ribs
      const maxR = Math.hypot(m.width, m.height) * 0.58;
      sctx.save();
      sctx.strokeStyle = 'rgba(212, 163, 74, 0.065)';
      sctx.lineWidth = 1;
      for (let r = m.cellSize * 1.1; r < maxR; r += m.cellSize * 1.1) {
        sctx.beginPath();
        sctx.arc(cx, cy, r, 0, Math.PI * 2);
        sctx.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const a = (Math.PI * 2 * i) / 16;
        sctx.beginPath();
        sctx.moveTo(cx + Math.cos(a) * m.cellSize * 0.6, cy + Math.sin(a) * m.cellSize * 0.6);
        sctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
        sctx.stroke();
      }
      sctx.restore();

      // 2. Architectural Scaffold Bay Panels & Grid Beams
      const pad = Math.min(20, Math.max(12, m.cellSize * 0.25));
      for (const zone of lvl.zones) {
        const tl = gridToScreen({ x: zone.minX, y: zone.minY }, m);
        const br = gridToScreen({ x: zone.maxX, y: zone.maxY }, m);
        const rx = tl.sx - pad;
        const ry = tl.sy - pad;
        const rw = br.sx - tl.sx + pad * 2;
        const rh = br.sy - tl.sy + pad * 2;

        // Warm limestone/plaster bed fill
        const bayGrad = sctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        bayGrad.addColorStop(0, 'rgba(244, 237, 226, 0.055)');
        bayGrad.addColorStop(0.5, 'rgba(229, 217, 198, 0.032)');
        bayGrad.addColorStop(1, 'rgba(212, 163, 74, 0.045)');

        sctx.save();
        sctx.beginPath();
        sctx.roundRect(rx, ry, rw, rh, 12);
        sctx.fillStyle = bayGrad;
        sctx.fill();

        // Outer bronze frame stroke
        const frameGrad = sctx.createLinearGradient(rx, ry, rx + rw, ry + rh);
        frameGrad.addColorStop(0, 'rgba(234, 184, 93, 0.42)');
        frameGrad.addColorStop(0.5, 'rgba(156, 122, 84, 0.24)');
        frameGrad.addColorStop(1, 'rgba(234, 184, 93, 0.42)');
        sctx.lineWidth = 1.5;
        sctx.strokeStyle = frameGrad;
        sctx.stroke();

        // Subtle inner bevel hairline
        sctx.beginPath();
        sctx.roundRect(rx + 4, ry + 4, rw - 8, rh - 8, 9);
        sctx.lineWidth = 0.75;
        sctx.strokeStyle = 'rgba(253, 230, 138, 0.08)';
        sctx.stroke();

        // Corner brass rosettes
        const corners = [
          [rx + 7, ry + 7],
          [rx + rw - 7, ry + 7],
          [rx + rw - 7, ry + rh - 7],
          [rx + 7, ry + rh - 7],
        ];
        for (const [bx, by] of corners) {
          sctx.beginPath();
          sctx.arc(bx, by, 2.2, 0, Math.PI * 2);
          sctx.fillStyle = 'rgba(234, 184, 93, 0.45)';
          sctx.fill();
        }

        // Grid Beams
        sctx.strokeStyle = 'rgba(229, 217, 198, 0.17)';
        sctx.lineWidth = 1;
        for (let gx = zone.minX; gx <= zone.maxX; gx++) {
          const top = gridToScreen({ x: gx, y: zone.minY }, m);
          const bot = gridToScreen({ x: gx, y: zone.maxY }, m);
          sctx.beginPath();
          sctx.moveTo(top.sx, top.sy);
          sctx.lineTo(bot.sx, bot.sy);
          sctx.stroke();
        }
        for (let gy = zone.minY; gy <= zone.maxY; gy++) {
          const left = gridToScreen({ x: zone.minX, y: gy }, m);
          const right = gridToScreen({ x: zone.maxX, y: gy }, m);
          sctx.beginPath();
          sctx.moveTo(left.sx, left.sy);
          sctx.lineTo(right.sx, right.sy);
          sctx.stroke();
        }

        // Subtle bronze unit-square center diamond ticks
        sctx.fillStyle = 'rgba(212, 163, 74, 0.13)';
        for (let gx = zone.minX; gx < zone.maxX; gx++) {
          for (let gy = zone.minY; gy < zone.maxY; gy++) {
            const center = gridToScreen({ x: gx + 0.5, y: gy + 0.5 }, m);
            sctx.beginPath();
            sctx.moveTo(center.sx, center.sy - 2.5);
            sctx.lineTo(center.sx + 2.5, center.sy);
            sctx.lineTo(center.sx, center.sy + 2.5);
            sctx.lineTo(center.sx - 2.5, center.sy);
            sctx.closePath();
            sctx.fill();
          }
        }

        // Recessed brass socket collars at every lattice peg
        for (let gx = zone.minX; gx <= zone.maxX; gx++) {
          for (let gy = zone.minY; gy <= zone.maxY; gy++) {
            const p = gridToScreen({ x: gx, y: gy }, m);
            sctx.beginPath();
            sctx.arc(p.sx, p.sy, Math.max(6.5, m.cellSize * 0.105), 0, Math.PI * 2);
            sctx.fillStyle = 'rgba(18, 15, 12, 0.72)';
            sctx.fill();
            sctx.lineWidth = 1;
            sctx.strokeStyle = 'rgba(212, 163, 74, 0.2)';
            sctx.stroke();
          }
        }

        // Architectural coordinate index markers along bay rim when spacing permits
        if (m.cellSize >= 38) {
          sctx.font = `500 9px "JetBrains Mono", monospace`;
          sctx.fillStyle = 'rgba(181, 167, 146, 0.42)';
          sctx.textAlign = 'center';
          sctx.textBaseline = 'middle';
          for (let gx = zone.minX; gx <= zone.maxX; gx++) {
            const p = gridToScreen({ x: gx, y: zone.maxY }, m);
            sctx.fillText(getColumnLetter(gx), p.sx, ry + rh - 8);
          }
          for (let gy = zone.minY; gy <= zone.maxY; gy++) {
            const p = gridToScreen({ x: zone.minX, y: gy }, m);
            sctx.fillText(String(gy + 1), rx + 8, p.sy);
          }
        }

        sctx.restore();
      }

      // 3. Split-Lane Masonry Pier
      if (lvl.dividerColumn !== undefined) {
        const divX = m.originX + lvl.dividerColumn * m.cellSize;
        const topY = m.originY - pad;
        const botY = m.originY + lvl.rows * m.cellSize + pad;
        const pierHalfW = Math.min(18, Math.max(10, m.cellSize * 0.24));

        sctx.save();
        const pierGrad = sctx.createLinearGradient(divX - pierHalfW, 0, divX + pierHalfW, 0);
        pierGrad.addColorStop(0, '#231B16');
        pierGrad.addColorStop(0.5, '#352A22');
        pierGrad.addColorStop(1, '#231B16');

        sctx.fillStyle = pierGrad;
        sctx.strokeStyle = 'rgba(212, 163, 74, 0.42)';
        sctx.lineWidth = 1.5;
        sctx.beginPath();
        sctx.roundRect(divX - pierHalfW, topY, pierHalfW * 2, botY - topY, 6);
        sctx.fill();
        sctx.stroke();

        for (let y = 0; y <= lvl.rows; y++) {
          const py = m.originY + y * m.cellSize;
          sctx.beginPath();
          sctx.moveTo(divX, py - 6.5);
          sctx.lineTo(divX + 6.5, py);
          sctx.lineTo(divX, py + 6.5);
          sctx.lineTo(divX - 6.5, py);
          sctx.closePath();
          sctx.fillStyle = 'rgba(234, 184, 93, 0.28)';
          sctx.fill();
          sctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
          sctx.lineWidth = 0.8;
          sctx.stroke();
        }
        sctx.restore();
      }

      sctx.restore();
      staticCacheKeyRef.current = key;
      return off;
    };

    const drawLightningArc = (
      ctx: CanvasRenderingContext2D,
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      now: number
    ) => {
      const dist = Math.hypot(x2 - x1, y2 - y1);
      const steps = Math.max(4, Math.min(12, Math.floor(dist / 26)));
      const dx = x2 - x1;
      const dy = y2 - y1;
      const nx = -dy / (dist || 1);
      const ny = dx / (dist || 1);

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const jitter =
          Math.sin(now * 0.035 + i * 2.7) * 7 + Math.cos(now * 0.05 + i * 1.9) * 3.5;
        ctx.lineTo(x1 + dx * t + nx * jitter, y1 + dy * t + ny * jitter);
      }
      ctx.lineTo(x2, y2);
      ctx.strokeStyle = 'rgba(248, 113, 113, 0.92)';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#EF4444';
      ctx.shadowBlur = 10;
      ctx.stroke();
      ctx.restore();
    };

    const drawChargedNode = (
      ctx: CanvasRenderingContext2D,
      sx: number,
      sy: number,
      node: ChargedNode,
      radius: number,
      scale: number,
      now: number,
      options: {
        isConflict: boolean;
        isHovered: boolean;
        isConnected: boolean;
        isSelected: boolean;
        targetTone: TargetHighlightTone | null;
      }
    ) => {
      const style = CHARGE_STYLES[node.charge];
      const { isConflict, isHovered, isConnected, isSelected, targetTone } = options;
      const pulse = reducedMotionRef.current
        ? 0.5
        : 0.5 + 0.5 * Math.sin(now * 0.0042 + node.x + node.y);
      const r = radius * scale;

      ctx.save();
      // Multi-stop radial polarity glow (bright sapphire blue +, crimson red −, amber ⚡)
      const glowRadius =
        r + (isSelected ? 14 : isHovered ? 12 : isConnected ? 10 : 8) + pulse * 2.5;
      const haloGrad = ctx.createRadialGradient(sx, sy, r * 0.45, sx, sy, glowRadius);
      if (isConflict || targetTone === 'invalid') {
        haloGrad.addColorStop(0, 'rgba(239, 68, 68, 0.85)');
        haloGrad.addColorStop(0.55, 'rgba(220, 38, 38, 0.42)');
        haloGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      } else {
        const boost = isHovered || isSelected || isConnected ? 1.0 : 0.78;
        haloGrad.addColorStop(
          0,
          boost === 1.0 ? style.glowInner : style.glowInner.replace('0.72', '0.54')
        );
        haloGrad.addColorStop(0.55, style.glowMid);
        haloGrad.addColorStop(1, style.glowOuter);
      }
      ctx.beginPath();
      ctx.arc(sx, sy, glowRadius, 0, Math.PI * 2);
      ctx.fillStyle = haloGrad;
      ctx.fill();

      // Main geometric shape per polarity (Circle +, Diamond −, Hexagon ⚡)
      ctx.beginPath();
      if (node.charge === 'COBALT') {
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
      } else if (node.charge === 'VERMILION') {
        ctx.moveTo(sx, sy - r * 1.18);
        ctx.lineTo(sx + r * 1.18, sy);
        ctx.lineTo(sx, sy + r * 1.18);
        ctx.lineTo(sx - r * 1.18, sy);
        ctx.closePath();
      } else {
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI / 3) * i - Math.PI / 6;
          const px = sx + Math.cos(a) * r * 1.12;
          const py = sy + Math.sin(a) * r * 1.12;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      }

      const grad = ctx.createRadialGradient(
        sx - r * 0.28,
        sy - r * 0.28,
        r * 0.1,
        sx,
        sy,
        r * 1.15
      );
      grad.addColorStop(0, style.fillLight);
      grad.addColorStop(1, style.fillDark);
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.lineWidth = isConflict || targetTone === 'invalid' ? 3 : isConnected || isHovered ? 2.5 : 2;
      ctx.strokeStyle =
        isConflict || targetTone === 'invalid'
          ? '#FCA5A5'
          : targetTone === 'valid' || targetTone === 'close_ready'
            ? '#6EE7B7'
            : isSelected
              ? '#FEF08A'
              : isConnected
                ? '#FDE68A'
                : style.stroke;
      ctx.stroke();

      // High-contrast crisp symbol inside
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${Math.max(11, Math.round(r * 1.18))}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(style.symbol, sx, sy + 0.5);

      // Connected node golden collar ring
      if (isConnected && !isSelected && !isConflict) {
        ctx.beginPath();
        ctx.arc(sx, sy, r + 4.5, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(234, 184, 93, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }

      // Conflict warning dashed hazard ring
      if (isConflict) {
        ctx.beginPath();
        ctx.arc(sx, sy, r + 11.5, 0, Math.PI * 2);
        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, (now - prevTime) / 1000);
      prevTime = now;

      const {
        level,
        hintMode,
        draftPath,
        closedTerritories,
        remainingTime,
        isPlaying,
      } = latestStateRef.current;

      const hoveredPoint = hoveredPointRef.current;
      const cursorPoint = cursorPointRef.current;
      const keyboardActive = keyboardActiveRef.current;

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const m = metricsRef.current;
      const staticLayer = ensureStaticLayer(m, level);

      // Blit cached static Renaissance grid backdrop cleanly
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      if (staticLayer) {
        ctx.drawImage(staticLayer, 0, 0);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }

      ctx.save();
      ctx.scale(m.dpr, m.dpr);

      // 1. Lime Plaster Drying Perimeter Urgency Frame
      const timeRatio = Math.max(0, Math.min(1, remainingTime / level.timeLimitSeconds));
      if (timeRatio < 0.35) {
        const urgency = 1 - timeRatio / 0.35;
        ctx.save();
        ctx.strokeStyle = `rgba(224, 90, 71, ${0.15 + urgency * 0.35})`;
        ctx.lineWidth = 2 + urgency * 2.5;
        ctx.strokeRect(6, 6, m.width - 12, m.height - 12);
        ctx.restore();
      }

      // Focus indicator ring when canvas is focused via Tab
      if (isFocusedRef.current) {
        ctx.save();
        ctx.strokeStyle = 'rgba(234, 184, 93, 0.55)';
        ctx.lineWidth = 2;
        ctx.strokeRect(2, 2, m.width - 4, m.height - 4);
        ctx.restore();
      }

      // 2. Dynamic Zone Headers above bays
      const bayPad = Math.min(20, Math.max(12, m.cellSize * 0.25));
      for (const zone of level.zones) {
        const tl = gridToScreen({ x: zone.minX, y: zone.minY }, m);
        const br = gridToScreen({ x: zone.maxX, y: zone.maxY }, m);
        const rx = tl.sx - bayPad;
        const ry = tl.sy - bayPad;
        const rw = br.sx - tl.sx + bayPad * 2;
        const closed = closedTerritories.find((ct) => ct.zoneId === zone.id);

        ctx.save();
        ctx.font = `600 ${m.width < 520 ? 11 : 12}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        if (closed?.isExactMatch) {
          ctx.fillStyle = '#5EEAD4';
          ctx.fillText(
            `${zone.label} · ${closed.area.toFixed(1)} / ${zone.targetArea.toFixed(1)} u² ✓`,
            rx + rw / 2,
            ry - 7
          );
        } else if (closed) {
          ctx.fillStyle = '#FDE68A';
          ctx.fillText(
            `${zone.label} · ${closed.area.toFixed(1)} / ${zone.targetArea.toFixed(1)} u²`,
            rx + rw / 2,
            ry - 7
          );
        } else {
          ctx.fillStyle = '#D6CBB9';
          ctx.fillText(
            `${zone.label} · Target ${zone.targetArea.toFixed(1)} u²`,
            rx + rw / 2,
            ry - 7
          );
        }
        ctx.restore();
      }

      // 3. Completed Territories (Enclosed Plaster Fill, Perimeter Rails & Calculated Area Plate)
      for (const territory of closedTerritories) {
        if (territory.vertices.length < 3) continue;
        const sealedAt = territoryAnimRef.current.get(territory.zoneId) ?? 0;
        const sealProgress = reducedMotionRef.current
          ? 1
          : Math.min(1, Math.max(0.15, (now - sealedAt) / 180));

        ctx.save();
        ctx.globalAlpha = sealProgress;
        ctx.beginPath();
        territory.vertices.forEach((v, idx) => {
          const { sx, sy } = gridToScreen(v, m);
          if (idx === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        });
        ctx.closePath();

        if (territory.isExactMatch) {
          ctx.fillStyle = 'rgba(47, 163, 124, 0.28)';
          ctx.fill();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 7;
          ctx.strokeStyle = 'rgba(6, 78, 59, 0.75)';
          ctx.stroke();
          ctx.lineWidth = 4;
          ctx.strokeStyle = '#34D399';
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.22)';
          ctx.fill();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 6.5;
          ctx.strokeStyle = 'rgba(69, 26, 3, 0.7)';
          ctx.stroke();
          ctx.lineWidth = 3.8;
          ctx.strokeStyle = '#F59E0B';
          ctx.stroke();
        }

        // Centroid Measured Area Badge
        const centroid = computePolygonCentroid(territory.vertices);
        const { sx: cxPos, sy: cyPos } = gridToScreen(centroid, m);
        const isClearHovered = hoveredClearZoneRef.current === territory.zoneId;
        const labelText = territory.isExactMatch
          ? `${territory.area.toFixed(1)} u² ✓`
          : `${territory.area.toFixed(1)} u² · Clear`;

        ctx.font = `600 12px "JetBrains Mono", monospace`;
        const textW = ctx.measureText(labelText).width + 18;
        ctx.fillStyle = isClearHovered
          ? 'rgba(45, 32, 18, 0.96)'
          : 'rgba(20, 17, 15, 0.9)';
        ctx.strokeStyle = territory.isExactMatch
          ? '#34D399'
          : isClearHovered
            ? '#FDE68A'
            : '#F59E0B';
        ctx.lineWidth = isClearHovered ? 1.8 : 1.3;
        ctx.beginPath();
        ctx.roundRect(cxPos - textW / 2, cyPos - 14, textW, 28, 7);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = territory.isExactMatch ? '#A7F3D0' : '#FDE68A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(labelText, cxPos, cyPos + 0.5);
        ctx.restore();
      }

      // 4. Active Planimeter Draft Path & Animated Burnished Brass Rails
      if (draftPath.length > 0) {
        ctx.save();
        if (draftPath.length >= 3 && hintMode !== 'none') {
          const projectedArea = computePolygonArea(draftPath);
          const zone = findZoneForPoint(level, draftPath[0]);
          const exactPreview =
            hintMode === 'full' &&
            Boolean(zone && Math.abs(projectedArea - zone.targetArea) < 1e-6);

          if (hintMode === 'full') {
            ctx.beginPath();
            draftPath.forEach((v, idx) => {
              const { sx, sy } = gridToScreen(v, m);
              if (idx === 0) ctx.moveTo(sx, sy);
              else ctx.lineTo(sx, sy);
            });
            ctx.closePath();
            ctx.fillStyle = exactPreview
              ? 'rgba(47, 163, 124, 0.16)'
              : 'rgba(212, 163, 74, 0.11)';
            ctx.fill();
          }

          // Dashed closing preview line from last vertex to start
          const last = gridToScreen(draftPath[draftPath.length - 1], m);
          const first = gridToScreen(draftPath[0], m);
          ctx.beginPath();
          ctx.setLineDash([6, 5]);
          ctx.moveTo(last.sx, last.sy);
          ctx.lineTo(first.sx, first.sy);
          ctx.strokeStyle = exactPreview
            ? 'rgba(52, 211, 153, 0.8)'
            : 'rgba(234, 184, 93, 0.5)';
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Render each rail segment individually so the newest segment animates smoothly
        if (draftPath.length >= 2) {
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';

          for (let i = 0; i < draftPath.length - 1; i++) {
            const pFrom = gridToScreen(draftPath[i], m);
            const pTo = gridToScreen(draftPath[i + 1], m);
            const anim = segmentAnimsRef.current.get(i);

            let endX = pTo.sx;
            let endY = pTo.sy;
            let isAnimatingSeg = false;

            if (anim) {
              const rawT = Math.min(1, Math.max(0, (now - anim.startTime) / anim.duration));
              const easedT = 1 - Math.pow(1 - rawT, 3);
              endX = pFrom.sx + (pTo.sx - pFrom.sx) * easedT;
              endY = pFrom.sy + (pTo.sy - pFrom.sy) * easedT;
              if (rawT < 1) {
                isAnimatingSeg = true;
              } else {
                segmentAnimsRef.current.delete(i);
              }
            }

            // Drop shadow
            ctx.beginPath();
            ctx.moveTo(pFrom.sx, pFrom.sy + 1.5);
            ctx.lineTo(endX, endY + 1.5);
            ctx.lineWidth = 9;
            ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
            ctx.stroke();

            // Outer dark bronze casing
            ctx.beginPath();
            ctx.moveTo(pFrom.sx, pFrom.sy);
            ctx.lineTo(endX, endY);
            ctx.lineWidth = 7;
            ctx.strokeStyle = '#2B1F14';
            ctx.stroke();

            // Inner burnished gold rail with subtle energized shimmer
            const railGrad = ctx.createLinearGradient(pFrom.sx, pFrom.sy, endX, endY);
            railGrad.addColorStop(0, '#D4A34A');
            railGrad.addColorStop(0.5, '#F5D07E');
            railGrad.addColorStop(1, '#D4A34A');
            ctx.lineWidth = 4.4;
            ctx.strokeStyle = railGrad;
            ctx.stroke();

            // Crisp specular thread
            ctx.lineWidth = 1.3;
            ctx.strokeStyle = 'rgba(254, 243, 199, 0.58)';
            ctx.stroke();

            if (isAnimatingSeg) {
              ctx.beginPath();
              ctx.arc(endX, endY, 5, 0, Math.PI * 2);
              ctx.fillStyle = '#FEF08A';
              ctx.fill();
            }
          }
        }
        ctx.restore();
      }

      // Smooth retracting rail trace animation when an action is undone
      if (undoRetractAnimRef.current) {
        const ua = undoRetractAnimRef.current;
        const rawT = (now - ua.startTime) / ua.duration;
        if (rawT >= 1) {
          undoRetractAnimRef.current = null;
        } else {
          const easedT = 1 - Math.pow(1 - Math.max(0, rawT), 3);
          const pFrom = gridToScreen(ua.from, m);
          const pTo = gridToScreen(ua.to, m);
          const curX = pFrom.sx + (pTo.sx - pFrom.sx) * easedT;
          const curY = pFrom.sy + (pTo.sy - pFrom.sy) * easedT;

          ctx.save();
          ctx.globalAlpha = 1 - easedT * 0.85;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pTo.sx, pTo.sy);
          ctx.lineTo(curX, curY);
          ctx.lineWidth = 4.5;
          ctx.strokeStyle = '#EAB85D';
          ctx.stroke();

          ctx.beginPath();
          ctx.arc(curX, curY, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = '#FEF08A';
          ctx.fill();
          ctx.restore();
        }
      }

      // 5. State-Driven Node Connectivity & Interactive Hover / Touch / Keyboard Evaluation
      const connectedState = computeConnectedNodeState(draftPath, closedTerritories);
      const activeTouch =
        activeTouchPointRef.current && activeTouchPointRef.current.until > now
          ? activeTouchPointRef.current.pt
          : null;
      if (activeTouchPointRef.current && activeTouchPointRef.current.until <= now) {
        activeTouchPointRef.current = null;
      }
      const targetPt = keyboardActive ? cursorPoint : hoveredPoint ?? activeTouch;

      const targetEval = isPlaying
        ? evaluateTargetHighlight(level, draftPath, closedTerritories, targetPt, hintMode)
        : {
            tone: 'neutral' as TargetHighlightTone,
            validation: null,
            conflictingNodes: [] as ChargedNode[],
            conflictingNodeIds: new Set<string>(),
          };
      const hoverValidation = targetEval.validation;
      const conflictingHoverIds = new Set<string>(targetEval.conflictingNodeIds);
      const conflictNodesList: ChargedNode[] = [...targetEval.conflictingNodes];

      if (isPlaying && targetPt) {
        if (draftPath.length > 0 && !pointsEqual(draftPath[draftPath.length - 1], targetPt)) {
          const fromScr = gridToScreen(draftPath[draftPath.length - 1], m);
          const toScr = gridToScreen(targetPt, m);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(fromScr.sx, fromScr.sy);
          ctx.lineTo(toScr.sx, toScr.sy);
          const previewTone = targetEval.tone;
          ctx.setLineDash(previewTone === 'invalid' ? [5, 4] : [7, 4]);
          ctx.lineWidth = previewTone === 'invalid' ? 3 : 2.6;
          ctx.strokeStyle =
            previewTone === 'invalid'
              ? 'rgba(239, 68, 68, 0.94)'
              : previewTone === 'valid' || previewTone === 'close_ready'
                ? 'rgba(52, 211, 153, 0.92)'
                : 'rgba(253, 230, 138, 0.86)';
          ctx.stroke();
          ctx.restore();
        }
      } else if (
        isPlaying &&
        isDraggingRef.current &&
        draftPath.length > 0 &&
        pointerPosRef.current
      ) {
        // Elastic drafting thread toward active touch/mouse pointer while dragging between pegs
        const fromScr = gridToScreen(draftPath[draftPath.length - 1], m);
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(fromScr.sx, fromScr.sy);
        ctx.lineTo(pointerPosRef.current.x, pointerPosRef.current.y);
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(234, 184, 93, 0.48)';
        ctx.stroke();
        ctx.restore();
      }

      // Flash conflicts from recent violation click (works across all difficulties)
      if (flashConflictRef.current && flashConflictRef.current.until > now) {
        flashConflictRef.current.nodes.forEach((n) => {
          if (!conflictingHoverIds.has(n.id)) {
            conflictingHoverIds.add(n.id);
            conflictNodesList.push(n);
          }
        });
      }

      // Prune expired post-action flashes
      for (const [fk, fv] of nodeFeedbackFlashRef.current.entries()) {
        if (fv.until <= now) {
          nodeFeedbackFlashRef.current.delete(fk);
        }
      }

      // Draw animated electric Charge-Arc between conflicting identically-charged nodes
      if (conflictNodesList.length >= 2) {
        for (let i = 0; i < conflictNodesList.length - 1; i++) {
          const a = gridToScreen(conflictNodesList[i], m);
          const b = gridToScreen(conflictNodesList[i + 1], m);
          drawLightningArc(ctx, a.sx, a.sy, b.sx, b.sy, now);
        }
      }

      // 6. Grid Anchor Pegs, Mosaic Bosses, and Charged Nodes (with state-driven highlighting)
      const baseChargedR = Math.max(10.5, Math.min(16.5, m.cellSize * 0.185));
      const basePegR = Math.max(5.2, Math.min(7.8, m.cellSize * 0.09));

      for (let gx = 0; gx <= level.cols; gx++) {
        for (let gy = 0; gy <= level.rows; gy++) {
          if (level.dividerColumn !== undefined && gx === level.dividerColumn) continue;
          const pt = { x: gx, y: gy };
          const key = `${gx},${gy}`;
          const { sx, sy } = gridToScreen(pt, m);

          const isTarget = Boolean(isPlaying && targetPt && pointsEqual(targetPt, pt));
          const isStart = connectedState.startKey === key;
          const isCurrentEnd = connectedState.selectedKey === key;
          const isInDraft = connectedState.draftRailKeys.has(key);
          const isClosedExact = connectedState.closedExactKeys.has(key);
          const isClosedMismatch = connectedState.closedMismatchKeys.has(key);
          const isConnected = isInDraft || isClosedExact || isClosedMismatch;
          const nodeFeedback = nodeFeedbackFlashRef.current.get(key);
          const nodeTargetTone: TargetHighlightTone | null = isTarget
            ? targetEval.tone
            : nodeFeedback?.kind === 'valid'
              ? 'valid'
              : nodeFeedback?.kind === 'invalid'
                ? 'invalid'
                : null;

          const targetScale = isCurrentEnd
            ? 1.24
            : isTarget
              ? 1.22
              : isConnected
                ? 1.12
                : 1.0;
          const prevScale = nodeScalesRef.current.get(key) ?? 1.0;
          const smoothScale = reducedMotionRef.current
            ? targetScale
            : prevScale + (targetScale - prevScale) * Math.min(1, dt * 18);
          nodeScalesRef.current.set(key, smoothScale);

          const mosaic = level.mosaicStructures.find((ms) => ms.x === gx && ms.y === gy);
          if (mosaic) {
            ctx.save();
            const r = Math.max(11, Math.min(17, m.cellSize * 0.195));
            if (isTarget || nodeTargetTone === 'invalid') {
              const badGlow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r + 10);
              badGlow.addColorStop(0, 'rgba(239, 68, 68, 0.48)');
              badGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.beginPath();
              ctx.arc(sx, sy, r + 10, 0, Math.PI * 2);
              ctx.fillStyle = badGlow;
              ctx.fill();
            }
            ctx.fillStyle = '#3B2D26';
            ctx.strokeStyle = isTarget || nodeTargetTone === 'invalid' ? '#EF4444' : '#9C7A54';
            ctx.lineWidth = isTarget ? 2.4 : 2;
            ctx.beginPath();
            for (let i = 0; i < 8; i++) {
              const a = (Math.PI / 4) * i + Math.PI / 8;
              const px = sx + Math.cos(a) * r;
              const py = sy + Math.sin(a) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            ctx.strokeStyle = 'rgba(212, 163, 74, 0.45)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.moveTo(sx - r * 0.45, sy - r * 0.45);
            ctx.lineTo(sx + r * 0.45, sy + r * 0.45);
            ctx.moveTo(sx + r * 0.45, sy - r * 0.45);
            ctx.lineTo(sx - r * 0.45, sy + r * 0.45);
            ctx.stroke();
            ctx.restore();
            continue;
          }

          const chargedNode = level.chargedNodes.find((cn) => cn.x === gx && cn.y === gy);

          if (chargedNode) {
            drawChargedNode(ctx, sx, sy, chargedNode, baseChargedR, smoothScale, now, {
              isConflict: conflictingHoverIds.has(chargedNode.id),
              isHovered: isTarget,
              isConnected,
              isSelected: isCurrentEnd,
              targetTone: nodeTargetTone,
            });
          } else {
            // Upgraded brushed-brass scaffold peg with connected & valid/invalid glow halos
            const r = basePegR * smoothScale;
            ctx.save();

            if (nodeTargetTone === 'valid' || nodeTargetTone === 'close_ready') {
              const gGlow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r + 11);
              gGlow.addColorStop(0, 'rgba(52, 211, 153, 0.65)');
              gGlow.addColorStop(1, 'rgba(52, 211, 153, 0)');
              ctx.beginPath();
              ctx.arc(sx, sy, r + 11, 0, Math.PI * 2);
              ctx.fillStyle = gGlow;
              ctx.fill();
            } else if (nodeTargetTone === 'invalid') {
              const rGlow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r + 11);
              rGlow.addColorStop(0, 'rgba(239, 68, 68, 0.68)');
              rGlow.addColorStop(1, 'rgba(239, 68, 68, 0)');
              ctx.beginPath();
              ctx.arc(sx, sy, r + 11, 0, Math.PI * 2);
              ctx.fillStyle = rGlow;
              ctx.fill();
            } else if (isConnected || isTarget) {
              const auGlow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r + 9);
              auGlow.addColorStop(
                0,
                isClosedExact ? 'rgba(52, 211, 153, 0.48)' : 'rgba(234, 184, 93, 0.5)'
              );
              auGlow.addColorStop(1, 'rgba(234, 184, 93, 0)');
              ctx.beginPath();
              ctx.arc(sx, sy, r + 9, 0, Math.PI * 2);
              ctx.fillStyle = auGlow;
              ctx.fill();
            }

            // Connected collar ring on scaffold pegs
            if (isConnected && !isCurrentEnd) {
              ctx.beginPath();
              ctx.arc(sx, sy, r + 3.2, 0, Math.PI * 2);
              ctx.strokeStyle = isClosedExact
                ? '#34D399'
                : isClosedMismatch
                  ? '#F59E0B'
                  : '#EAB85D';
              ctx.lineWidth = 1.6;
              ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(sx, sy, r, 0, Math.PI * 2);
            ctx.fillStyle =
              nodeTargetTone === 'invalid'
                ? '#F87171'
                : isStart
                  ? '#34D399'
                  : isCurrentEnd
                    ? '#FEF08A'
                    : nodeTargetTone === 'valid'
                      ? '#6EE7B7'
                      : isInDraft
                        ? '#EAB85D'
                        : isClosedExact
                          ? '#34D399'
                          : isClosedMismatch
                            ? '#FBBF24'
                            : isTarget
                              ? '#F5D07E'
                              : '#B3A189';
            ctx.fill();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = '#14110F';
            ctx.stroke();

            // Specular metallic highlight dot
            ctx.beginPath();
            ctx.arc(sx - r * 0.28, sy - r * 0.28, Math.max(1.2, r * 0.26), 0, Math.PI * 2);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
            ctx.fill();
            ctx.restore();
          }

          // Post-action green/red feedback flash ring
          if (nodeFeedback) {
            const leftRatio = Math.max(0, (nodeFeedback.until - now) / 340);
            ctx.save();
            ctx.globalAlpha = Math.min(1, leftRatio);
            ctx.beginPath();
            ctx.arc(sx, sy, baseChargedR + 4 + (1 - leftRatio) * 8, 0, Math.PI * 2);
            ctx.strokeStyle = nodeFeedback.kind === 'valid' ? '#34D399' : '#EF4444';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
          }

          // Start peg pulsing green ring when closeable (>= 3 vertices)
          if (isStart && connectedState.isCloseable) {
            const p = reducedMotionRef.current
              ? 0.5
              : 0.5 + 0.5 * Math.sin(now * 0.006);
            ctx.save();
            ctx.beginPath();
            ctx.arc(sx, sy, baseChargedR + 3 + p * 4, 0, Math.PI * 2);
            ctx.strokeStyle = '#34D399';
            ctx.lineWidth = 2.4;
            ctx.stroke();
            ctx.restore();
          }

          // Selected Node Highlighting: distinct golden glow, pulsing outer beacon, & brass caliper ticks
          if (isCurrentEnd) {
            const pulse = reducedMotionRef.current
              ? 0.5
              : 0.5 + 0.5 * Math.sin(now * 0.0055);
            const selR = baseChargedR + 3.5 + pulse * 3;
            const rot = reducedMotionRef.current ? 0 : now * 0.00075;
            ctx.save();

            const selGlow = ctx.createRadialGradient(sx, sy, baseChargedR * 0.4, sx, sy, selR + 9);
            selGlow.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
            selGlow.addColorStop(1, 'rgba(234, 184, 93, 0)');
            ctx.beginPath();
            ctx.arc(sx, sy, selR + 9, 0, Math.PI * 2);
            ctx.fillStyle = selGlow;
            ctx.fill();

            ctx.beginPath();
            ctx.arc(sx, sy, baseChargedR + 2.5, 0, Math.PI * 2);
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2.4;
            ctx.stroke();

            ctx.beginPath();
            ctx.arc(sx, sy, selR, 0, Math.PI * 2);
            ctx.strokeStyle = `rgba(253, 230, 138, ${0.42 + pulse * 0.35})`;
            ctx.lineWidth = 1.6;
            ctx.stroke();

            // 4 subtle rotating brass caliper ticks marking the active selected node
            for (let t = 0; t < 4; t++) {
              const a = rot + (Math.PI / 2) * t;
              ctx.beginPath();
              ctx.moveTo(sx + Math.cos(a) * (selR - 2), sy + Math.sin(a) * (selR - 2));
              ctx.lineTo(sx + Math.cos(a) * (selR + 4.5), sy + Math.sin(a) * (selR + 4.5));
              ctx.strokeStyle = '#FEF08A';
              ctx.lineWidth = 2;
              ctx.stroke();
            }

            ctx.restore();
          }
        }
      }

      // Highlight collinear intermediate points on hovered charge-arc violation
      if (
        hintMode !== 'none' &&
        isPlaying &&
        targetPt &&
        draftPath.length > 0 &&
        hoverValidation &&
        !hoverValidation.valid &&
        hoverValidation.isChargeViolation
      ) {
        const pts = getCollinearLatticePoints(draftPath[draftPath.length - 1], targetPt);
        ctx.save();
        pts.forEach((lp) => {
          const { sx, sy } = gridToScreen(lp, m);
          ctx.beginPath();
          ctx.arc(sx, sy, 5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(239, 68, 68, 0.78)';
          ctx.fill();
        });
        ctx.restore();
      }

      // 7. Interactive Hover / Keyboard Reticle & Green/Red Connection Tooltip
      if (isPlaying && targetPt) {
        const { sx, sy } = gridToScreen(targetPt, m);
        const isCurrentEnd = connectedState.selectedKey === pointKey(targetPt);
        const targetTone = targetEval.tone;
        const isInvalid = targetTone === 'invalid' && !isCurrentEnd;
        const isValidCandidate =
          (targetTone === 'valid' || targetTone === 'close_ready') && !isCurrentEnd;
        const isClosingHover =
          draftPath.length >= 3 && pointsEqual(targetPt, draftPath[0]);

        ctx.save();
        const retR = baseChargedR + 6.5;
        ctx.beginPath();
        ctx.arc(sx, sy, retR, 0, Math.PI * 2);
        ctx.strokeStyle = isInvalid
          ? '#EF4444'
          : isValidCandidate || isClosingHover
            ? '#34D399'
            : '#FDE68A';
        ctx.lineWidth = 2.2;
        ctx.stroke();

        // Subtle crosshair ticks around reticle
        const tick = 4;
        ctx.beginPath();
        ctx.moveTo(sx - retR - tick, sy);
        ctx.lineTo(sx - retR + 1, sy);
        ctx.moveTo(sx + retR - 1, sy);
        ctx.lineTo(sx + retR + tick, sy);
        ctx.moveTo(sx, sy - retR - tick);
        ctx.lineTo(sx, sy - retR + 1);
        ctx.moveTo(sx, sy + retR - 1);
        ctx.lineTo(sx, sy + retR + tick);
        ctx.stroke();

        let tooltipText = '';
        let tooltipVariant: 'danger' | 'success' | 'neutral' = 'neutral';

        if (isInvalid && hoverValidation?.reason) {
          tooltipText = hoverValidation.reason;
          tooltipVariant = 'danger';
        } else if (isClosingHover && hintMode !== 'none') {
          const projectedArea = computePolygonArea(draftPath);
          const zone = findZoneForPoint(level, draftPath[0]);
          const exact =
            hintMode === 'full' &&
            Boolean(zone && Math.abs(projectedArea - zone.targetArea) < 1e-6);
          tooltipText = exact
            ? `Close Loop · ${projectedArea.toFixed(1)} u² Exact ✓`
            : `Close Loop · ${projectedArea.toFixed(1)} u²`;
          tooltipVariant = exact ? 'success' : 'neutral';
        } else if (keyboardActive) {
          const node = level.chargedNodes.find(
            (n) => n.x === targetPt.x && n.y === targetPt.y
          );
          const label = node ? ` · ${CHARGE_STYLES[node.charge].label}` : '';
          tooltipText = `${getColumnLetter(targetPt.x)}${targetPt.y + 1}${label}`;
          tooltipVariant = isValidCandidate ? 'success' : 'neutral';
        }

        if (tooltipText) {
          ctx.font = `500 11px "Plus Jakarta Sans", sans-serif`;
          const tw = Math.min(m.width - 24, ctx.measureText(tooltipText).width + 18);
          const tx = Math.max(tw / 2 + 12, Math.min(m.width - tw / 2 - 12, sx));
          const ty = sy > m.originY + 46 ? sy - 34 : sy + 36;

          ctx.fillStyle =
            tooltipVariant === 'danger'
              ? 'rgba(34, 14, 14, 0.94)'
              : tooltipVariant === 'success'
                ? 'rgba(13, 36, 28, 0.94)'
                : 'rgba(24, 20, 17, 0.92)';
          ctx.strokeStyle =
            tooltipVariant === 'danger'
              ? '#EF4444'
              : tooltipVariant === 'success'
                ? '#34D399'
                : 'rgba(212, 163, 74, 0.5)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(tx - tw / 2, ty - 12, tw, 24, 6);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle =
            tooltipVariant === 'danger'
              ? '#FECACA'
              : tooltipVariant === 'success'
                ? '#A7F3D0'
                : '#F4EDE2';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(tooltipText, tx, ty, tw - 14);
        }
        ctx.restore();
      }

      // 8. Auto-fading In-Canvas Action/Warning Feedback Plaque
      if (toastRef.current && toastRef.current.until > now) {
        const toast = toastRef.current;
        const remainingMs = toast.until - now;
        const alpha = remainingMs < 350 ? Math.max(0, remainingMs / 350) : 1;

        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.font = `600 11px "Plus Jakarta Sans", sans-serif`;
        const tw = Math.min(m.width - 28, ctx.measureText(toast.text).width + 24);
        const tx = m.width / 2;
        const ty = 18;

        ctx.fillStyle =
          toast.kind === 'charge_arc' || toast.kind === 'violation'
            ? 'rgba(42, 15, 15, 0.94)'
            : toast.kind === 'close_exact' || toast.kind === 'redo'
              ? 'rgba(14, 39, 30, 0.94)'
              : toast.kind === 'undo'
                ? 'rgba(34, 27, 18, 0.94)'
                : 'rgba(42, 30, 14, 0.94)';
        ctx.strokeStyle =
          toast.kind === 'charge_arc' || toast.kind === 'violation'
            ? '#EF4444'
            : toast.kind === 'close_exact' || toast.kind === 'redo'
              ? '#34D399'
              : toast.kind === 'undo'
                ? '#EAB85D'
                : '#F59E0B';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(tx - tw / 2, ty - 12, tw, 24, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle =
          toast.kind === 'charge_arc' || toast.kind === 'violation'
            ? '#FECACA'
            : toast.kind === 'close_exact' || toast.kind === 'redo'
              ? '#A7F3D0'
              : '#FDE68A';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(toast.text, tx, ty, tw - 16);
        ctx.restore();
      } else if (toastRef.current && toastRef.current.until <= now) {
        toastRef.current = null;
      }

      // 9. Update & Draw Ripples & Sparks
      ripplesRef.current = ripplesRef.current.filter((rp) => {
        rp.life -= dt;
        if (rp.life <= 0) return false;
        const t = 1 - rp.life / rp.maxLife;
        const r = rp.radius + (rp.maxRadius - rp.radius) * t;
        ctx.save();
        ctx.globalAlpha = 1 - t;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, r, 0, Math.PI * 2);
        ctx.strokeStyle = rp.color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
        return true;
      });

      particlesRef.current = particlesRef.current.filter((p) => {
        p.life -= dt;
        if (p.life <= 0) return false;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= 0.94;
        p.vy *= 0.94;
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        return true;
      });

      // 10. Responsive Bottom Canvas Hint Bar
      ctx.save();
      ctx.font = `400 ${m.width < 540 ? 10 : 11}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillStyle = 'rgba(214, 203, 185, 0.65)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      const hintLine =
        m.width < 600
          ? 'Tap or drag pegs to connect  ·  Tap active peg to undo'
          : 'Click or Drag pegs to lay brass rails  ·  Z / Right-click to undo  ·  Y to redo  ·  WASD / Arrows + Space to draft';
      ctx.fillText(hintLine, m.width / 2, m.height - (m.width < 540 ? 10 : 14), m.width - 24);
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [gridToScreen]);

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[320px] sm:min-h-[430px] lg:min-h-[480px] rounded-xl overflow-hidden border border-[#d4a34a]/25 bg-[#14110f] shadow-inner select-none"
    >
      <canvas
        ref={canvasRef}
        tabIndex={0}
        role="application"
        aria-label={`Plaster-Mosaic Planimeter interactive ${level.cols} by ${level.rows} scaffold grid. Use arrow keys or WASD to move cursor and Space or Enter to select pegs.`}
        onFocus={() => {
          isFocusedRef.current = true;
        }}
        onBlur={() => {
          isFocusedRef.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={() => {
          hoveredPointRef.current = null;
          hoveredClearZoneRef.current = null;
          pointerPosRef.current = null;
          isDraggingRef.current = false;
          lastDragPointRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
        className="absolute inset-0 block w-full h-full cursor-crosshair touch-none overscroll-contain outline-none"
      />
      <span className="sr-only" aria-live="polite">
        {srAnnouncement}
      </span>
    </div>
  );
};
