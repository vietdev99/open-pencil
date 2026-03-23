/**
 * Pure data binding resolution.
 *
 * Resolves a node's DataBinding against entities, returning a Map of
 * TEXT node IDs -> overridden text strings for canvas rendering.
 *
 * PURE FUNCTION: does not modify the graph.
 *
 * Design:
 * - Reads dataBinding from node's pluginData
 * - Walks childIds recursively, finding TEXT descendants
 * - Maps text slots positionally (col-0, col-1...) using fieldMappings
 * - Uses first entity row for single-row text replacement
 * - Returns empty Map when no binding, entity missing, or no rows
 */

import type { SceneGraph, SceneNode } from '@penboard/core'
import type { DataEntity } from '../types/data-entity'
import type { FieldMapping } from '../types/data-binding'
import { getNodeData } from '../plugin-data'

/**
 * Resolve data binding for a node, returning a Map of TEXT nodeId -> override text.
 * Walks childIds recursively, mapping field values from the first entity row
 * to TEXT descendants based on fieldMappings slot positions.
 */
export function resolveDataBinding(
  graph: SceneGraph,
  nodeId: string,
  entities: readonly DataEntity[]
): Map<string, string> {
  const result = new Map<string, string>()
  const node = graph.getNode(nodeId)
  if (!node) return result

  const data = getNodeData(node)
  if (!data.dataBinding) return result

  const { entityId, fieldMappings } = data.dataBinding
  const entity = entities.find((e) => e.id === entityId)
  if (!entity || entity.rows.length === 0) return result

  // Use first row for text override (single-row mode for TEXT nodes)
  const row = entity.rows[0]

  // Walk children recursively, collecting TEXT nodes positionally
  const slotIndex = { current: 0 }
  walkAndResolve(graph, node, fieldMappings, row.values, entity, slotIndex, result)

  return result
}

/**
 * Recursively walk children, mapping TEXT nodes to field values by slot position.
 */
function walkAndResolve(
  graph: SceneGraph,
  node: SceneNode,
  fieldMappings: FieldMapping[],
  rowValues: Record<string, unknown>,
  entity: DataEntity,
  slotIndex: { current: number },
  result: Map<string, string>
): void {
  for (const childId of node.childIds) {
    const child = graph.getNode(childId)
    if (!child) continue

    if (child.type === 'TEXT') {
      // Determine field for this slot position
      const slotKey = `col-${slotIndex.current}`
      const mapping = fieldMappings.find((m) => m.slotKey === slotKey)
      if (mapping) {
        const raw = rowValues[mapping.fieldId]
        if (raw != null) {
          result.set(child.id, String(raw))
        }
      }
      slotIndex.current++
    } else if (child.childIds.length > 0) {
      // Recurse into non-TEXT container children
      walkAndResolve(graph, child, fieldMappings, rowValues, entity, slotIndex, result)
    }
  }
}
