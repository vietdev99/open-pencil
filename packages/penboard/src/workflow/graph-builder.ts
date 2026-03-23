/**
 * Workflow graph builder.
 *
 * Converts SceneGraph + PenBoardMetadataStore into a pure WorkflowGraph
 * containing screen/entity nodes and connection/binding/relation edges.
 *
 * Ported from v1.1 src/services/workflow/graph-builder.ts,
 * adapted for v2.0 SceneGraph + PenBoardMetadataStore API.
 */
import type { SceneGraph, SceneNode } from '@penboard/core'
import type { PenBoardMetadataStore } from '../metadata-store'
import { getNodeData } from '../plugin-data'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface WorkflowNode {
  id: string
  label: string
  type: 'screen' | 'entity'
}

export interface WorkflowEdge {
  source: string
  target: string
  type: 'connection' | 'data-binding' | 'entity-relation'
  label?: string
}

export interface WorkflowGraph {
  nodes: WorkflowNode[]
  edges: WorkflowEdge[]
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Recursively collect unique entity IDs that are data-bound to nodes
 * within a page subtree.
 */
function collectBoundEntities(
  graph: SceneGraph,
  nodeId: string
): Set<string> {
  const entityIds = new Set<string>()
  const stack: string[] = [nodeId]

  while (stack.length > 0) {
    const currentId = stack.pop()!
    const node = graph.getNode(currentId)
    if (!node) continue

    const data = getNodeData(node)
    if (data.dataBinding?.entityId) {
      entityIds.add(data.dataBinding.entityId)
    }

    // Push children for recursive walk
    const children = graph.getChildren(currentId)
    for (const child of children) {
      stack.push(child.id)
    }
  }

  return entityIds
}

// ---------------------------------------------------------------------------
// buildWorkflowGraph
// ---------------------------------------------------------------------------

/**
 * Build a workflow graph from SceneGraph pages and MetadataStore data.
 *
 * Nodes: screen pages (type 'screen'), ERD pages (type 'entity'), data entities (type 'entity').
 * Edges: screen connections, data bindings (page -> entity), entity relations.
 */
export function buildWorkflowGraph(
  graph: SceneGraph,
  metadataStore: PenBoardMetadataStore
): WorkflowGraph {
  const nodes: WorkflowNode[] = []
  const edges: WorkflowEdge[] = []

  // --- Page nodes ---
  const pages = graph.getPages()
  const pageIds = new Set<string>()

  for (const page of pages) {
    const pageType = metadataStore.getPageType(page.id)

    // Skip component pages
    if (pageType === 'component') continue

    // ERD pages become entity-type nodes (v1.1 behavior)
    const nodeType = pageType === 'erd' ? 'entity' : 'screen'
    nodes.push({ id: page.id, label: page.name, type: nodeType })
    pageIds.add(page.id)
  }

  // --- Data entity nodes ---
  const entities = metadataStore.getEntities()
  const entityIdSet = new Set<string>()

  for (const entity of entities) {
    nodes.push({ id: entity.id, label: entity.name, type: 'entity' })
    entityIdSet.add(entity.id)
  }

  // --- Connection edges (deduplicated by source->target pair) ---
  const connections = metadataStore.getConnections()
  const seenConnPairs = new Set<string>()

  for (const conn of connections) {
    // Only include if both source and target pages exist in graph
    if (!pageIds.has(conn.sourcePageId) || !pageIds.has(conn.targetPageId)) continue

    const pairKey = `${conn.sourcePageId}->${conn.targetPageId}`
    if (seenConnPairs.has(pairKey)) continue
    seenConnPairs.add(pairKey)

    edges.push({
      source: conn.sourcePageId,
      target: conn.targetPageId,
      type: 'connection',
      label: `${conn.triggerEvent} -> ${conn.transitionType}`,
    })
  }

  // --- Data binding edges (page -> entity, one per unique pair) ---
  const seenBindingPairs = new Set<string>()

  for (const page of pages) {
    const pageType = metadataStore.getPageType(page.id)
    if (pageType === 'component') continue

    const boundEntityIds = collectBoundEntities(graph, page.id)

    for (const entityId of boundEntityIds) {
      if (!entityIdSet.has(entityId)) continue

      const pairKey = `${page.id}->${entityId}`
      if (seenBindingPairs.has(pairKey)) continue
      seenBindingPairs.add(pairKey)

      edges.push({
        source: page.id,
        target: entityId,
        type: 'data-binding',
      })
    }
  }

  // --- Entity relation edges (undirected, deduplicated) ---
  const seenRelPairs = new Set<string>()

  for (const entity of entities) {
    for (const field of entity.fields) {
      if (field.type === 'relation' && field.relationEntityId) {
        // Sort IDs for undirected dedup
        const pair = [entity.id, field.relationEntityId].sort()
        const pairKey = `${pair[0]}<=>${pair[1]}`

        if (seenRelPairs.has(pairKey)) continue
        seenRelPairs.add(pairKey)

        edges.push({
          source: pair[0],
          target: pair[1],
          type: 'entity-relation',
        })
      }
    }
  }

  return { nodes, edges }
}

// ---------------------------------------------------------------------------
// filterGraphByFocus
// ---------------------------------------------------------------------------

/**
 * Filter a workflow graph to show only the active page, its 1-hop neighbors,
 * and data entities connected to visible pages.
 */
export function filterGraphByFocus(
  graph: WorkflowGraph,
  activePageId: string
): WorkflowGraph {
  // Find 1-hop neighbor IDs via edges
  const neighborIds = new Set<string>()
  neighborIds.add(activePageId)

  for (const edge of graph.edges) {
    if (edge.source === activePageId) {
      neighborIds.add(edge.target)
    }
    if (edge.target === activePageId) {
      neighborIds.add(edge.source)
    }
  }

  // Include data entities connected to any visible page
  const visiblePageIds = new Set(neighborIds)
  for (const edge of graph.edges) {
    if (edge.type === 'data-binding' || edge.type === 'entity-relation') {
      if (visiblePageIds.has(edge.source)) {
        neighborIds.add(edge.target)
      }
      if (visiblePageIds.has(edge.target)) {
        neighborIds.add(edge.source)
      }
    }
  }

  // Filter nodes
  const filteredNodes = graph.nodes.filter((n) => neighborIds.has(n.id))

  // Filter edges: both endpoints must be visible
  const visibleIds = new Set(filteredNodes.map((n) => n.id))
  const filteredEdges = graph.edges.filter(
    (e) => visibleIds.has(e.source) && visibleIds.has(e.target)
  )

  return { nodes: filteredNodes, edges: filteredEdges }
}
