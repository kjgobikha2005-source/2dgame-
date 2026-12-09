import {
  ChargePolarity,
  ChargedNode,
  ClosedTerritory,
  GridPoint,
  LevelConfig,
  MoveValidationResult,
  TargetZone,
} from './types';

export function pointsEqual(a: GridPoint, b: GridPoint): boolean {
  return a.x === b.x && a.y === b.y;
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

/**
 * Returns every integer lattice point along segment AB inclusive, ordered A -> B.
 */
export function getCollinearLatticePoints(a: GridPoint, b: GridPoint): GridPoint[] {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (dx === 0 && dy === 0) return [{ x: a.x, y: a.y }];
  const steps = gcd(dx, dy);
  const stepX = dx / steps;
  const stepY = dy / steps;
  const pts: GridPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    pts.push({ x: a.x + stepX * i, y: a.y + stepY * i });
  }
  return pts;
}

/**
 * Computes exact polygon area using the Shoelace formula.
 */
export function computePolygonArea(vertices: GridPoint[]): number {
  if (vertices.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < vertices.length; i++) {
    const p1 = vertices[i];
    const p2 = vertices[(i + 1) % vertices.length];
    sum += p1.x * p2.y - p2.x * p1.y;
  }
  return Math.abs(sum) / 2;
}

/**
 * Computes visual centroid for placing the measured territory area label.
 */
export function computePolygonCentroid(vertices: GridPoint[]): { x: number; y: number } {
  if (vertices.length === 0) return { x: 0, y: 0 };
  let signedArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < vertices.length; i++) {
    const p0 = vertices[i];
    const p1 = vertices[(i + 1) % vertices.length];
    const cross = p0.x * p1.y - p1.x * p0.y;
    signedArea += cross;
    cx += (p0.x + p1.x) * cross;
    cy += (p0.y + p1.y) * cross;
  }
  signedArea *= 0.5;
  if (Math.abs(signedArea) < 1e-6) {
    const avgX = vertices.reduce((acc, p) => acc + p.x, 0) / vertices.length;
    const avgY = vertices.reduce((acc, p) => acc + p.y, 0) / vertices.length;
    return { x: avgX, y: avgY };
  }
  return {
    x: cx / (6 * signedArea),
    y: cy / (6 * signedArea),
  };
}

export function findZoneForPoint(level: LevelConfig, pt: GridPoint): TargetZone | undefined {
  return level.zones.find(
    (z) => pt.x >= z.minX && pt.x <= z.maxX && pt.y >= z.minY && pt.y <= z.maxY
  );
}

export function isPointSelectable(level: LevelConfig, pt: GridPoint): boolean {
  if (pt.x < 0 || pt.x > level.cols || pt.y < 0 || pt.y > level.rows) {
    return false;
  }
  if (level.dividerColumn !== undefined && pt.x === level.dividerColumn) {
    return false;
  }
  if (level.mosaicStructures.some((m) => m.x === pt.x && m.y === pt.y)) {
    return false;
  }
  return Boolean(findZoneForPoint(level, pt));
}

function orientation(p: GridPoint, q: GridPoint, r: GridPoint): number {
  const val = (q.y - p.y) * (r.x - q.x) - (q.x - p.x) * (r.y - q.y);
  if (val === 0) return 0;
  return val > 0 ? 1 : 2;
}

function onSegment(p: GridPoint, q: GridPoint, r: GridPoint): boolean {
  return (
    q.x <= Math.max(p.x, r.x) &&
    q.x >= Math.min(p.x, r.x) &&
    q.y <= Math.max(p.y, r.y) &&
    q.y >= Math.min(p.y, r.y)
  );
}

/**
 * Checks whether two rail segments collide:
 * - True proper intersection
 * - Collinear overlap
 * - T-junction where an endpoint of one lies strictly inside the other
 * Shared endpoints between consecutive segments are allowed (when closing/extending).
 */
export function segmentsCollide(
  a1: GridPoint,
  a2: GridPoint,
  b1: GridPoint,
  b2: GridPoint,
  allowSharedEndpoint: GridPoint | null = null
): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);

  // Check if they share a single allowed joint endpoint without collinear overlap
  const sharesA1B1 = pointsEqual(a1, b1);
  const sharesA1B2 = pointsEqual(a1, b2);
  const sharesA2B1 = pointsEqual(a2, b1);
  const sharesA2B2 = pointsEqual(a2, b2);

  if (allowSharedEndpoint) {
    const allowedAtA1 = pointsEqual(a1, allowSharedEndpoint) && (sharesA1B1 || sharesA1B2);
    const allowedAtA2 = pointsEqual(a2, allowSharedEndpoint) && (sharesA2B1 || sharesA2B2);
    if (allowedAtA1 || allowedAtA2) {
      // Collinear overlap is still illegal even at a shared endpoint (backtracking over self)
      if (o1 === 0 && o2 === 0 && o3 === 0 && o4 === 0) {
        const dot =
          (a2.x - a1.x) * (b2.x - b1.x) + (a2.y - a1.y) * (b2.y - b1.y);
        // Check if intervals overlap beyond the single shared point
        const ptsA = getCollinearLatticePoints(a1, a2);
        const ptsB = getCollinearLatticePoints(b1, b2);
        const sharedCount = ptsA.filter((pa) => ptsB.some((pb) => pointsEqual(pa, pb))).length;
        if (sharedCount > 1 || (ptsA.length === 2 && ptsB.length === 2 && dot !== 0 && ((sharesA1B1 && sharesA2B2) || (sharesA1B2 && sharesA2B1)))) {
          return true;
        }
        return false;
      }
      return false;
    }
  }

  // General crossing
  if (o1 !== o2 && o3 !== o4) {
    return true;
  }

  // Collinear / T-junction touching
  if (o1 === 0 && onSegment(a1, b1, a2)) return true;
  if (o2 === 0 && onSegment(a1, b2, a2)) return true;
  if (o3 === 0 && onSegment(b1, a1, b2)) return true;
  if (o4 === 0 && onSegment(b1, a2, b2)) return true;

  return false;
}

function isCollinearDirection(a: GridPoint, b: GridPoint, c: GridPoint): boolean {
  const dx1 = b.x - a.x;
  const dy1 = b.y - a.y;
  const dx2 = c.x - b.x;
  const dy2 = c.y - b.y;
  return dx1 * dy2 - dy1 * dx2 === 0 && dx1 * dx2 + dy1 * dy2 > 0;
}

export function getChargeLabel(charge: ChargePolarity): string {
  switch (charge) {
    case 'COBALT':
      return 'Cobalt (+)';
    case 'VERMILION':
      return 'Vermilion (−)';
    case 'AMBER':
      return 'Amber (⚡)';
  }
}

/**
 * Validates adding a rail segment from `from` (current endpoint) to `to`,
 * given the current open draft path and already-closed territories.
 */
export function validateRailMove(
  level: LevelConfig,
  draftPath: GridPoint[],
  closedTerritories: ClosedTerritory[],
  to: GridPoint
): MoveValidationResult {
  if (to.x < 0 || to.x > level.cols || to.y < 0 || to.y > level.rows) {
    return {
      valid: false,
      violationKind: 'OUT_OF_BOUNDS',
      reason: 'Anchor lies outside the dome scaffold grid.',
    };
  }

  if (level.dividerColumn !== undefined && to.x === level.dividerColumn) {
    return {
      valid: false,
      violationKind: 'DIVIDER_CROSS',
      reason: 'Cannot anchor on the central masonry pier.',
    };
  }

  if (level.mosaicStructures.some((m) => m.x === to.x && m.y === to.y)) {
    return {
      valid: false,
      violationKind: 'MOSAIC_OBSTACLE',
      reason: 'Anchor blocked by a raised plaster-mosaic boss.',
    };
  }

  // Starting a brand-new draft path
  if (draftPath.length === 0) {
    const zone = findZoneForPoint(level, to);
    if (!zone) {
      return {
        valid: false,
        violationKind: 'ZONE_MISMATCH',
        reason: 'Select an anchor peg inside an open bay.',
      };
    }
    // Prevent starting on a vertex already belonging to a closed loop
    const usedInClosed = closedTerritories.some((ct) =>
      ct.vertices.some((v) => pointsEqual(v, to))
    );
    if (usedInClosed) {
      return {
        valid: false,
        violationKind: 'RAIL_COLLISION',
        reason: 'Peg already locked by a completed territory circuit.',
      };
    }
    const alreadyDoneZone = closedTerritories.some((ct) => ct.zoneId === zone.id);
    if (alreadyDoneZone) {
      return {
        valid: false,
        violationKind: 'ZONE_MISMATCH',
        reason: `${zone.label} already enclosed. Clear it first or draft in the other bay.`,
      };
    }
    return { valid: true };
  }

  const from = draftPath[draftPath.length - 1];
  if (pointsEqual(from, to)) {
    return {
      valid: false,
      violationKind: 'SAME_POINT',
      reason: 'Select a different grid peg to extend the rail.',
    };
  }

  // Must remain in the same lane/zone as the draft start
  const startZone = findZoneForPoint(level, draftPath[0]);
  const targetZone = findZoneForPoint(level, to);
  if (!startZone || !targetZone || startZone.id !== targetZone.id) {
    return {
      valid: false,
      violationKind: 'DIVIDER_CROSS',
      reason: 'Rails cannot cross the split-lane masonry pier.',
    };
  }

  const isClosingMove = draftPath.length >= 3 && pointsEqual(to, draftPath[0]);

  // Check intermediate lattice points along segment (from -> to)
  const latticePts = getCollinearLatticePoints(from, to);
  for (let i = 1; i < latticePts.length - 1; i++) {
    const mid = latticePts[i];
    if (level.mosaicStructures.some((m) => m.x === mid.x && m.y === mid.y)) {
      return {
        valid: false,
        violationKind: 'MOSAIC_OBSTACLE',
        reason: 'Rail path strikes a raised plaster-mosaic boss.',
      };
    }
    if (level.dividerColumn !== undefined && mid.x === level.dividerColumn) {
      return {
        valid: false,
        violationKind: 'DIVIDER_CROSS',
        reason: 'Rail cannot cross the central masonry pier.',
      };
    }
    // Check if intermediate point hits an existing vertex in draftPath or closed territories
    if (draftPath.some((v) => pointsEqual(v, mid))) {
      return {
        valid: false,
        violationKind: 'RAIL_COLLISION',
        reason: 'Rail passes through an already-anchored peg.',
      };
    }
  }

  // Cannot revisit an interior vertex in draftPath (unless closing cleanly to draftPath[0])
  if (!isClosingMove && draftPath.some((v) => pointsEqual(v, to))) {
    return {
      valid: false,
      violationKind: 'RAIL_COLLISION',
      reason: 'Peg already connected; close back to the starting peg to finish.',
    };
  }

  // Check geometric collisions against all existing draft segments
  for (let i = 0; i < draftPath.length - 1; i++) {
    const s1 = draftPath[i];
    const s2 = draftPath[i + 1];
    let allowedJoint: GridPoint | null = null;
    if (i === draftPath.length - 2) {
      allowedJoint = from;
    } else if (isClosingMove && i === 0) {
      allowedJoint = draftPath[0];
    }
    if (segmentsCollide(from, to, s1, s2, allowedJoint)) {
      return {
        valid: false,
        violationKind: 'RAIL_COLLISION',
        reason: 'Rail intersects or overlaps an existing rail segment.',
      };
    }
  }

  // Check geometric collisions against all already-closed territories
  for (const territory of closedTerritories) {
    const verts = territory.vertices;
    for (let i = 0; i < verts.length; i++) {
      const s1 = verts[i];
      const s2 = verts[(i + 1) % verts.length];
      if (segmentsCollide(from, to, s1, s2, null)) {
        return {
          valid: false,
          violationKind: 'RAIL_COLLISION',
          reason: 'Rail collides with a completed territory circuit.',
        };
      }
    }
  }

  // If closing, verify non-zero area (no flat degenerate loop)
  if (isClosingMove) {
    const area = computePolygonArea(draftPath);
    if (area < 0.01) {
      return {
        valid: false,
        violationKind: 'ZERO_AREA',
        reason: 'Closed rails must enclose a non-zero territory area.',
      };
    }
  }

  // --- CHARGED NODE COLLISION / ARC CHECKS ---
  // 1. Collect all vertices on the current straight rail span (including collinear continuation from previous segments)
  const straightSpanPoints: GridPoint[] = [...latticePts];
  // Walk backwards in draftPath while segments are collinear in the same direction
  let tailIdx = draftPath.length - 1;
  while (tailIdx >= 1) {
    const prev = draftPath[tailIdx - 1];
    const curr = draftPath[tailIdx];
    if (isCollinearDirection(prev, curr, to)) {
      const extraPts = getCollinearLatticePoints(prev, curr);
      for (const ep of extraPts) {
        if (!straightSpanPoints.some((sp) => pointsEqual(sp, ep))) {
          straightSpanPoints.push(ep);
        }
      }
      tailIdx--;
    } else {
      break;
    }
  }
  // If closing, also walk forward from draftPath[0] if collinear with (from -> to)
  if (isClosingMove && draftPath.length >= 2) {
    let headIdx = 0;
    while (headIdx < draftPath.length - 1) {
      const c0 = draftPath[headIdx];
      const c1 = draftPath[headIdx + 1];
      if (isCollinearDirection(from, c0, c1)) {
        const extraPts = getCollinearLatticePoints(c0, c1);
        for (const ep of extraPts) {
          if (!straightSpanPoints.some((sp) => pointsEqual(sp, ep))) {
            straightSpanPoints.push(ep);
          }
        }
        headIdx++;
      } else {
        break;
      }
    }
  }

  const touchedNodesOnStraightSpan = level.chargedNodes.filter((node) =>
    straightSpanPoints.some((pt) => pt.x === node.x && pt.y === node.y)
  );

  // Check if any polarity appears >= 2 times on the same straight rail
  const byPolarityStraight = new Map<ChargePolarity, ChargedNode[]>();
  for (const node of touchedNodesOnStraightSpan) {
    const list = byPolarityStraight.get(node.charge) ?? [];
    list.push(node);
    byPolarityStraight.set(node.charge, list);
  }
  for (const [polarity, nodes] of byPolarityStraight.entries()) {
    if (nodes.length >= 2) {
      return {
        valid: false,
        violationKind: 'CHARGE_ARC_STRAIGHT',
        isChargeViolation: true,
        conflictingNodes: nodes,
        reason: `Charge Arc: Two ${getChargeLabel(polarity)} nodes cannot touch the same rail.`,
      };
    }
  }

  // 2. Level 2 Strict Continuous-Circuit Rule:
  // No two identically charged nodes may touch anywhere on the same connected rail circuit.
  if (level.strictLoopChargeRule) {
    const allLoopPoints: GridPoint[] = [];
    for (let i = 0; i < draftPath.length - 1; i++) {
      for (const pt of getCollinearLatticePoints(draftPath[i], draftPath[i + 1])) {
        if (!allLoopPoints.some((ap) => pointsEqual(ap, pt))) {
          allLoopPoints.push(pt);
        }
      }
    }
    for (const pt of latticePts) {
      if (!allLoopPoints.some((ap) => pointsEqual(ap, pt))) {
        allLoopPoints.push(pt);
      }
    }

    const touchedNodesOnLoop = level.chargedNodes.filter((node) =>
      allLoopPoints.some((pt) => pt.x === node.x && pt.y === node.y)
    );
    const byPolarityLoop = new Map<ChargePolarity, ChargedNode[]>();
    for (const node of touchedNodesOnLoop) {
      const list = byPolarityLoop.get(node.charge) ?? [];
      list.push(node);
      byPolarityLoop.set(node.charge, list);
    }
    for (const [polarity, nodes] of byPolarityLoop.entries()) {
      if (nodes.length >= 2) {
        return {
          valid: false,
          violationKind: 'CHARGE_ARC_LOOP',
          isChargeViolation: true,
          conflictingNodes: nodes,
          reason: `Circuit Overload: This rail circuit already touches a ${getChargeLabel(polarity)} node.`,
        };
      }
    }
  }

  return { valid: true };
}
