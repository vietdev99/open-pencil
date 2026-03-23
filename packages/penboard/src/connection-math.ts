/**
 * Pure math functions for connection geometry.
 *
 * Computes bezier curves, closest edges, and anchor spreading
 * for screen-to-screen connections in the PenBoard storyboard.
 */

export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Point {
  x: number
  y: number
}

export type Edge = 'top' | 'right' | 'bottom' | 'left'

export interface BezierWaypoints {
  start: Point
  cp1: Point
  cp2: Point
  end: Point
}

/**
 * Determine which edges of source and target rects face each other,
 * based on the relative position of their centers.
 *
 * Uses aspect-ratio-normalized distance so that wide rects prefer
 * horizontal edges and tall rects prefer vertical edges.
 */
export function findClosestEdge(
  source: Rect,
  target: Rect
): { sourceEdge: Edge; targetEdge: Edge } {
  const sCx = source.x + source.w / 2
  const sCy = source.y + source.h / 2
  const tCx = target.x + target.w / 2
  const tCy = target.y + target.h / 2

  const dx = tCx - sCx
  const dy = tCy - sCy

  // Normalize by combined dimensions to account for aspect ratio
  const normDx = Math.abs(dx) / Math.max(source.w + target.w, 1)
  const normDy = Math.abs(dy) / Math.max(source.h + target.h, 1)

  if (normDx >= normDy) {
    // Horizontal connection
    if (dx >= 0) {
      return { sourceEdge: 'right', targetEdge: 'left' }
    } else {
      return { sourceEdge: 'left', targetEdge: 'right' }
    }
  } else {
    // Vertical connection
    if (dy >= 0) {
      return { sourceEdge: 'bottom', targetEdge: 'top' }
    } else {
      return { sourceEdge: 'top', targetEdge: 'bottom' }
    }
  }
}

/**
 * Get the midpoint of a rect edge.
 */
function edgeMidpoint(rect: Rect, edge: Edge): Point {
  switch (edge) {
    case 'top':
      return { x: rect.x + rect.w / 2, y: rect.y }
    case 'right':
      return { x: rect.x + rect.w, y: rect.y + rect.h / 2 }
    case 'bottom':
      return { x: rect.x + rect.w / 2, y: rect.y + rect.h }
    case 'left':
      return { x: rect.x, y: rect.y + rect.h / 2 }
  }
}

/**
 * Get the edge length for spreading anchors.
 */
function edgeLength(rect: Rect, edge: Edge): number {
  return edge === 'top' || edge === 'bottom' ? rect.w : rect.h
}

/**
 * Get the control point offset direction for an edge.
 * Returns a unit vector pointing outward from the edge.
 */
function edgeNormal(edge: Edge): Point {
  switch (edge) {
    case 'top':
      return { x: 0, y: -1 }
    case 'right':
      return { x: 1, y: 0 }
    case 'bottom':
      return { x: 0, y: 1 }
    case 'left':
      return { x: -1, y: 0 }
  }
}

/**
 * Compute cubic bezier control points for a smooth curve between two rects.
 *
 * If sourceIndex/sourceTotal or targetIndex/targetTotal are provided,
 * the anchor points are spread along the edge to avoid overlap.
 */
export function computeConnectionWaypoints(
  source: Rect,
  target: Rect,
  sourceIndex?: number,
  sourceTotal?: number,
  targetIndex?: number,
  targetTotal?: number
): BezierWaypoints {
  const { sourceEdge, targetEdge } = findClosestEdge(source, target)

  // Get base midpoints
  let start = edgeMidpoint(source, sourceEdge)
  let end = edgeMidpoint(target, targetEdge)

  // Apply anchor spreading if multiple connections share an edge
  if (sourceIndex !== undefined && sourceTotal !== undefined && sourceTotal > 1) {
    const len = edgeLength(source, sourceEdge)
    if (sourceEdge === 'top' || sourceEdge === 'bottom') {
      start = { x: spreadAnchors(start.x, len, sourceTotal, sourceIndex), y: start.y }
    } else {
      start = { x: start.x, y: spreadAnchors(start.y, len, sourceTotal, sourceIndex) }
    }
  }

  if (targetIndex !== undefined && targetTotal !== undefined && targetTotal > 1) {
    const len = edgeLength(target, targetEdge)
    if (targetEdge === 'top' || targetEdge === 'bottom') {
      end = { x: spreadAnchors(end.x, len, targetTotal, targetIndex), y: end.y }
    } else {
      end = { x: end.x, y: spreadAnchors(end.y, len, targetTotal, targetIndex) }
    }
  }

  // Compute control point offset: 40% of distance, minimum 40px
  const dist = Math.sqrt((end.x - start.x) ** 2 + (end.y - start.y) ** 2)
  const offset = Math.max(40, dist * 0.4)

  const sNorm = edgeNormal(sourceEdge)
  const tNorm = edgeNormal(targetEdge)

  const cp1: Point = {
    x: start.x + sNorm.x * offset,
    y: start.y + sNorm.y * offset,
  }

  const cp2: Point = {
    x: end.x + tNorm.x * offset,
    y: end.y + tNorm.y * offset,
  }

  return { start, cp1, cp2, end }
}

/**
 * Compute the offset position along an edge for a given connection index.
 *
 * When count=1, returns center. When count>1, evenly distributes
 * positions along the middle 60% of the edge to avoid crowding corners.
 *
 * @param center - Center coordinate of the edge (x for horizontal edges, y for vertical)
 * @param length - Total length of the edge
 * @param count - Number of connections sharing this edge
 * @param index - Index of the current connection (0-based)
 * @returns The offset position along the edge
 */
export function spreadAnchors(
  center: number,
  length: number,
  count: number,
  index: number
): number {
  if (count <= 1) return center

  // Use 60% of edge length for spreading to avoid corners
  const spreadLength = length * 0.6
  const start = center - spreadLength / 2
  const step = spreadLength / (count - 1)
  return start + step * index
}

/**
 * Sample points along a cubic bezier curve.
 *
 * B(t) = (1-t)^3*P0 + 3*(1-t)^2*t*P1 + 3*(1-t)*t^2*P2 + t^3*P3
 *
 * @param numSamples - Number of intervals (returns numSamples+1 points). Default 25.
 */
export function sampleBezierPoints(
  start: Point,
  cp1: Point,
  cp2: Point,
  end: Point,
  numSamples = 25
): Point[] {
  const points: Point[] = []

  for (let i = 0; i <= numSamples; i++) {
    const t = i / numSamples
    const mt = 1 - t

    const x =
      mt * mt * mt * start.x +
      3 * mt * mt * t * cp1.x +
      3 * mt * t * t * cp2.x +
      t * t * t * end.x

    const y =
      mt * mt * mt * start.y +
      3 * mt * mt * t * cp1.y +
      3 * mt * t * t * cp2.y +
      t * t * t * end.y

    points.push({ x, y })
  }

  return points
}

/**
 * Check if a point is within a threshold distance of any sampled bezier point.
 *
 * @param threshold - Maximum distance in pixels. Default 8.
 */
export function pointNearBezier(
  point: Point,
  bezierPoints: Point[],
  threshold = 8
): boolean {
  for (const bp of bezierPoints) {
    const dx = point.x - bp.x
    const dy = point.y - bp.y
    if (Math.sqrt(dx * dx + dy * dy) < threshold) {
      return true
    }
  }
  return false
}
