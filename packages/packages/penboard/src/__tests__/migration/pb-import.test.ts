import { describe, test, expect } from 'bun:test'
import { readFileSync } from 'fs'
import { join } from 'path'

import { detectFileFormat } from '../../migration/detect-format'
import { flattenNodesToMap } from '../../migration/node-mapper'
import { importPbJson } from '../../migration/pb-importer'

const fixturesDir = join(import.meta.dir, 'fixtures')

function loadFixture(name: string): string {
  return readFileSync(join(fixturesDir, name), 'utf-8')
}

// ---- detectFileFormat ----

describe('detectFileFormat', () => {
  test('returns pb-json-v1 for a buffer starting with {', () => {
    const buf = new TextEncoder().encode('{"version":"1.0"}').buffer
    expect(detectFileFormat(buf)).toBe('pb-json-v1')
  })

  test('returns openpencil-kiwi for a buffer starting with binary bytes', () => {
    const buf = new Uint8Array([0x00, 0x01, 0x02, 0x03]).buffer
    expect(detectFileFormat(buf)).toBe('openpencil-kiwi')
  })

  test('returns unknown for an empty buffer', () => {
    const buf = new ArrayBuffer(0)
    expect(detectFileFormat(buf)).toBe('unknown')
  })
})

// ---- flattenNodesToMap ----

describe('flattenNodesToMap', () => {
  test('converts a nested tree with 3 levels into flat Map with correct parentId', () => {
    const nodes = [
      {
        id: 'root',
        type: 'frame',
        name: 'Root',
        x: 0, y: 0, width: 100, height: 100,
        children: [
          {
            id: 'child-1',
            type: 'rectangle',
            name: 'Child',
            x: 10, y: 10, width: 50, height: 50,
            children: [
              {
                id: 'grandchild-1',
                type: 'text',
                name: 'Grandchild',
                x: 0, y: 0,
                content: 'Hello',
              },
            ],
          },
        ],
      },
    ]

    const result = new Map()
    flattenNodesToMap(nodes as any, 'page-1', result)

    expect(result.size).toBe(3)
    expect(result.get('root')!.parentId).toBe('page-1')
    expect(result.get('child-1')!.parentId).toBe('root')
    expect(result.get('grandchild-1')!.parentId).toBe('child-1')
  })

  test('handles empty children arrays', () => {
    const nodes = [
      {
        id: 'empty-frame',
        type: 'frame',
        name: 'Empty',
        children: [],
      },
    ]

    const result = new Map()
    flattenNodesToMap(nodes as any, 'page-1', result)

    expect(result.size).toBe(1)
    expect(result.get('empty-frame')!.parentId).toBe('page-1')
  })

  test('preserves all node properties (x, y, width, height, fills, context, dataBinding)', () => {
    const nodes = [
      {
        id: 'node-1',
        type: 'rectangle',
        name: 'Styled Rect',
        x: 10,
        y: 20,
        width: 300,
        height: 200,
        fills: [{ type: 'solid', color: '#FF0000' }],
        context: 'A red rectangle',
        dataBinding: { entityId: 'e1', fieldMappings: [{ fieldId: 'f1', slotKey: 'content' }] },
        opacity: 0.8,
        rotation: 45,
      },
    ]

    const result = new Map()
    flattenNodesToMap(nodes as any, 'page-1', result)

    const node = result.get('node-1')!
    expect(node.x).toBe(10)
    expect(node.y).toBe(20)
    expect(node.width).toBe(300)
    expect(node.height).toBe(200)
    expect(node.fills).toEqual([{ type: 'solid', color: '#FF0000' }])
    expect(node.context).toBe('A red rectangle')
    expect(node.dataBinding).toEqual({ entityId: 'e1', fieldMappings: [{ fieldId: 'f1', slotKey: 'content' }] })
    expect(node.opacity).toBe(0.8)
    expect(node.rotation).toBe(45)
  })
})

// ---- importPbJson ----

describe('importPbJson', () => {
  test('parses a complete v1.1 .pb file and returns valid SceneGraphData', () => {
    const json = loadFixture('sample-v1.pb')
    const result = importPbJson(json)

    expect(result.nodes.size).toBeGreaterThan(0)
    expect(result.pages.length).toBeGreaterThan(0)
    // frame-1, rect-1, text-1 = 3 nodes
    expect(result.nodes.size).toBe(3)
    expect(result.nodes.has('frame-1')).toBe(true)
    expect(result.nodes.has('rect-1')).toBe(true)
    expect(result.nodes.has('text-1')).toBe(true)
  })

  test('preserves connections array with all fields', () => {
    const json = loadFixture('sample-multi-page.pb')
    const result = importPbJson(json)

    expect(result.metadata.connections).toHaveLength(1)
    const conn = result.metadata.connections[0]
    expect(conn.id).toBe('conn-1')
    expect(conn.sourceElementId).toBe('btn-1')
    expect(conn.sourcePageId).toBe('page-home')
    expect(conn.targetPageId).toBe('page-erd')
    expect(conn.triggerEvent).toBe('click')
    expect(conn.transitionType).toBe('push')
    expect(conn.label).toBe('View Data')
  })

  test('preserves dataEntities with fields and rows', () => {
    const json = loadFixture('sample-multi-page.pb')
    const result = importPbJson(json)

    expect(result.metadata.dataEntities).toHaveLength(1)
    const entity = result.metadata.dataEntities[0]
    expect(entity.name).toBe('Users')
    expect(entity.fields).toHaveLength(2)
    expect(entity.fields[0].name).toBe('Name')
    expect(entity.fields[0].type).toBe('text')
    expect(entity.rows).toHaveLength(1)
    expect(entity.rows[0].values['field-name']).toBe('Alice')
  })

  test('preserves per-node context and dataBinding', () => {
    const json = loadFixture('sample-multi-page.pb')
    const result = importPbJson(json)

    // btn-1 should have dataBinding
    const btn = result.nodes.get('btn-1')
    expect(btn).toBeDefined()
    expect(btn!.dataBinding).toBeDefined()
    expect(btn!.dataBinding!.entityId).toBe('entity-users')
    expect(btn!.dataBinding!.fieldMappings).toHaveLength(1)

    // text-1 from sample-v1 has context
    const v1Json = loadFixture('sample-v1.pb')
    const v1Result = importPbJson(v1Json)
    const text = v1Result.nodes.get('text-1')
    expect(text).toBeDefined()
    expect(text!.context).toBe('Main heading for the home screen')
  })

  test('handles multi-page documents (pages[] + children[] fallback)', () => {
    const json = loadFixture('sample-multi-page.pb')
    const result = importPbJson(json)

    expect(result.pages).toHaveLength(2)
    expect(result.pages[0].id).toBe('page-home')
    expect(result.pages[0].name).toBe('Home')
    expect(result.pages[0].type).toBe('screen')
    expect(result.pages[0].context).toBe('Landing page')
    expect(result.pages[1].id).toBe('page-erd')
    expect(result.pages[1].type).toBe('erd')

    // Nodes from page-home should have correct parentId chain
    const f1 = result.nodes.get('f1')
    expect(f1).toBeDefined()
    expect(f1!.parentId).toBe('page-home')
  })

  test('preserves variables and themes', () => {
    const json = loadFixture('sample-multi-page.pb')
    const result = importPbJson(json)

    expect(result.variables).toBeDefined()
    expect(result.variables['$primary']).toBeDefined()
    expect(result.variables['$primary'].type).toBe('color')
    expect(result.variables['$primary'].value).toBe('#3B82F6')

    expect(result.themes).toBeDefined()
    expect(result.themes['Color']).toEqual(['Light', 'Dark'])
  })

  test('preserves component arguments and argumentBindings on frame nodes', () => {
    const json = loadFixture('sample-with-connections.pb')
    const result = importPbJson(json)

    const comp = result.nodes.get('comp-def')
    expect(comp).toBeDefined()
    expect(comp!.reusable).toBe(true)
    expect(comp!.arguments).toHaveLength(2)
    expect(comp!.arguments![0].name).toBe('label')
    expect(comp!.arguments![0].type).toBe('text')
    expect(comp!.arguments![0].defaultValue).toBe('Click Me')
    expect(comp!.arguments![1].name).toBe('color')

    expect(comp!.argumentBindings).toBeDefined()
    expect(comp!.argumentBindings!['arg-label']).toHaveLength(1)
    expect(comp!.argumentBindings!['arg-label'][0].targetNodeId).toBe('text-inner')
    expect(comp!.argumentBindings!['arg-label'][0].targetProperty).toBe('content')
  })

  test('preserves argumentValues on ref nodes', () => {
    const json = loadFixture('sample-with-connections.pb')
    const result = importPbJson(json)

    const ref = result.nodes.get('ref-1')
    expect(ref).toBeDefined()
    expect(ref!.referenceId).toBe('comp-def')
    expect(ref!.argumentValues).toBeDefined()
    expect(ref!.argumentValues!['arg-label']).toBe('Submit')
    expect(ref!.argumentValues!['arg-color']).toBe('#EF4444')
  })

  test('handles a document with NO extension data (vanilla PenDocument)', () => {
    const vanilla = JSON.stringify({
      version: '1.0',
      name: 'Vanilla',
      children: [
        {
          id: 'r1',
          type: 'rectangle',
          name: 'Rect',
          x: 0,
          y: 0,
          width: 100,
          height: 100,
        },
      ],
    })

    const result = importPbJson(vanilla)

    expect(result.nodes.size).toBe(1)
    expect(result.metadata.connections).toEqual([])
    expect(result.metadata.dataEntities).toEqual([])
    expect(result.metadata.workspace).toBeUndefined()
    expect(result.variables).toEqual({})
    expect(result.themes).toEqual({})
    expect(result.pages).toHaveLength(1) // default page fallback
  })
})
