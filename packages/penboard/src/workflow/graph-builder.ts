// Stub - RED phase: will be implemented in GREEN phase
import type { SceneGraph } from '@penboard/core'
import type { PenBoardMetadataStore } from '../metadata-store'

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

export function buildWorkflowGraph(
  _graph: SceneGraph,
  _metadataStore: PenBoardMetadataStore
): WorkflowGraph {
  return { nodes: [], edges: [] }
}

export function filterGraphByFocus(
  _graph: WorkflowGraph,
  _activePageId: string
): WorkflowGraph {
  return { nodes: [], edges: [] }
}
