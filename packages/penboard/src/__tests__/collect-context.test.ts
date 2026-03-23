import { describe, test, expect } from 'bun:test'
import { SceneGraph } from '@penboard/core'
import { getNodeData, setNodeData } from '../plugin-data'
import { collectContext } from '../context/collect-context'

function pageId(graph: SceneGraph): string {
  return graph.getPages()[0].id
}

/**
 * Helper: create a graph with a known hierarchy for testing.
 * Structure: Document (root) > Page (CANVAS) > MainFrame (FRAME) > CardGroup (GROUP) > Button (RECTANGLE)
 *                                             > Title (TEXT)
 */
function createTestGraph() {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]
  const frame = graph.createNode('FRAME', page.id, { name: 'MainFrame' })
  const group = graph.createNode('GROUP', frame.id, { name: 'CardGroup' })
  const rect = graph.createNode('RECTANGLE', group.id, { name: 'Button' })
  const text = graph.createNode('TEXT', frame.id, { name: 'Title' })
  return { graph, page, frame, group, rect, text }
}

describe('collectContext', () => {
  test('returns empty array for empty selectedIds', () => {
    const { graph } = createTestGraph()
    const result = collectContext(graph, [])
    expect(result).toEqual([])
  })

  test('returns empty array when selected node has no context', () => {
    const { graph, rect } = createTestGraph()
    const result = collectContext(graph, [rect.id])
    expect(result).toEqual([])
  })

  test('returns entry with depth=0 for selected node with context', () => {
    const { graph, rect } = createTestGraph()
    setNodeData(graph, rect.id, { context: 'Primary CTA button' })

    const result = collectContext(graph, [rect.id])
    expect(result).toHaveLength(1)
    expect(result[0].nodeId).toBe(rect.id)
    expect(result[0].nodeName).toBe('Button')
    expect(result[0].nodeType).toBe('RECTANGLE')
    expect(result[0].context).toBe('Primary CTA button')
    expect(result[0].depth).toBe(0)
  })

  test('returns parent context at depth=1 when parent has context', () => {
    const { graph, group, rect } = createTestGraph()
    setNodeData(graph, group.id, { context: 'Card group for products' })
    setNodeData(graph, rect.id, { context: 'Primary CTA button' })

    const result = collectContext(graph, [rect.id])
    expect(result).toHaveLength(2)

    // Ancestors come first (sorted by depth descending), then selected
    const ancestor = result.find((e) => e.depth === 1)
    expect(ancestor).toBeDefined()
    expect(ancestor!.nodeId).toBe(group.id)
    expect(ancestor!.context).toBe('Card group for products')

    const selected = result.find((e) => e.depth === 0)
    expect(selected).toBeDefined()
    expect(selected!.nodeId).toBe(rect.id)
  })

  test('walks up to grandparent (depth=2) collecting all ancestor contexts', () => {
    const { graph, frame, group, rect } = createTestGraph()
    setNodeData(graph, frame.id, { context: 'Main content frame' })
    setNodeData(graph, group.id, { context: 'Card group for products' })
    setNodeData(graph, rect.id, { context: 'Primary CTA button' })

    const result = collectContext(graph, [rect.id])
    expect(result).toHaveLength(3)

    // Ancestors sorted by depth descending (deepest first = farthest from selected)
    const depths = result.map((e) => e.depth)
    // frame is depth 2, group is depth 1, rect is depth 0
    expect(depths).toEqual([2, 1, 0])
    expect(result[0].nodeName).toBe('MainFrame')
    expect(result[1].nodeName).toBe('CardGroup')
    expect(result[2].nodeName).toBe('Button')
  })

  test('stops at root (does not include Document node)', () => {
    const { graph, page, frame, rect } = createTestGraph()
    // Set context on every level including the page (CANVAS)
    setNodeData(graph, page.id, { context: 'Main page' })
    setNodeData(graph, frame.id, { context: 'Main frame' })
    setNodeData(graph, rect.id, { context: 'Button' })

    const result = collectContext(graph, [rect.id])

    // Should include page (CANVAS) and frame as ancestors, but NOT root (Document)
    const nodeIds = result.map((e) => e.nodeId)
    expect(nodeIds).toContain(page.id)
    expect(nodeIds).toContain(frame.id)
    expect(nodeIds).toContain(rect.id)
    expect(nodeIds).not.toContain(graph.rootId)
  })

  test('deduplicates shared ancestors when multiple nodes selected', () => {
    const { graph, frame, group, rect, text } = createTestGraph()
    setNodeData(graph, frame.id, { context: 'Main content frame' })
    setNodeData(graph, rect.id, { context: 'Button' })
    setNodeData(graph, text.id, { context: 'Title text' })

    // Both rect and text share frame as ancestor
    const result = collectContext(graph, [rect.id, text.id])

    // frame should appear only once as ancestor
    const frameEntries = result.filter((e) => e.nodeId === frame.id)
    expect(frameEntries).toHaveLength(1)

    // Both selected nodes should be present
    const selectedEntries = result.filter((e) => e.depth === 0)
    expect(selectedEntries).toHaveLength(2)
  })

  test('handles node with context but parent without (gap in chain)', () => {
    const { graph, frame, rect } = createTestGraph()
    // frame has context, group does NOT, rect has context
    setNodeData(graph, frame.id, { context: 'Main frame' })
    // group has no context (gap)
    setNodeData(graph, rect.id, { context: 'Button' })

    const result = collectContext(graph, [rect.id])
    expect(result).toHaveLength(2)

    // frame should still be found as ancestor (depth=2, skipping group)
    const frameEntry = result.find((e) => e.nodeId === frame.id)
    expect(frameEntry).toBeDefined()
    expect(frameEntry!.depth).toBe(2)

    // rect at depth 0
    const rectEntry = result.find((e) => e.nodeId === rect.id)
    expect(rectEntry).toBeDefined()
    expect(rectEntry!.depth).toBe(0)
  })
})

describe('pluginData context persistence', () => {
  test('setNodeData + getNodeData round-trip preserves context string', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'TestFrame' })

    setNodeData(graph, frame.id, { context: 'Navigation bar with dropdown menus' })

    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.context).toBe('Navigation bar with dropdown menus')
  })

  test('setNodeData with undefined context removes the field', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'TestFrame' })

    // First set a context
    setNodeData(graph, frame.id, { context: 'Some context' })
    expect(getNodeData(graph.getNode(frame.id)!).context).toBe('Some context')

    // Then remove it by setting undefined
    setNodeData(graph, frame.id, { context: undefined })
    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.context).toBeUndefined()
    expect('context' in data).toBe(false)
  })
})
