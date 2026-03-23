import { describe, test, expect } from 'bun:test'
import { SceneGraph } from '@penboard/core'
import { PenBoardMetadataStore } from '../metadata-store'
import { setNodeData } from '../plugin-data'
import { buildWorkflowGraph, filterGraphByFocus } from '../workflow/graph-builder'
import type { ScreenConnection } from '../types/connection'
import type { DataEntity } from '../types/data-entity'

describe('buildWorkflowGraph', () => {
  test('empty metadata returns default page node and no edges', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const result = buildWorkflowGraph(graph, store)

    // SceneGraph always has at least one default page
    expect(result.nodes).toHaveLength(1)
    expect(result.nodes[0].type).toBe('screen')
    expect(result.edges).toEqual([])
  })

  test('2 screen pages returns 2 screen nodes', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    // Default page + add another
    const page1 = graph.getPages()[0]
    graph.updateNode(page1.id, { name: 'Login' })
    const page2 = graph.addPage('Dashboard')

    const result = buildWorkflowGraph(graph, store)

    expect(result.nodes).toHaveLength(2)
    expect(result.nodes[0].type).toBe('screen')
    expect(result.nodes[0].label).toBe('Login')
    expect(result.nodes[1].type).toBe('screen')
    expect(result.nodes[1].label).toBe('Dashboard')
  })

  test('excludes component pages', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    graph.updateNode(page1.id, { name: 'Screen1' })
    const page2 = graph.addPage('Components')
    store.setPageType(page2.id, 'component')

    const result = buildWorkflowGraph(graph, store)

    expect(result.nodes).toHaveLength(1)
    expect(result.nodes[0].label).toBe('Screen1')
  })

  test('connection between pages returns connection edge with trigger -> transition label', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    const page2 = graph.addPage('Settings')
    const btn = graph.createNode('RECTANGLE', page1.id, { name: 'Button' })

    const conn: ScreenConnection = {
      id: 'conn-1',
      sourceElementId: btn.id,
      sourcePageId: page1.id,
      targetPageId: page2.id,
      triggerEvent: 'click',
      transitionType: 'push',
    }
    store.addConnection(conn)

    const result = buildWorkflowGraph(graph, store)
    const connEdges = result.edges.filter((e) => e.type === 'connection')

    expect(connEdges).toHaveLength(1)
    expect(connEdges[0].source).toBe(page1.id)
    expect(connEdges[0].target).toBe(page2.id)
    expect(connEdges[0].label).toBe('click -> push')
  })

  test('deduplicates same source->target connection edges', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    const page2 = graph.addPage('Target')
    const btn1 = graph.createNode('RECTANGLE', page1.id, { name: 'Btn1' })
    const btn2 = graph.createNode('RECTANGLE', page1.id, { name: 'Btn2' })

    store.addConnection({
      id: 'c1',
      sourceElementId: btn1.id,
      sourcePageId: page1.id,
      targetPageId: page2.id,
      triggerEvent: 'click',
      transitionType: 'push',
    })
    store.addConnection({
      id: 'c2',
      sourceElementId: btn2.id,
      sourcePageId: page1.id,
      targetPageId: page2.id,
      triggerEvent: 'hover',
      transitionType: 'modal',
    })

    const result = buildWorkflowGraph(graph, store)
    const connEdges = result.edges.filter((e) => e.type === 'connection')

    // Deduplicated: only 1 edge for the same source->target pair
    expect(connEdges).toHaveLength(1)
    expect(connEdges[0].source).toBe(page1.id)
    expect(connEdges[0].target).toBe(page2.id)
  })

  test('data binding on node creates dashed data-binding edge from page to entity', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    const frame = graph.createNode('FRAME', page1.id, { name: 'Card' })

    const entity: DataEntity = {
      id: 'ent-1',
      name: 'Users',
      fields: [],
      rows: [],
    }
    store.addEntity(entity)

    // Set data binding on the frame node
    setNodeData(graph, frame.id, {
      dataBinding: { entityId: 'ent-1', fieldMappings: [] },
    })

    const result = buildWorkflowGraph(graph, store)
    const bindingEdges = result.edges.filter((e) => e.type === 'data-binding')

    expect(bindingEdges).toHaveLength(1)
    expect(bindingEdges[0].source).toBe(page1.id)
    expect(bindingEdges[0].target).toBe('ent-1')
  })

  test('entity relation creates undirected entity-relation edge', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()

    const entity1: DataEntity = {
      id: 'ent-users',
      name: 'Users',
      fields: [
        {
          id: 'f1',
          name: 'posts',
          type: 'relation',
          relationEntityId: 'ent-posts',
          relationCardinality: '1:N',
        },
      ],
      rows: [],
    }
    const entity2: DataEntity = {
      id: 'ent-posts',
      name: 'Posts',
      fields: [],
      rows: [],
    }
    store.addEntity(entity1)
    store.addEntity(entity2)

    const result = buildWorkflowGraph(graph, store)
    const relEdges = result.edges.filter((e) => e.type === 'entity-relation')

    expect(relEdges).toHaveLength(1)
    // Undirected: source/target sorted by ID
    const ids = [relEdges[0].source, relEdges[0].target].sort()
    expect(ids).toEqual(['ent-posts', 'ent-users'])
  })
})

describe('filterGraphByFocus', () => {
  test('activePageId returns only that page + 1-hop neighbors', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    graph.updateNode(page1.id, { name: 'Home' })
    const page2 = graph.addPage('About')
    const page3 = graph.addPage('Contact')

    // Home -> About connection
    store.addConnection({
      id: 'c1',
      sourceElementId: 'el1',
      sourcePageId: page1.id,
      targetPageId: page2.id,
      triggerEvent: 'click',
      transitionType: 'push',
    })
    // About -> Contact connection (2 hops from Home)
    store.addConnection({
      id: 'c2',
      sourceElementId: 'el2',
      sourcePageId: page2.id,
      targetPageId: page3.id,
      triggerEvent: 'click',
      transitionType: 'push',
    })

    const full = buildWorkflowGraph(graph, store)
    const focused = filterGraphByFocus(full, page1.id)

    // Should include Home and About (1-hop), but not Contact (2-hop)
    expect(focused.nodes).toHaveLength(2)
    const nodeIds = focused.nodes.map((n) => n.id).sort()
    expect(nodeIds).toEqual([page1.id, page2.id].sort())

    // Should include only the Home->About edge
    expect(focused.edges).toHaveLength(1)
  })

  test('includes data entities connected to visible pages', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    const frame = graph.createNode('FRAME', page1.id, { name: 'Card' })

    const entity: DataEntity = {
      id: 'ent-1',
      name: 'Products',
      fields: [],
      rows: [],
    }
    store.addEntity(entity)

    setNodeData(graph, frame.id, {
      dataBinding: { entityId: 'ent-1', fieldMappings: [] },
    })

    const full = buildWorkflowGraph(graph, store)
    const focused = filterGraphByFocus(full, page1.id)

    // Should include the page + the connected entity
    expect(focused.nodes).toHaveLength(2)
    const entityNode = focused.nodes.find((n) => n.type === 'entity')
    expect(entityNode).toBeDefined()
    expect(entityNode!.id).toBe('ent-1')
  })

  test('isolated page (no connections) returns only that page', () => {
    const graph = new SceneGraph()
    const store = new PenBoardMetadataStore()
    const page1 = graph.getPages()[0]
    graph.updateNode(page1.id, { name: 'Isolated' })
    graph.addPage('Other')

    const full = buildWorkflowGraph(graph, store)
    const focused = filterGraphByFocus(full, page1.id)

    expect(focused.nodes).toHaveLength(1)
    expect(focused.nodes[0].id).toBe(page1.id)
    expect(focused.edges).toEqual([])
  })
})
