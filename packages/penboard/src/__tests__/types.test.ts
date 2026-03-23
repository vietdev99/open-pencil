import { describe, test, expect } from 'bun:test'

import type {
  ScreenConnection,
  DataEntity,
  DataField,
  DataRow,
  DataFieldType,
  DataBinding,
  FieldMapping,
  ComponentArgument,
  ArgumentBinding,
  ArgumentType,
  PenBoardPageType,
  PenBoardDocumentMetadata,
  PenBoardNodeExtensions,
} from '../types/index'

describe('PenBoard type definitions', () => {
  test('ScreenConnection has all required fields', () => {
    const conn: ScreenConnection = {
      id: 'conn-1',
      sourceElementId: 'elem-1',
      sourcePageId: 'page-1',
      targetPageId: 'page-2',
      triggerEvent: 'click',
      transitionType: 'push',
    }
    expect(conn.id).toBe('conn-1')
    expect(conn.sourceElementId).toBe('elem-1')
    expect(conn.sourcePageId).toBe('page-1')
    expect(conn.targetPageId).toBe('page-2')
    expect(conn.triggerEvent).toBe('click')
    expect(conn.transitionType).toBe('push')
  })

  test('ScreenConnection supports optional fields', () => {
    const conn: ScreenConnection = {
      id: 'conn-2',
      sourceElementId: 'elem-2',
      sourcePageId: 'page-1',
      targetPageId: 'page-3',
      targetFrameId: 'frame-1',
      label: 'Go to settings',
      triggerEvent: 'hover',
      transitionType: 'modal',
    }
    expect(conn.targetFrameId).toBe('frame-1')
    expect(conn.label).toBe('Go to settings')
  })

  test('DataEntity has fields array with correct DataField types', () => {
    const entity: DataEntity = {
      id: 'entity-1',
      name: 'Users',
      fields: [
        {
          id: 'field-1',
          name: 'name',
          type: 'text',
        },
        {
          id: 'field-2',
          name: 'age',
          type: 'number',
          required: true,
        },
      ],
      rows: [
        {
          id: 'row-1',
          values: { 'field-1': 'Alice', 'field-2': 30 },
        },
      ],
    }
    expect(entity.id).toBe('entity-1')
    expect(entity.name).toBe('Users')
    expect(entity.fields).toHaveLength(2)
    expect(entity.fields[0].type).toBe('text')
    expect(entity.rows).toHaveLength(1)
  })

  test('DataFieldType has all 9 types', () => {
    const types: DataFieldType[] = [
      'text', 'number', 'boolean', 'date',
      'select', 'email', 'url', 'phone', 'relation',
    ]
    expect(types).toHaveLength(9)
  })

  test('DataBinding has entityId and fieldMappings', () => {
    const binding: DataBinding = {
      entityId: 'entity-1',
      fieldMappings: [
        { fieldId: 'field-1', slotKey: 'col-0' },
        { fieldId: 'field-2', slotKey: 'col-1' },
      ],
    }
    expect(binding.entityId).toBe('entity-1')
    expect(binding.fieldMappings).toHaveLength(2)
  })

  test('FieldMapping has fieldId and slotKey', () => {
    const mapping: FieldMapping = {
      fieldId: 'field-1',
      slotKey: 'title',
    }
    expect(mapping.fieldId).toBe('field-1')
    expect(mapping.slotKey).toBe('title')
  })

  test('ComponentArgument has all 5 types', () => {
    const types: ArgumentType[] = ['text', 'number', 'boolean', 'select', 'color']
    expect(types).toHaveLength(5)

    const arg: ComponentArgument = {
      id: 'arg-1',
      name: 'Label',
      type: 'text',
      defaultValue: 'Click me',
    }
    expect(arg.id).toBe('arg-1')
    expect(arg.name).toBe('Label')
    expect(arg.type).toBe('text')
    expect(arg.defaultValue).toBe('Click me')
  })

  test('ComponentArgument select type has options', () => {
    const arg: ComponentArgument = {
      id: 'arg-2',
      name: 'Size',
      type: 'select',
      defaultValue: 'medium',
      options: ['small', 'medium', 'large'],
    }
    expect(arg.options).toEqual(['small', 'medium', 'large'])
  })

  test('ArgumentBinding has targetNodeId and targetProperty', () => {
    const binding: ArgumentBinding = {
      targetNodeId: 'node-1',
      targetProperty: 'content',
    }
    expect(binding.targetNodeId).toBe('node-1')
    expect(binding.targetProperty).toBe('content')
  })

  test('PenBoardPageType is screen | erd | component', () => {
    const types: PenBoardPageType[] = ['screen', 'erd', 'component']
    expect(types).toHaveLength(3)
    expect(types).toContain('screen')
    expect(types).toContain('erd')
    expect(types).toContain('component')
  })

  test('PenBoardDocumentMetadata has connections, dataEntities, workspace', () => {
    const meta: PenBoardDocumentMetadata = {
      connections: [
        {
          id: 'conn-1',
          sourceElementId: 'btn-1',
          sourcePageId: 'page-1',
          targetPageId: 'page-2',
          triggerEvent: 'click',
          transitionType: 'push',
        },
      ],
      dataEntities: [
        {
          id: 'entity-1',
          name: 'Users',
          fields: [],
          rows: [],
        },
      ],
      workspace: './my-project',
    }
    expect(meta.connections).toHaveLength(1)
    expect(meta.dataEntities).toHaveLength(1)
    expect(meta.workspace).toBe('./my-project')
  })

  test('PenBoardNodeExtensions has context and dataBinding', () => {
    const ext: PenBoardNodeExtensions = {
      context: 'Main navigation bar with logo and links',
      dataBinding: {
        entityId: 'entity-1',
        fieldMappings: [{ fieldId: 'f1', slotKey: 'col-0' }],
      },
    }
    expect(ext.context).toBe('Main navigation bar with logo and links')
    expect(ext.dataBinding?.entityId).toBe('entity-1')
  })

  test('PenBoardNodeExtensions supports arguments and argumentBindings', () => {
    const ext: PenBoardNodeExtensions = {
      arguments: [
        {
          id: 'arg-1',
          name: 'Label',
          type: 'text',
          defaultValue: 'Button',
        },
      ],
      argumentBindings: {
        'arg-1': [{ targetNodeId: 'text-1', targetProperty: 'content' }],
      },
      argumentValues: { 'arg-1': 'Submit' },
    }
    expect(ext.arguments).toHaveLength(1)
    expect(ext.argumentBindings?.['arg-1']).toHaveLength(1)
    expect(ext.argumentValues?.['arg-1']).toBe('Submit')
  })
})
