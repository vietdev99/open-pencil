/**
 * Binding utility functions.
 *
 * Auto-mapping, text slot counting, and cascade cleanup utilities.
 */

import type { SceneGraph, SceneNode } from '@penboard/core'
import type { DataEntity } from '../types/data-entity'
import type { FieldMapping } from '../types/data-binding'
import { getNodeData, setNodeData } from '../plugin-data'

/**
 * Auto-map entity fields to text slot positions by index.
 * Maps positionally: col-0 -> field[0].id, col-1 -> field[1].id, etc.
 * Limited to min(textSlots, fields.length).
 */
export function buildAutoFieldMappings(
  entity: DataEntity,
  graph: SceneGraph,
  nodeId: string
): FieldMapping[] {
  const fields = entity.fields
  if (fields.length === 0) return []

  const slots = countTextSlots(graph, nodeId)
  const count = Math.min(slots, fields.length)
  const mappings: FieldMapping[] = []

  for (let i = 0; i < count; i++) {
    mappings.push({ slotKey: `col-${i}`, fieldId: fields[i].id })
  }

  return mappings
}

/**
 * Count TEXT-type descendants of a node (depth 2 max).
 * Walks direct children and their children (grandchildren).
 */
export function countTextSlots(
  graph: SceneGraph,
  nodeId: string
): number {
  const node = graph.getNode(nodeId)
  if (!node) return 0

  let count = 0
  for (const childId of node.childIds) {
    const child = graph.getNode(childId)
    if (!child) continue

    if (child.type === 'TEXT') {
      count++
    } else {
      // Depth 2: check grandchildren
      for (const gcId of child.childIds) {
        const gc = graph.getNode(gcId)
        if (gc && gc.type === 'TEXT') count++
      }
    }
  }

  return count
}

/**
 * Walk all nodes in the graph, clear dataBinding where entityId matches.
 * Used for cascade cleanup on entity deletion.
 */
export function clearBindingsForEntity(
  graph: SceneGraph,
  entityId: string
): void {
  for (const node of graph.getAllNodes()) {
    const data = getNodeData(node)
    if (data.dataBinding && data.dataBinding.entityId === entityId) {
      setNodeData(graph, node.id, { dataBinding: undefined })
    }
  }
}
