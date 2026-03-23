import { describe, test, expect } from 'bun:test'
import { generateMermaid } from '../workflow/mermaid-generator'
import type { WorkflowGraph } from '../workflow/graph-builder'

describe('generateMermaid', () => {
  test('empty graph returns placeholder text', () => {
    const graph: WorkflowGraph = { nodes: [], edges: [] }
    const result = generateMermaid(graph)
    expect(result).toContain('No pages or connections')
  })

  test('screen node generates ["..."]:::screen syntax', () => {
    const graph: WorkflowGraph = {
      nodes: [{ id: 'p1', label: 'Login', type: 'screen' }],
      edges: [],
    }
    const result = generateMermaid(graph)
    expect(result).toContain('p1["Login"]:::screen')
  })

  test('entity node generates [("...")]:::entity syntax (cylinder shape)', () => {
    const graph: WorkflowGraph = {
      nodes: [{ id: 'e1', label: 'Users', type: 'entity' }],
      edges: [],
    }
    const result = generateMermaid(graph)
    expect(result).toContain('e1[("Users")]:::entity')
  })

  test('connection edge generates -->|"label"| arrow', () => {
    const graph: WorkflowGraph = {
      nodes: [
        { id: 'p1', label: 'Home', type: 'screen' },
        { id: 'p2', label: 'About', type: 'screen' },
      ],
      edges: [{ source: 'p1', target: 'p2', type: 'connection', label: 'click -> push' }],
    }
    const result = generateMermaid(graph)
    expect(result).toContain('p1 -->|"click -> push"| p2')
  })

  test('data-binding edge generates -.-> dashed arrow', () => {
    const graph: WorkflowGraph = {
      nodes: [
        { id: 'p1', label: 'Home', type: 'screen' },
        { id: 'e1', label: 'Users', type: 'entity' },
      ],
      edges: [{ source: 'p1', target: 'e1', type: 'data-binding' }],
    }
    const result = generateMermaid(graph)
    expect(result).toContain('p1 -.-> e1')
  })

  test('entity-relation edge generates --- undirected line', () => {
    const graph: WorkflowGraph = {
      nodes: [
        { id: 'e1', label: 'Users', type: 'entity' },
        { id: 'e2', label: 'Posts', type: 'entity' },
      ],
      edges: [{ source: 'e1', target: 'e2', type: 'entity-relation' }],
    }
    const result = generateMermaid(graph)
    expect(result).toContain('e1 --- e2')
  })

  test('escapes special characters in labels', () => {
    const graph: WorkflowGraph = {
      nodes: [{ id: 'p1', label: 'Page "One" & <Two>', type: 'screen' }],
      edges: [],
    }
    const result = generateMermaid(graph)
    // Should escape quotes and angle brackets
    expect(result).not.toContain('"One"')
    expect(result).toContain('p1[')
    // The label should be present but escaped
    expect(result).toContain('screen')
  })
})
