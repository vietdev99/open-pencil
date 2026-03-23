/**
 * CanvasKit drawing functions for screen connection overlays.
 *
 * Draws connection badges (node count indicators), bezier arrows
 * between connected screens, and off-screen navigation indicators.
 */

import type { SceneGraph } from '../scene-graph'
import type { Canvas, Path } from 'canvaskit-wasm'
import type { SkiaRenderer } from './renderer'
import { computeConnectionWaypoints, type Rect as MathRect } from '@penboard/penboard'

// --- Constants ---

const CONNECTION_BADGE_COLOR = { r: 0.231, g: 0.510, b: 0.965 } // #3b82f6 in 0-1 range
const CONNECTION_BADGE_RADIUS = 6
const CONNECTION_ARROW_COLOR = { r: 0.231, g: 0.510, b: 0.965 }
const CONNECTION_ARROW_WIDTH = 2
const CONNECTION_ARROW_HEAD_SIZE = 8
/** @internal Reserved for Plan 03 dim-on-hover feature */
export const CONNECTION_DIM_ALPHA = 0.15

/**
 * Draw a small circular badge at the top-right of a node indicating
 * the number of outgoing connections.
 *
 * Badge is rendered in screen space (fixed pixel size regardless of zoom).
 */
export function drawConnectionBadge(
  r: SkiaRenderer,
  canvas: Canvas,
  graph: SceneGraph,
  nodeId: string,
  connectionCount: number
): void {
  if (connectionCount <= 0) return

  const node = graph.getNode(nodeId)
  if (!node) return

  const ck = r.ck
  const abs = graph.getAbsolutePosition(nodeId)

  // Screen-space position: top-right corner of node
  const sx = (abs.x + node.width) * r.zoom + r.panX
  const sy = abs.y * r.zoom + r.panY

  // Badge center: offset inward from corner
  const bx = sx - 8
  const by = sy + 8

  // Lazy-init cached paint
  if (!r._connectionBadgePaint) {
    r._connectionBadgePaint = new ck.Paint()
    r._connectionBadgePaint.setAntiAlias(true)
    r._connectionBadgePaint.setStyle(ck.PaintStyle.Fill)
  }

  const paint = r._connectionBadgePaint
  paint.setColor(
    ck.Color4f(CONNECTION_BADGE_COLOR.r, CONNECTION_BADGE_COLOR.g, CONNECTION_BADGE_COLOR.b, 1)
  )

  // Draw filled circle
  canvas.drawCircle(bx, by, CONNECTION_BADGE_RADIUS, paint)

  // Draw count text if > 1
  if (connectionCount > 1 && r.sizeFont) {
    const text = String(connectionCount)
    const glyphIds = r.sizeFont.getGlyphIDs(text)
    const widths = r.sizeFont.getGlyphWidths(glyphIds)
    let textWidth = 0
    for (let i = 0; i < widths.length; i++) textWidth += widths[i]

    paint.setColor(ck.WHITE)
    canvas.drawText(text, bx - textWidth / 2, by + 3, paint, r.sizeFont)

    // Restore badge color for next use
    paint.setColor(
      ck.Color4f(CONNECTION_BADGE_COLOR.r, CONNECTION_BADGE_COLOR.g, CONNECTION_BADGE_COLOR.b, 1)
    )
  }
}

/**
 * Draw a bezier arrow between two world-space rectangles.
 *
 * Converts world rects to screen rects, computes bezier waypoints,
 * and draws the path with an optional arrowhead.
 */
export function drawConnectionArrow(
  r: SkiaRenderer,
  canvas: Canvas,
  sourceRect: MathRect,
  targetRect: MathRect,
  color?: { r: number; g: number; b: number },
  strokeWidth?: number,
  dashPattern?: number[]
): void {
  const ck = r.ck
  const c = color ?? CONNECTION_ARROW_COLOR
  const sw = strokeWidth ?? CONNECTION_ARROW_WIDTH

  // Convert world rects to screen rects
  const sScreen: MathRect = {
    x: sourceRect.x * r.zoom + r.panX,
    y: sourceRect.y * r.zoom + r.panY,
    w: sourceRect.w * r.zoom,
    h: sourceRect.h * r.zoom,
  }
  const tScreen: MathRect = {
    x: targetRect.x * r.zoom + r.panX,
    y: targetRect.y * r.zoom + r.panY,
    w: targetRect.w * r.zoom,
    h: targetRect.h * r.zoom,
  }

  // Compute bezier waypoints in screen space
  const wp = computeConnectionWaypoints(sScreen, tScreen)

  // Build path
  const path: Path = new ck.Path()
  path.moveTo(wp.start.x, wp.start.y)
  path.cubicTo(wp.cp1.x, wp.cp1.y, wp.cp2.x, wp.cp2.y, wp.end.x, wp.end.y)

  // Create stroke paint
  if (!r._connectionArrowPaint) {
    r._connectionArrowPaint = new ck.Paint()
    r._connectionArrowPaint.setAntiAlias(true)
    r._connectionArrowPaint.setStyle(ck.PaintStyle.Stroke)
  }

  const paint = r._connectionArrowPaint
  paint.setColor(ck.Color4f(c.r, c.g, c.b, 1))
  paint.setStrokeWidth(sw)

  if (dashPattern && dashPattern.length >= 2) {
    const effect = ck.PathEffect.MakeDash(dashPattern)
    paint.setPathEffect(effect)
  } else {
    paint.setPathEffect(null)
  }

  canvas.drawPath(path, paint)

  // Draw arrowhead at end point
  drawArrowhead(r, canvas, wp, c)

  path.delete()
}

/**
 * Draw a triangular arrowhead at the end of a bezier curve,
 * pointing along the curve tangent.
 */
function drawArrowhead(
  r: SkiaRenderer,
  canvas: Canvas,
  wp: ReturnType<typeof computeConnectionWaypoints>,
  color: { r: number; g: number; b: number }
): void {
  const ck = r.ck

  // Tangent at end: derivative of cubic bezier at t=1
  // B'(1) = 3 * (P3 - P2)
  const tx = wp.end.x - wp.cp2.x
  const ty = wp.end.y - wp.cp2.y
  const len = Math.sqrt(tx * tx + ty * ty)
  if (len < 0.001) return

  // Normalize tangent
  const nx = tx / len
  const ny = ty / len

  // Perpendicular
  const px = -ny
  const py = nx

  const size = CONNECTION_ARROW_HEAD_SIZE

  // Triangle points
  const tip = wp.end
  const left = {
    x: tip.x - nx * size + px * size * 0.4,
    y: tip.y - ny * size + py * size * 0.4,
  }
  const right = {
    x: tip.x - nx * size - px * size * 0.4,
    y: tip.y - ny * size - py * size * 0.4,
  }

  const path: Path = new ck.Path()
  path.moveTo(tip.x, tip.y)
  path.lineTo(left.x, left.y)
  path.lineTo(right.x, right.y)
  path.close()

  // Reuse badge paint for fill
  if (!r._connectionBadgePaint) {
    r._connectionBadgePaint = new ck.Paint()
    r._connectionBadgePaint.setAntiAlias(true)
    r._connectionBadgePaint.setStyle(ck.PaintStyle.Fill)
  }

  const paint = r._connectionBadgePaint
  paint.setColor(ck.Color4f(color.r, color.g, color.b, 1))
  canvas.drawPath(path, paint)

  path.delete()
}

/**
 * Draw a rounded pill indicator at the viewport edge showing the name
 * of an off-screen connected page and the direction to reach it.
 */
export function drawOffScreenIndicator(
  r: SkiaRenderer,
  canvas: Canvas,
  targetPageName: string,
  direction: 'left' | 'right' | 'top' | 'bottom',
  position: number
): void {
  const ck = r.ck

  if (!r.sizeFont) return

  // Measure text
  const glyphIds = r.sizeFont.getGlyphIDs(targetPageName)
  const widths = r.sizeFont.getGlyphWidths(glyphIds)
  let textWidth = 0
  for (let i = 0; i < widths.length; i++) textWidth += widths[i]

  const pillW = textWidth + 16
  const pillH = 20
  const pillR = 10

  // Compute pill position based on direction
  let px: number
  let py: number

  switch (direction) {
    case 'right':
      px = r.viewportWidth - pillW - 4
      py = position - pillH / 2
      break
    case 'left':
      px = 4
      py = position - pillH / 2
      break
    case 'bottom':
      px = position - pillW / 2
      py = r.viewportHeight - pillH - 4
      break
    case 'top':
      px = position - pillW / 2
      py = 4
      break
  }

  // Clamp to viewport
  px = Math.max(4, Math.min(px, r.viewportWidth - pillW - 4))
  py = Math.max(4, Math.min(py, r.viewportHeight - pillH - 4))

  // Lazy-init paint
  if (!r._connectionBadgePaint) {
    r._connectionBadgePaint = new ck.Paint()
    r._connectionBadgePaint.setAntiAlias(true)
    r._connectionBadgePaint.setStyle(ck.PaintStyle.Fill)
  }

  const paint = r._connectionBadgePaint

  // Draw pill background
  paint.setColor(
    ck.Color4f(CONNECTION_BADGE_COLOR.r, CONNECTION_BADGE_COLOR.g, CONNECTION_BADGE_COLOR.b, 0.9)
  )
  const rrect = ck.RRectXY(
    ck.LTRBRect(px, py, px + pillW, py + pillH),
    pillR,
    pillR
  )
  canvas.drawRRect(rrect, paint)

  // Draw text
  paint.setColor(ck.WHITE)
  canvas.drawText(
    targetPageName,
    px + 8,
    py + 14, // baseline offset
    paint,
    r.sizeFont
  )
}
