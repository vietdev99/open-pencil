/**
 * Node flattening for v1.1 PenNode tree -> v2.0 flat Map.
 *
 * Recursively walks a nested PenNode[] tree and produces a flat Map<id, FlatNode>
 * where each node has a `parentId` field pointing to its parent, and no `children` array.
 */

import type { DataBinding } from '../types/data-binding'
import type { ComponentArgument, ArgumentBinding } from '../types/component-args'

/**
 * A v1.1 PenNode (input) with nested children.
 * This is a loose type that accepts any v1.1 node shape.
 */
export interface PenNodeV1 {
  id: string
  type: string
  name?: string
  role?: string
  context?: string
  x?: number
  y?: number
  rotation?: number
  opacity?: number | string
  enabled?: boolean | string
  visible?: boolean
  locked?: boolean
  flipX?: boolean
  flipY?: boolean
  theme?: Record<string, string>
  dataBinding?: DataBinding
  width?: number | string
  height?: number | string
  layout?: string
  gap?: number | string
  padding?: number | [number, number] | [number, number, number, number] | string
  justifyContent?: string
  alignItems?: string
  clipContent?: boolean
  cornerRadius?: number | [number, number, number, number]
  fill?: any[]
  fills?: any[]
  stroke?: any
  effects?: any[]
  content?: string | any[]
  fontFamily?: string
  fontSize?: number
  fontWeight?: number | string
  fontStyle?: string
  letterSpacing?: number
  lineHeight?: number
  textAlign?: string
  textAlignVertical?: string
  textGrowth?: string
  underline?: boolean
  strikethrough?: boolean
  src?: string
  objectFit?: string
  d?: string
  iconId?: string
  polygonCount?: number
  x2?: number
  y2?: number
  iconFontName?: string
  iconFontFamily?: string
  innerRadius?: number
  startAngle?: number
  sweepAngle?: number
  // Component fields
  reusable?: boolean
  slot?: string[]
  arguments?: ComponentArgument[]
  argumentBindings?: Record<string, ArgumentBinding[]>
  // Ref fields
  ref?: string
  referenceId?: string
  descendants?: Record<string, any>
  argumentValues?: Record<string, string | number | boolean>
  // Image fields
  exposure?: number
  contrast?: number
  saturation?: number
  temperature?: number
  tint?: number
  highlights?: number
  shadows?: number
  // Nested children
  children?: PenNodeV1[]
}

/**
 * A flattened node (output) with parentId and no children.
 */
export interface FlatNode {
  id: string
  type: string
  parentId: string
  [key: string]: unknown
}

/**
 * Flatten a nested PenNode[] tree into a flat Map<id, FlatNode>.
 *
 * Each node gets a `parentId` field, and the `children` array is removed.
 * Child IDs are NOT stored on the parent (the SceneGraph reconstructs the tree from parentId).
 *
 * @param nodes - Array of v1.1 PenNode objects with nested children
 * @param parentId - The parent ID for top-level nodes (page ID or default page ID)
 * @param target - The Map to populate (allows accumulating nodes from multiple pages)
 */
export function flattenNodesToMap(
  nodes: PenNodeV1[],
  parentId: string,
  target: Map<string, FlatNode>
): void {
  for (const node of nodes) {
    const { children, ...rest } = node
    const flatNode: FlatNode = {
      ...rest,
      parentId,
    }
    target.set(node.id, flatNode)

    // Recurse into children
    if (children && children.length > 0) {
      flattenNodesToMap(children, node.id, target)
    }
  }
}
