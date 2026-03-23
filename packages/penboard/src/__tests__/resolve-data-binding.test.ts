import { describe, test, expect } from 'bun:test'
import { SceneGraph } from '@penboard/core'
import { getNodeData, setNodeData } from '../plugin-data'
import { resolveDataBinding } from '../binding/resolve-data-binding'
import { buildAutoFieldMappings, countTextSlots, clearBindingsForEntity } from '../binding/binding-utils'
import type { DataEntity } from '../types/data-entity'
import type { DataBinding } from '../types/data-binding'

/**
 * Helper: create a graph with a parent frame containing TEXT children.
 * Structure: Document > Page > ParentFrame > [TEXT children]
 */
function createTestGraph(textCount: number) {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]
  const parent = graph.createNode('FRAME', page.id, { name: 'ParentFrame' })
  const textNodes: ReturnType<typeof graph.createNode>[] = []
  for (let i = 0; i < textCount; i++) {
    const t = graph.createNode('TEXT', parent.id, { name: `Text${i}`, text: `original-${i}` })
    textNodes.push(t)
  }
  return { graph, page, parent, textNodes }
}

/** Helper: create a DataEntity with fields and rows */
function createEntity(
  id: string,
  fieldNames: string[],
  rows: Record<string, unknown>[][] = []
): DataEntity {
  const fields = fieldNames.map((name, idx) => ({
    id: `field-${idx}`,
    name,
    type: 'text' as const,
  }))
  const dataRows = rows.map((rowValues, rIdx) => ({
    id: `row-${rIdx}`,
    values: Object.fromEntries(
      rowValues.map((val, fIdx) => [`field-${fIdx}`, val])
    ),
  }))
  return { id, name: `Entity-${id}`, fields, rows: dataRows }
}

// ─── resolveDataBinding ───

describe('resolveDataBinding', () => {
  test('returns empty Map for node without dataBinding', () => {
    const { graph, parent } = createTestGraph(2)
    const result = resolveDataBinding(graph, parent.id, [])
    expect(result).toBeInstanceOf(Map)
    expect(result.size).toBe(0)
  })

  test('returns empty Map when entity not found in entities array', () => {
    const { graph, parent } = createTestGraph(2)
    const binding: DataBinding = { entityId: 'nonexistent', fieldMappings: [{ fieldId: 'f1', slotKey: 'col-0' }] }
    setNodeData(graph, parent.id, { dataBinding: binding })

    const result = resolveDataBinding(graph, parent.id, [])
    expect(result.size).toBe(0)
  })

  test('returns empty Map when entity has no rows', () => {
    const { graph, parent } = createTestGraph(2)
    const entity = createEntity('e1', ['Name', 'Email'], [])
    const binding: DataBinding = {
      entityId: 'e1',
      fieldMappings: [{ fieldId: 'field-0', slotKey: 'col-0' }, { fieldId: 'field-1', slotKey: 'col-1' }],
    }
    setNodeData(graph, parent.id, { dataBinding: binding })

    const result = resolveDataBinding(graph, parent.id, [entity])
    expect(result.size).toBe(0)
  })

  test('returns Map with TEXT child ids -> row values for valid binding', () => {
    const { graph, parent, textNodes } = createTestGraph(2)
    const entity = createEntity('e1', ['Name', 'Email'], [
      [{ 'field-0': 'Alice', 'field-1': 'alice@test.com' }],
    ])
    // Fix: createEntity already constructs values from the inner record
    // Let's use a properly shaped entity
    const properEntity: DataEntity = {
      id: 'e1',
      name: 'Users',
      fields: [
        { id: 'field-0', name: 'Name', type: 'text' },
        { id: 'field-1', name: 'Email', type: 'text' },
      ],
      rows: [{ id: 'row-0', values: { 'field-0': 'Alice', 'field-1': 'alice@test.com' } }],
    }
    const binding: DataBinding = {
      entityId: 'e1',
      fieldMappings: [
        { fieldId: 'field-0', slotKey: 'col-0' },
        { fieldId: 'field-1', slotKey: 'col-1' },
      ],
    }
    setNodeData(graph, parent.id, { dataBinding: binding })

    const result = resolveDataBinding(graph, parent.id, [properEntity])
    expect(result.size).toBe(2)
    expect(result.get(textNodes[0].id)).toBe('Alice')
    expect(result.get(textNodes[1].id)).toBe('alice@test.com')
  })

  test('uses fieldMappings slotKey to determine which field maps to which text slot', () => {
    const { graph, parent, textNodes } = createTestGraph(2)
    const entity: DataEntity = {
      id: 'e1',
      name: 'Users',
      fields: [
        { id: 'field-name', name: 'Name', type: 'text' },
        { id: 'field-email', name: 'Email', type: 'text' },
      ],
      rows: [{ id: 'row-0', values: { 'field-name': 'Bob', 'field-email': 'bob@test.com' } }],
    }
    // Map col-0 -> email, col-1 -> name (reversed from field order)
    const binding: DataBinding = {
      entityId: 'e1',
      fieldMappings: [
        { fieldId: 'field-email', slotKey: 'col-0' },
        { fieldId: 'field-name', slotKey: 'col-1' },
      ],
    }
    setNodeData(graph, parent.id, { dataBinding: binding })

    const result = resolveDataBinding(graph, parent.id, [entity])
    expect(result.get(textNodes[0].id)).toBe('bob@test.com')
    expect(result.get(textNodes[1].id)).toBe('Bob')
  })

  test('handles nested children (frame > text) recursively', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const parent = graph.createNode('FRAME', page.id, { name: 'Parent' })
    const innerFrame = graph.createNode('FRAME', parent.id, { name: 'InnerFrame' })
    const text1 = graph.createNode('TEXT', innerFrame.id, { name: 'NestedText', text: 'placeholder' })

    const entity: DataEntity = {
      id: 'e1',
      name: 'Items',
      fields: [{ id: 'f1', name: 'Title', type: 'text' }],
      rows: [{ id: 'r1', values: { f1: 'Resolved Title' } }],
    }
    const binding: DataBinding = {
      entityId: 'e1',
      fieldMappings: [{ fieldId: 'f1', slotKey: 'col-0' }],
    }
    setNodeData(graph, parent.id, { dataBinding: binding })

    const result = resolveDataBinding(graph, parent.id, [entity])
    expect(result.size).toBe(1)
    expect(result.get(text1.id)).toBe('Resolved Title')
  })
})

// ─── buildAutoFieldMappings ───

describe('buildAutoFieldMappings', () => {
  test('returns positional mappings (col-0 -> field[0].id, col-1 -> field[1].id)', () => {
    const { graph, parent } = createTestGraph(3)
    const entity: DataEntity = {
      id: 'e1',
      name: 'Users',
      fields: [
        { id: 'f-name', name: 'Name', type: 'text' },
        { id: 'f-email', name: 'Email', type: 'text' },
        { id: 'f-age', name: 'Age', type: 'number' },
      ],
      rows: [],
    }

    const mappings = buildAutoFieldMappings(entity, graph, parent.id)
    expect(mappings).toHaveLength(3)
    expect(mappings[0]).toEqual({ slotKey: 'col-0', fieldId: 'f-name' })
    expect(mappings[1]).toEqual({ slotKey: 'col-1', fieldId: 'f-email' })
    expect(mappings[2]).toEqual({ slotKey: 'col-2', fieldId: 'f-age' })
  })

  test('limits to min(textSlots, fields.length) mappings', () => {
    // 2 text nodes but 4 fields -> only 2 mappings
    const { graph, parent } = createTestGraph(2)
    const entity: DataEntity = {
      id: 'e1',
      name: 'Users',
      fields: [
        { id: 'f1', name: 'A', type: 'text' },
        { id: 'f2', name: 'B', type: 'text' },
        { id: 'f3', name: 'C', type: 'text' },
        { id: 'f4', name: 'D', type: 'text' },
      ],
      rows: [],
    }

    const mappings = buildAutoFieldMappings(entity, graph, parent.id)
    expect(mappings).toHaveLength(2)
    expect(mappings[0].fieldId).toBe('f1')
    expect(mappings[1].fieldId).toBe('f2')
  })
})

// ─── countTextSlots ───

describe('countTextSlots', () => {
  test('counts TEXT children at depth 1 and 2', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const parent = graph.createNode('FRAME', page.id, { name: 'Parent' })
    graph.createNode('TEXT', parent.id, { name: 'T1' })           // depth 1
    graph.createNode('RECTANGLE', parent.id, { name: 'R1' })      // not text
    const inner = graph.createNode('FRAME', parent.id, { name: 'Inner' })
    graph.createNode('TEXT', inner.id, { name: 'T2' })             // depth 2
    graph.createNode('TEXT', inner.id, { name: 'T3' })             // depth 2

    const count = countTextSlots(graph, parent.id)
    expect(count).toBe(3) // T1 + T2 + T3
  })
})

// ─── clearBindingsForEntity ───

describe('clearBindingsForEntity', () => {
  test('removes dataBinding from nodes matching entityId', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const frame1 = graph.createNode('FRAME', page.id, { name: 'Frame1' })
    const frame2 = graph.createNode('FRAME', page.id, { name: 'Frame2' })
    const frame3 = graph.createNode('FRAME', page.id, { name: 'Frame3' })

    // Bind frame1 and frame3 to entity 'e1', frame2 to entity 'e2'
    setNodeData(graph, frame1.id, { dataBinding: { entityId: 'e1', fieldMappings: [] } })
    setNodeData(graph, frame2.id, { dataBinding: { entityId: 'e2', fieldMappings: [] } })
    setNodeData(graph, frame3.id, { dataBinding: { entityId: 'e1', fieldMappings: [] } })

    // Verify all have bindings
    expect(getNodeData(graph.getNode(frame1.id)!).dataBinding).toBeDefined()
    expect(getNodeData(graph.getNode(frame2.id)!).dataBinding).toBeDefined()
    expect(getNodeData(graph.getNode(frame3.id)!).dataBinding).toBeDefined()

    // Clear bindings for entity 'e1'
    clearBindingsForEntity(graph, 'e1')

    // frame1 and frame3 should have bindings cleared, frame2 unchanged
    expect(getNodeData(graph.getNode(frame1.id)!).dataBinding).toBeUndefined()
    expect(getNodeData(graph.getNode(frame2.id)!).dataBinding?.entityId).toBe('e2')
    expect(getNodeData(graph.getNode(frame3.id)!).dataBinding).toBeUndefined()
  })
})
