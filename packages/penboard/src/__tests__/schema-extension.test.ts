import { describe, test, expect } from 'bun:test'

import { SceneGraph } from '@penboard/core'
import {
  getNodeData,
  setNodeData,
  clearNodeData,
  PENBOARD_COMPOSITE_KEY,
} from '../plugin-data'
import { PenBoardMetadataStore, PENBOARD_SIDECAR_KEY } from '../metadata-store'
import type { ScreenConnection } from '../types/connection'
import type { DataEntity } from '../types/data-entity'
import type { DataBinding } from '../types/data-binding'

function pageId(graph: SceneGraph): string {
  return graph.getPages()[0].id
}

describe('SceneGraph PenBoard Extensions', () => {
  // --- Per-node pluginData tests ---

  test('should store and retrieve context field on a node', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'Navbar' })

    setNodeData(graph, frame.id, { context: 'Main navigation bar with logo and links' })

    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.context).toBe('Main navigation bar with logo and links')
  })

  test('should store and retrieve dataBinding field on a node', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'UserTable' })

    const binding: DataBinding = {
      entityId: 'entity-users',
      fieldMappings: [
        { fieldId: 'field-name', slotKey: 'col-0' },
        { fieldId: 'field-email', slotKey: 'col-1' },
      ],
    }
    setNodeData(graph, frame.id, { dataBinding: binding })

    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.dataBinding).toBeDefined()
    expect(data.dataBinding!.entityId).toBe('entity-users')
    expect(data.dataBinding!.fieldMappings).toHaveLength(2)
    expect(data.dataBinding!.fieldMappings[0].slotKey).toBe('col-0')
  })

  test('should merge multiple setNodeData calls', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'Card' })

    setNodeData(graph, frame.id, { context: 'Product card' })
    setNodeData(graph, frame.id, {
      dataBinding: { entityId: 'entity-1', fieldMappings: [] },
    })

    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.context).toBe('Product card')
    expect(data.dataBinding?.entityId).toBe('entity-1')
  })

  test('should clear node data', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'F' })

    setNodeData(graph, frame.id, { context: 'test' })
    expect(getNodeData(graph.getNode(frame.id)!).context).toBe('test')

    clearNodeData(graph, frame.id)
    const node = graph.getNode(frame.id)!
    expect(node.pluginData[PENBOARD_COMPOSITE_KEY]).toBeUndefined()
    expect(getNodeData(node).context).toBeUndefined()
  })

  test('should emit node:updated event when setting plugin data', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'F' })

    let emittedId = ''
    let emittedChanges: Record<string, unknown> = {}
    graph.emitter.on('node:updated', (id, changes) => {
      emittedId = id
      emittedChanges = changes as Record<string, unknown>
    })

    setNodeData(graph, frame.id, { context: 'test' })
    expect(emittedId).toBe(frame.id)
    expect(emittedChanges.pluginData).toBeDefined()
  })

  test('pluginData field exists on newly created nodes', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'F' })
    expect(frame.pluginData).toBeDefined()
    expect(Object.keys(frame.pluginData)).toHaveLength(0)
  })

  test('should store component arguments in pluginData', () => {
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'Button' })

    setNodeData(graph, frame.id, {
      arguments: [
        { id: 'arg-1', name: 'Label', type: 'text', defaultValue: 'Click me' },
        { id: 'arg-2', name: 'Variant', type: 'select', defaultValue: 'primary', options: ['primary', 'secondary'] },
      ],
      argumentBindings: {
        'arg-1': [{ targetNodeId: 'text-1', targetProperty: 'content' }],
      },
    })

    const data = getNodeData(graph.getNode(frame.id)!)
    expect(data.arguments).toHaveLength(2)
    expect(data.arguments![0].name).toBe('Label')
    expect(data.argumentBindings?.['arg-1']).toHaveLength(1)
  })

  // --- Document-level metadata tests ---

  test('should store and retrieve connections at document level', () => {
    const store = new PenBoardMetadataStore()

    const conn: ScreenConnection = {
      id: 'conn-1',
      sourceElementId: 'btn-login',
      sourcePageId: 'page-login',
      targetPageId: 'page-dashboard',
      triggerEvent: 'click',
      transitionType: 'push',
    }
    store.addConnection(conn)

    expect(store.getConnections()).toHaveLength(1)
    expect(store.getConnection('conn-1')).toBeDefined()
    expect(store.getConnection('conn-1')!.sourceElementId).toBe('btn-login')
  })

  test('should store and retrieve dataEntities at document level', () => {
    const store = new PenBoardMetadataStore()

    const entity: DataEntity = {
      id: 'entity-users',
      name: 'Users',
      fields: [
        { id: 'f-name', name: 'Name', type: 'text', required: true },
        { id: 'f-email', name: 'Email', type: 'email' },
      ],
      rows: [
        { id: 'row-1', values: { 'f-name': 'Alice', 'f-email': 'alice@example.com' } },
      ],
    }
    store.addEntity(entity)

    expect(store.getEntities()).toHaveLength(1)
    expect(store.getEntity('entity-users')!.name).toBe('Users')
    expect(store.getEntity('entity-users')!.fields).toHaveLength(2)
  })

  test('should emit events on connection/entity changes', () => {
    const store = new PenBoardMetadataStore()
    const events: Array<{ type: string; id: string }> = []

    store.on((type, id) => events.push({ type, id }))

    store.addConnection({
      id: 'conn-1',
      sourceElementId: 'btn-1',
      sourcePageId: 'p-1',
      targetPageId: 'p-2',
      triggerEvent: 'click',
      transitionType: 'push',
    })
    store.addEntity({
      id: 'entity-1',
      name: 'Products',
      fields: [],
      rows: [],
    })
    store.updateConnection('conn-1', { label: 'Navigate' })
    store.updateEntity('entity-1', { name: 'Items' })
    store.removeConnection('conn-1')
    store.removeEntity('entity-1')

    expect(events).toHaveLength(6)
    expect(events[0]).toEqual({ type: 'connection:created', id: 'conn-1' })
    expect(events[1]).toEqual({ type: 'entity:created', id: 'entity-1' })
    expect(events[2]).toEqual({ type: 'connection:updated', id: 'conn-1' })
    expect(events[3]).toEqual({ type: 'entity:updated', id: 'entity-1' })
    expect(events[4]).toEqual({ type: 'connection:deleted', id: 'conn-1' })
    expect(events[5]).toEqual({ type: 'entity:deleted', id: 'entity-1' })
  })

  test('should survive save/load round-trip via sidecarJson', () => {
    // Create a graph with per-node plugin data
    const graph = new SceneGraph()
    const frame = graph.createNode('FRAME', pageId(graph), { name: 'TestFrame' })

    // Set per-node data
    setNodeData(graph, frame.id, {
      context: 'Navigation bar',
      dataBinding: { entityId: 'entity-1', fieldMappings: [{ fieldId: 'f1', slotKey: 'title' }] },
    })

    // Set document-level data
    const store = new PenBoardMetadataStore()
    store.addConnection({
      id: 'conn-1',
      sourceElementId: 'btn-1',
      sourcePageId: 'p-1',
      targetPageId: 'p-2',
      triggerEvent: 'click',
      transitionType: 'push',
    })
    store.addEntity({
      id: 'entity-1',
      name: 'Users',
      fields: [{ id: 'f1', name: 'Name', type: 'text' }],
      rows: [{ id: 'r1', values: { f1: 'Alice' } }],
    })
    store.setWorkspace('./my-project')

    // Save to graph
    store.saveToGraph(graph)

    // Verify sidecar JSON is set on graph
    expect(graph.sidecarJson.has(PENBOARD_SIDECAR_KEY)).toBe(true)

    // Simulate round-trip: serialize and deserialize the sidecar JSON
    const serialized = JSON.stringify(graph.sidecarJson.get(PENBOARD_SIDECAR_KEY))
    const deserialized = JSON.parse(serialized)

    // Create a new graph simulating file load
    const newGraph = new SceneGraph()
    const newFrame = newGraph.createNode('FRAME', pageId(newGraph), {
      name: 'TestFrame',
      pluginData: graph.getNode(frame.id)!.pluginData,
    })
    newGraph.sidecarJson.set(PENBOARD_SIDECAR_KEY, deserialized)

    // Verify per-node data survived
    const nodeData = getNodeData(newGraph.getNode(newFrame.id)!)
    expect(nodeData.context).toBe('Navigation bar')
    expect(nodeData.dataBinding?.entityId).toBe('entity-1')
    expect(nodeData.dataBinding?.fieldMappings[0].slotKey).toBe('title')

    // Verify document-level data survived
    const newStore = new PenBoardMetadataStore()
    newStore.loadFromGraph(newGraph)
    expect(newStore.getConnections()).toHaveLength(1)
    expect(newStore.getConnections()[0].id).toBe('conn-1')
    expect(newStore.getEntities()).toHaveLength(1)
    expect(newStore.getEntities()[0].name).toBe('Users')
    expect(newStore.getWorkspace()).toBe('./my-project')
  })

  test('should handle empty/missing penboard.json gracefully', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    store.loadFromGraph(graph) // no sidecar JSON

    expect(store.getConnections()).toHaveLength(0)
    expect(store.getEntities()).toHaveLength(0)
    expect(store.getWorkspace()).toBeUndefined()
  })

  test('should update and remove connections', () => {
    const store = new PenBoardMetadataStore()
    store.addConnection({
      id: 'conn-1',
      sourceElementId: 'btn-1',
      sourcePageId: 'p-1',
      targetPageId: 'p-2',
      triggerEvent: 'click',
      transitionType: 'push',
    })
    store.addConnection({
      id: 'conn-2',
      sourceElementId: 'btn-2',
      sourcePageId: 'p-1',
      targetPageId: 'p-3',
      triggerEvent: 'hover',
      transitionType: 'modal',
    })

    expect(store.getConnections()).toHaveLength(2)

    store.updateConnection('conn-1', { label: 'Go to dashboard', transitionType: 'replace' })
    expect(store.getConnection('conn-1')!.label).toBe('Go to dashboard')
    expect(store.getConnection('conn-1')!.transitionType).toBe('replace')

    store.removeConnection('conn-1')
    expect(store.getConnections()).toHaveLength(1)
    expect(store.getConnections()[0].id).toBe('conn-2')
  })

  test('should unsubscribe event listener', () => {
    const store = new PenBoardMetadataStore()
    const events: string[] = []
    const unsub = store.on((type) => events.push(type))

    store.addConnection({
      id: 'c1',
      sourceElementId: 'e1',
      sourcePageId: 'p1',
      targetPageId: 'p2',
      triggerEvent: 'click',
      transitionType: 'push',
    })
    expect(events).toHaveLength(1)

    unsub()
    store.addConnection({
      id: 'c2',
      sourceElementId: 'e2',
      sourcePageId: 'p1',
      targetPageId: 'p3',
      triggerEvent: 'click',
      transitionType: 'push',
    })
    expect(events).toHaveLength(1) // no new events after unsub
  })
})
