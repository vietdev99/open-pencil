import type { SceneGraph } from '@penboard/core'
import { getNodeData } from '../plugin-data'

export interface ContextEntry {
  nodeId: string
  nodeName: string
  nodeType: string
  context: string
  /** 0 = selected, 1 = parent, 2 = grandparent, etc. */
  depth: number
}

/**
 * Collect context annotations for selected nodes + ancestors.
 * Walks up the tree from each selected node, collecting context from ancestors.
 * Returns entries ordered: ancestors (deepest first) then selected nodes.
 */
export function collectContext(
  graph: SceneGraph,
  selectedIds: string[]
): ContextEntry[] {
  const ancestorEntries = new Map<string, ContextEntry>()
  const selectedEntries: ContextEntry[] = []

  for (const id of selectedIds) {
    const node = graph.getNode(id)
    if (!node) continue

    // Collect selected node's own context
    const data = getNodeData(node)
    if (data.context) {
      selectedEntries.push({
        nodeId: node.id,
        nodeName: node.name,
        nodeType: node.type,
        context: data.context,
        depth: 0
      })
    }

    // Walk up to ancestors collecting context
    let currentId = node.parentId
    let depth = 1
    while (currentId) {
      const ancestor = graph.getNode(currentId)
      if (!ancestor) break
      // Stop at root (DOCUMENT node has no parentId, or we hit rootId)
      if (ancestor.id === graph.rootId) break

      if (!ancestorEntries.has(ancestor.id)) {
        const ancestorData = getNodeData(ancestor)
        if (ancestorData.context) {
          ancestorEntries.set(ancestor.id, {
            nodeId: ancestor.id,
            nodeName: ancestor.name,
            nodeType: ancestor.type,
            context: ancestorData.context,
            depth
          })
        }
      }

      currentId = ancestor.parentId
      depth++
    }
  }

  // Sort ancestors by depth descending (deepest first = farthest from root)
  const sortedAncestors = Array.from(ancestorEntries.values()).sort(
    (a, b) => b.depth - a.depth
  )

  return [...sortedAncestors, ...selectedEntries]
}
