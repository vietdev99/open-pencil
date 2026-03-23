/**
 * Mermaid diagram generator.
 *
 * Converts a WorkflowGraph into valid Mermaid flowchart syntax
 * with screen/entity class styles and three edge types.
 *
 * Ported from v1.1 src/services/workflow/mermaid-generator.ts.
 */
import type { WorkflowGraph, WorkflowEdge } from './graph-builder'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Escape special characters for Mermaid labels.
 * Mermaid uses quotes/angle brackets in its syntax, so we need to sanitize.
 */
function escapeLabel(text: string): string {
  return text
    .replace(/"/g, '#quot;')
    .replace(/</g, '#lt;')
    .replace(/>/g, '#gt;')
    .replace(/&/g, '#amp;')
}

/**
 * Escape only double quotes for edge labels (inside |"..."|).
 * Angle brackets are safe inside quoted edge labels.
 */
function escapeEdgeLabel(text: string): string {
  return text.replace(/"/g, '#quot;')
}

// ---------------------------------------------------------------------------
// Node syntax
// ---------------------------------------------------------------------------

function nodeToMermaid(id: string, label: string, type: 'screen' | 'entity'): string {
  const escaped = escapeLabel(label)
  if (type === 'entity') {
    // Cylinder shape for entity nodes
    return `  ${id}[("${escaped}")]:::entity`
  }
  // Rectangle shape for screen nodes
  return `  ${id}["${escaped}"]:::screen`
}

// ---------------------------------------------------------------------------
// Edge syntax
// ---------------------------------------------------------------------------

function edgeToMermaid(edge: WorkflowEdge): string {
  switch (edge.type) {
    case 'connection':
      return `  ${edge.source} -->|"${escapeEdgeLabel(edge.label ?? '')}"| ${edge.target}`
    case 'data-binding':
      return `  ${edge.source} -.-> ${edge.target}`
    case 'entity-relation':
      return `  ${edge.source} --- ${edge.target}`
  }
}

// ---------------------------------------------------------------------------
// Class definitions (Mermaid classDef syntax)
// ---------------------------------------------------------------------------

const CLASS_DEFS = [
  '  classDef screen fill:#4A90D9,stroke:#2C5F8A,color:#fff',
  '  classDef entity fill:#E8943A,stroke:#B06D1E,color:#fff',
]

// ---------------------------------------------------------------------------
// generateMermaid
// ---------------------------------------------------------------------------

/**
 * Generate a complete Mermaid flowchart from a WorkflowGraph.
 *
 * Returns valid Mermaid syntax string ready for rendering.
 * Returns a placeholder comment if the graph is empty.
 */
export function generateMermaid(graph: WorkflowGraph): string {
  if (graph.nodes.length === 0) {
    return '%% No pages or connections'
  }

  const lines: string[] = []

  // Header
  lines.push('flowchart LR')

  // Nodes
  for (const node of graph.nodes) {
    lines.push(nodeToMermaid(node.id, node.label, node.type))
  }

  // Edges
  for (const edge of graph.edges) {
    lines.push(edgeToMermaid(edge))
  }

  // Class definitions
  lines.push('')
  lines.push(...CLASS_DEFS)

  return lines.join('\n')
}
