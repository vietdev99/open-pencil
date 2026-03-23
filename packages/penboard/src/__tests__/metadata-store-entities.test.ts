import { describe, test, expect } from 'bun:test'
import { PenBoardMetadataStore } from '../metadata-store'
import type { DataEntity, DataField, DataRow, MetadataEventType } from '../index'

function makeEntity(id = 'e1', name = 'Users'): DataEntity {
  return {
    id,
    name,
    fields: [
      { id: 'f1', name: 'name', type: 'text', isPrimaryKey: true },
      { id: 'f2', name: 'email', type: 'email' },
    ],
    rows: [
      { id: 'r1', values: { f1: 'Alice', f2: 'alice@test.com' } },
      { id: 'r2', values: { f1: 'Bob', f2: 'bob@test.com' } },
    ],
  }
}

function makeRelatedEntity(): DataEntity {
  return {
    id: 'e2',
    name: 'Orders',
    fields: [
      { id: 'f3', name: 'orderId', type: 'text', isPrimaryKey: true },
      {
        id: 'f4',
        name: 'user',
        type: 'relation',
        isRelation: true,
        relationEntityId: 'e1',
        relatedFieldId: 'f1',
        relationCardinality: 'N:M',
      },
    ],
    rows: [],
  }
}

function trackEvents(store: PenBoardMetadataStore) {
  const events: { type: MetadataEventType; id: string }[] = []
  store.on((type, id) => events.push({ type, id }))
  return events
}

describe('PenBoardMetadataStore — Field CRUD', () => {
  test('addField creates a field on entity and emits field:created', () => {
    const store = new PenBoardMetadataStore()
    const entity = makeEntity()
    store.addEntity(entity)

    const events = trackEvents(store)
    const newField: DataField = { id: 'f-new', name: 'age', type: 'number' }
    store.addField('e1', newField)

    const updated = store.getEntity('e1')!
    expect(updated.fields).toHaveLength(3)
    expect(updated.fields[2].id).toBe('f-new')
    expect(updated.fields[2].name).toBe('age')
    expect(events).toContainEqual({ type: 'field:created', id: 'f-new' })
  })

  test('addField does nothing for non-existent entity', () => {
    const store = new PenBoardMetadataStore()
    const events = trackEvents(store)
    store.addField('nonexistent', { id: 'f-x', name: 'x', type: 'text' })
    expect(events).toHaveLength(0)
  })

  test('updateField modifies field properties and emits field:updated', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    store.updateField('e1', 'f1', { name: 'full_name', required: true })

    const field = store.getEntity('e1')!.fields.find((f) => f.id === 'f1')!
    expect(field.name).toBe('full_name')
    expect(field.required).toBe(true)
    // Original properties preserved
    expect(field.type).toBe('text')
    expect(field.isPrimaryKey).toBe(true)
    expect(events).toContainEqual({ type: 'field:updated', id: 'f1' })
  })

  test('updateField does nothing for non-existent field', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())
    const events = trackEvents(store)
    store.updateField('e1', 'nonexistent', { name: 'x' })
    expect(events).toHaveLength(0)
  })

  test('removeField deletes field and cleans field values from rows, emits field:deleted', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    store.removeField('e1', 'f1')

    const entity = store.getEntity('e1')!
    expect(entity.fields).toHaveLength(1)
    expect(entity.fields[0].id).toBe('f2')
    // Row values for removed field should be cleaned up
    expect(entity.rows[0].values).not.toHaveProperty('f1')
    expect(entity.rows[1].values).not.toHaveProperty('f1')
    // Other field values preserved
    expect(entity.rows[0].values.f2).toBe('alice@test.com')
    expect(events).toContainEqual({ type: 'field:deleted', id: 'f1' })
  })

  test('removeField does nothing for non-existent entity', () => {
    const store = new PenBoardMetadataStore()
    const events = trackEvents(store)
    store.removeField('nonexistent', 'f1')
    expect(events).toHaveLength(0)
  })
})

describe('PenBoardMetadataStore — Row CRUD', () => {
  test('addRow creates a row on entity and emits row:created', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    const newRow: DataRow = { id: 'r-new', values: { f1: 'Charlie', f2: 'charlie@test.com' } }
    store.addRow('e1', newRow)

    const entity = store.getEntity('e1')!
    expect(entity.rows).toHaveLength(3)
    expect(entity.rows[2].id).toBe('r-new')
    expect(events).toContainEqual({ type: 'row:created', id: 'r-new' })
  })

  test('addRow does nothing for non-existent entity', () => {
    const store = new PenBoardMetadataStore()
    const events = trackEvents(store)
    store.addRow('nonexistent', { id: 'r-x', values: {} })
    expect(events).toHaveLength(0)
  })

  test('updateRow modifies row values and emits row:updated', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    store.updateRow('e1', 'r1', 'f1', 'Alicia')

    const row = store.getEntity('e1')!.rows.find((r) => r.id === 'r1')!
    expect(row.values.f1).toBe('Alicia')
    // Other field values preserved
    expect(row.values.f2).toBe('alice@test.com')
    expect(events).toContainEqual({ type: 'row:updated', id: 'r1' })
  })

  test('updateRow does nothing for non-existent row', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())
    const events = trackEvents(store)
    store.updateRow('e1', 'nonexistent', 'f1', 'test')
    expect(events).toHaveLength(0)
  })

  test('removeRow deletes row and emits row:deleted', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    store.removeRow('e1', 'r1')

    const entity = store.getEntity('e1')!
    expect(entity.rows).toHaveLength(1)
    expect(entity.rows[0].id).toBe('r2')
    expect(events).toContainEqual({ type: 'row:deleted', id: 'r1' })
  })

  test('removeRow does nothing for non-existent entity', () => {
    const store = new PenBoardMetadataStore()
    const events = trackEvents(store)
    store.removeRow('nonexistent', 'r1')
    expect(events).toHaveLength(0)
  })
})

describe('PenBoardMetadataStore — removeEntity relation cleanup', () => {
  test('removeEntity removes relation fields referencing deleted entity in other entities', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())
    store.addEntity(makeRelatedEntity())

    const events = trackEvents(store)
    store.removeEntity('e1')

    // e1 should be gone
    expect(store.getEntity('e1')).toBeUndefined()

    // e2 should have its relation field to e1 removed
    const orders = store.getEntity('e2')!
    expect(orders.fields).toHaveLength(1)
    expect(orders.fields[0].id).toBe('f3') // orderId stays
    // The relation field f4 referencing e1 should be gone
    expect(orders.fields.find((f) => f.id === 'f4')).toBeUndefined()

    expect(events).toContainEqual({ type: 'entity:deleted', id: 'e1' })
  })
})

describe('PenBoardMetadataStore — ERD position', () => {
  test('updateEntityErdPosition sets erdPosition on entity and emits entity:updated', () => {
    const store = new PenBoardMetadataStore()
    store.addEntity(makeEntity())

    const events = trackEvents(store)
    store.updateEntityErdPosition('e1', { x: 100, y: 200 })

    const entity = store.getEntity('e1')!
    expect(entity.erdPosition).toEqual({ x: 100, y: 200 })
    expect(events).toContainEqual({ type: 'entity:updated', id: 'e1' })
  })

  test('updateEntityErdPosition does nothing for non-existent entity', () => {
    const store = new PenBoardMetadataStore()
    const events = trackEvents(store)
    store.updateEntityErdPosition('nonexistent', { x: 0, y: 0 })
    expect(events).toHaveLength(0)
  })
})

describe('DataField extended types', () => {
  test('DataField supports isPrimaryKey and isForeignKey', () => {
    const field: DataField = {
      id: 'f1',
      name: 'id',
      type: 'number',
      isPrimaryKey: true,
      isForeignKey: false,
    }
    expect(field.isPrimaryKey).toBe(true)
    expect(field.isForeignKey).toBe(false)
  })

  test('DataField supports options for select type', () => {
    const field: DataField = {
      id: 'f2',
      name: 'status',
      type: 'select',
      options: ['active', 'inactive', 'pending'],
    }
    expect(field.options).toEqual(['active', 'inactive', 'pending'])
  })

  test('DataField supports relatedFieldId and relationCardinality for relation type', () => {
    const field: DataField = {
      id: 'f3',
      name: 'author',
      type: 'relation',
      isRelation: true,
      relationEntityId: 'entity-users',
      relatedFieldId: 'f-user-id',
      relationCardinality: '1:N',
    }
    expect(field.relatedFieldId).toBe('f-user-id')
    expect(field.relationCardinality).toBe('1:N')
  })
})

describe('DataEntity extended types', () => {
  test('DataEntity supports erdPosition', () => {
    const entity: DataEntity = {
      id: 'e1',
      name: 'Users',
      fields: [],
      rows: [],
      erdPosition: { x: 50, y: 75 },
    }
    expect(entity.erdPosition).toEqual({ x: 50, y: 75 })
  })
})
