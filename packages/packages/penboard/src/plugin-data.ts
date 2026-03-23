/**
 * Per-node PenBoard metadata via SceneNode.pluginData.
 *
 * Uses the native Kiwi pluginData field (field 204) to store PenBoard-specific
 * data on each node. This data survives Kiwi encode/decode round-trips and
 * participates in undo/redo automatically.
 */
import type { SceneGraph, SceneNode } from '@penboard/core'
import type { PenBoardNodeExtensions } from './types/metadata'

export const PENBOARD_PLUGIN_ID = 'dev.penboard'
export const PENBOARD_KEY = 'penboard'
export const PENBOARD_COMPOSITE_KEY = `${PENBOARD_PLUGIN_ID}:${PENBOARD_KEY}`

/**
 * Read PenBoard extension data from a node's pluginData.
 */
export function getNodeData(node: SceneNode): PenBoardNodeExtensions {
  const raw = node.pluginData[PENBOARD_COMPOSITE_KEY]
  if (!raw) return {}
  try {
    return JSON.parse(raw) as PenBoardNodeExtensions
  } catch {
    return {}
  }
}

/**
 * Write PenBoard extension data to a node's pluginData via SceneGraph.
 * Merges with existing data (shallow merge at top level).
 * Emits 'node:updated' event for undo/redo integration.
 */
export function setNodeData(
  graph: SceneGraph,
  nodeId: string,
  data: Partial<PenBoardNodeExtensions>
): void {
  const node = graph.getNode(nodeId)
  if (!node) return
  const current = getNodeData(node)
  const merged = { ...current, ...data }
  // Remove undefined values
  for (const key of Object.keys(merged)) {
    if (merged[key as keyof PenBoardNodeExtensions] === undefined) {
      delete merged[key as keyof PenBoardNodeExtensions]
    }
  }
  const serialized = JSON.stringify(merged)
  graph.updateNode(nodeId, {
    pluginData: { ...node.pluginData, [PENBOARD_COMPOSITE_KEY]: serialized }
  })
}

/**
 * Remove all PenBoard extension data from a node.
 */
export function clearNodeData(graph: SceneGraph, nodeId: string): void {
  const node = graph.getNode(nodeId)
  if (!node) return
  if (!(PENBOARD_COMPOSITE_KEY in node.pluginData)) return
  const { [PENBOARD_COMPOSITE_KEY]: _, ...rest } = node.pluginData
  graph.updateNode(nodeId, { pluginData: rest })
}
