import { describe, test, expect } from 'bun:test'

import {
  findClosestEdge,
  computeConnectionWaypoints,
  spreadAnchors,
  sampleBezierPoints,
  pointNearBezier,
  type Rect,
  type Point,
} from '../connection-math'

describe('findClosestEdge', () => {
  test('rects side by side horizontally -> right/left', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 300, y: 0, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('right')
    expect(result.targetEdge).toBe('left')
  })

  test('rects side by side horizontally reversed -> left/right', () => {
    const source: Rect = { x: 300, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('left')
    expect(result.targetEdge).toBe('right')
  })

  test('rects stacked vertically -> bottom/top', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 0, y: 300, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('bottom')
    expect(result.targetEdge).toBe('top')
  })

  test('rects stacked vertically reversed -> top/bottom', () => {
    const source: Rect = { x: 0, y: 300, w: 100, h: 100 }
    const target: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('top')
    expect(result.targetEdge).toBe('bottom')
  })

  test('rects diagonal (more horizontal) -> right/left', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 400, y: 100, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('right')
    expect(result.targetEdge).toBe('left')
  })

  test('same horizontal line -> right/left not top/bottom', () => {
    const source: Rect = { x: 0, y: 100, w: 100, h: 100 }
    const target: Rect = { x: 200, y: 100, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    expect(result.sourceEdge).toBe('right')
    expect(result.targetEdge).toBe('left')
  })

  test('overlapping rects -> fallback to right/left', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 50, y: 50, w: 100, h: 100 }
    const result = findClosestEdge(source, target)
    // Should still return valid edges
    expect(['top', 'right', 'bottom', 'left']).toContain(result.sourceEdge)
    expect(['top', 'right', 'bottom', 'left']).toContain(result.targetEdge)
  })
})

describe('computeConnectionWaypoints', () => {
  test('start point on source right edge, end point on target left edge', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 300, y: 0, w: 100, h: 100 }
    const wp = computeConnectionWaypoints(source, target)

    // Start should be on right edge of source (x = 100)
    expect(wp.start.x).toBe(100)
    expect(wp.start.y).toBe(50) // center y

    // End should be on left edge of target (x = 300)
    expect(wp.end.x).toBe(300)
    expect(wp.end.y).toBe(50) // center y
  })

  test('control points create smooth curve with offset', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 300, y: 0, w: 100, h: 100 }
    const wp = computeConnectionWaypoints(source, target)

    // Control points should be offset from start/end in the direction perpendicular to edge
    // For right edge: cp1.x > start.x
    expect(wp.cp1.x).toBeGreaterThan(wp.start.x)
    // For left edge: cp2.x < end.x
    expect(wp.cp2.x).toBeLessThan(wp.end.x)
  })

  test('vertical layout produces vertical control points', () => {
    const source: Rect = { x: 0, y: 0, w: 100, h: 100 }
    const target: Rect = { x: 0, y: 300, w: 100, h: 100 }
    const wp = computeConnectionWaypoints(source, target)

    // Start on bottom edge
    expect(wp.start.y).toBe(100)
    expect(wp.start.x).toBe(50) // center x

    // End on top edge
    expect(wp.end.y).toBe(300)
    expect(wp.end.x).toBe(50) // center x

    // cp1 below start, cp2 above end
    expect(wp.cp1.y).toBeGreaterThan(wp.start.y)
    expect(wp.cp2.y).toBeLessThan(wp.end.y)
  })
})

describe('spreadAnchors', () => {
  test('single connection returns center', () => {
    const result = spreadAnchors(50, 100, 1, 0)
    expect(result).toBe(50)
  })

  test('2 connections spread evenly', () => {
    const pos0 = spreadAnchors(50, 100, 2, 0)
    const pos1 = spreadAnchors(50, 100, 2, 1)
    // Should be symmetric around center
    expect(pos0).toBeLessThan(50)
    expect(pos1).toBeGreaterThan(50)
    // Equal distance from center
    expect(Math.abs(50 - pos0)).toBeCloseTo(Math.abs(pos1 - 50), 5)
  })

  test('3 connections spread with equal gaps', () => {
    const pos0 = spreadAnchors(50, 100, 3, 0)
    const pos1 = spreadAnchors(50, 100, 3, 1)
    const pos2 = spreadAnchors(50, 100, 3, 2)

    expect(pos0).toBeLessThan(pos1)
    expect(pos1).toBeLessThan(pos2)

    // Equal spacing
    const gap1 = pos1 - pos0
    const gap2 = pos2 - pos1
    expect(gap1).toBeCloseTo(gap2, 5)
  })
})

describe('sampleBezierPoints', () => {
  test('returns exactly numSamples+1 points', () => {
    const start: Point = { x: 0, y: 0 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 100 }
    const points = sampleBezierPoints(start, cp1, cp2, end, 25)
    expect(points).toHaveLength(26) // 25 + 1
  })

  test('first point matches start', () => {
    const start: Point = { x: 10, y: 20 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 80 }
    const points = sampleBezierPoints(start, cp1, cp2, end)
    expect(points[0].x).toBeCloseTo(start.x, 5)
    expect(points[0].y).toBeCloseTo(start.y, 5)
  })

  test('last point matches end', () => {
    const start: Point = { x: 10, y: 20 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 80 }
    const points = sampleBezierPoints(start, cp1, cp2, end)
    const last = points[points.length - 1]
    expect(last.x).toBeCloseTo(end.x, 5)
    expect(last.y).toBeCloseTo(end.y, 5)
  })

  test('default numSamples is 25', () => {
    const start: Point = { x: 0, y: 0 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 100 }
    const points = sampleBezierPoints(start, cp1, cp2, end)
    expect(points).toHaveLength(26)
  })
})

describe('pointNearBezier', () => {
  test('point on curve returns true', () => {
    const start: Point = { x: 0, y: 0 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 100 }
    const points = sampleBezierPoints(start, cp1, cp2, end)

    // Test a point very close to start
    expect(pointNearBezier({ x: 1, y: 0 }, points)).toBe(true)
  })

  test('point far away returns false', () => {
    const start: Point = { x: 0, y: 0 }
    const cp1: Point = { x: 50, y: 0 }
    const cp2: Point = { x: 50, y: 100 }
    const end: Point = { x: 100, y: 100 }
    const points = sampleBezierPoints(start, cp1, cp2, end)

    expect(pointNearBezier({ x: 500, y: 500 }, points)).toBe(false)
  })

  test('threshold is respected', () => {
    const start: Point = { x: 0, y: 0 }
    const cp1: Point = { x: 100, y: 0 }
    const cp2: Point = { x: 0, y: 100 }
    const end: Point = { x: 100, y: 100 }
    const points = sampleBezierPoints(start, cp1, cp2, end, 100)

    // Point at 20px from start - should be within large threshold
    expect(pointNearBezier({ x: 0, y: 20 }, points, 25)).toBe(true)
    // Same point with very small threshold
    expect(pointNearBezier({ x: 0, y: 20 }, points, 1)).toBe(false)
  })
})
