import { describe, test, expect } from 'bun:test'
import { SceneGraph } from '@penboard/core'
import type { Color } from '@penboard/core'
import { setNodeData, getNodeData } from '../plugin-data'
import { applyPropertyValue, resolveArgumentOverrides } from '../arguments/argument-apply'
import { BINDABLE_PROPERTIES, getDefaultForType } from '../arguments/argument-utils'
import type { ComponentArgument, ArgumentBinding } from '../types/component-args'

// ─── Helpers ───

/** Parse hex color to Color object */
function hexToColor(hex: string): Color {
  const h = hex.replace('#', '')
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
    a: 1,
  }
}

/**
 * Create a graph with a COMPONENT containing children, and an INSTANCE
 * that clones those children (instance children have componentId pointing
 * to the corresponding component child).
 */
function createComponentInstanceGraph() {
  const graph = new SceneGraph()
  const page = graph.getPages()[0]

  // Create component with children
  const component = graph.createNode('COMPONENT', page.id, { name: 'MyComponent' })
  const compText = graph.createNode('TEXT', component.id, {
    name: 'Label',
    text: 'Default Text',
  })
  const compRect = graph.createNode('RECTANGLE', component.id, {
    name: 'Background',
    visible: true,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, opacity: 1, visible: true }],
  })
  const compIcon = graph.createNode('FRAME', component.id, {
    name: 'IconFrame',
    opacity: 1,
    width: 100,
    height: 50,
  })

  // Create instance (manually set up instance children with componentId back-references)
  const instance = graph.createNode('INSTANCE', page.id, {
    name: 'MyComponent Instance',
    componentId: component.id,
  })
  const instText = graph.createNode('TEXT', instance.id, {
    name: 'Label',
    text: 'Default Text',
    componentId: compText.id,
  })
  const instRect = graph.createNode('RECTANGLE', instance.id, {
    name: 'Background',
    visible: true,
    fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, opacity: 1, visible: true }],
    componentId: compRect.id,
  })
  const instIcon = graph.createNode('FRAME', instance.id, {
    name: 'IconFrame',
    opacity: 1,
    width: 100,
    height: 50,
    componentId: compIcon.id,
  })

  return { graph, page, component, compText, compRect, compIcon, instance, instText, instRect, instIcon }
}

// ─── BINDABLE_PROPERTIES ───

describe('BINDABLE_PROPERTIES', () => {
  test('maps each of 5 argument types to allowed target property options', () => {
    expect(BINDABLE_PROPERTIES.text).toBeDefined()
    expect(BINDABLE_PROPERTIES.number).toBeDefined()
    expect(BINDABLE_PROPERTIES.boolean).toBeDefined()
    expect(BINDABLE_PROPERTIES.select).toBeDefined()
    expect(BINDABLE_PROPERTIES.color).toBeDefined()
  })

  test('text type includes content and name', () => {
    const textProps = BINDABLE_PROPERTIES.text.map((p) => p.value)
    expect(textProps).toContain('content')
    expect(textProps).toContain('name')
  })

  test('number type includes width, height, opacity, fontSize, gap', () => {
    const numProps = BINDABLE_PROPERTIES.number.map((p) => p.value)
    expect(numProps).toContain('width')
    expect(numProps).toContain('height')
    expect(numProps).toContain('opacity')
    expect(numProps).toContain('fontSize')
    expect(numProps).toContain('gap')
  })

  test('boolean type includes visible', () => {
    const boolProps = BINDABLE_PROPERTIES.boolean.map((p) => p.value)
    expect(boolProps).toContain('visible')
  })

  test('select type includes variant', () => {
    const selectProps = BINDABLE_PROPERTIES.select.map((p) => p.value)
    expect(selectProps).toContain('variant')
  })

  test('color type includes fill.0.color and stroke.fill.0.color', () => {
    const colorProps = BINDABLE_PROPERTIES.color.map((p) => p.value)
    expect(colorProps).toContain('fill.0.color')
    expect(colorProps).toContain('stroke.fill.0.color')
  })
})

// ─── getDefaultForType ───

describe('getDefaultForType', () => {
  test('returns empty string for text type', () => {
    expect(getDefaultForType('text')).toBe('')
  })

  test('returns 0 for number type', () => {
    expect(getDefaultForType('number')).toBe(0)
  })

  test('returns false for boolean type', () => {
    expect(getDefaultForType('boolean')).toBe(false)
  })

  test('returns empty string for select type', () => {
    expect(getDefaultForType('select')).toBe('')
  })

  test('returns #3b82f6 for color type', () => {
    expect(getDefaultForType('color')).toBe('#3b82f6')
  })
})

// ─── applyPropertyValue ───

describe('applyPropertyValue', () => {
  test('content on TEXT node returns { text: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const textNode = graph.createNode('TEXT', page.id, { text: 'Original' })
    const override = applyPropertyValue(textNode, 'content', 'Hello')
    expect(override).toEqual({ text: 'Hello' })
  })

  test('visible returns { visible: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { visible: true })
    const override = applyPropertyValue(node, 'visible', false)
    expect(override).toEqual({ visible: false })
  })

  test('opacity returns { opacity: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { opacity: 1 })
    const override = applyPropertyValue(node, 'opacity', 0.5)
    expect(override).toEqual({ opacity: 0.5 })
  })

  test('fill.0.color returns fills array with updated color', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('RECTANGLE', page.id, {
      fills: [{ type: 'SOLID', color: { r: 0, g: 0, b: 0, a: 1 }, opacity: 1, visible: true }],
    })
    const override = applyPropertyValue(node, 'fill.0.color', '#FF0000')
    expect(override.fills).toBeDefined()
    expect(override.fills![0].color).toEqual(hexToColor('#FF0000'))
  })

  test('fill.0.color does not mutate original node fills', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const origColor = { r: 0, g: 0, b: 0, a: 1 }
    const node = graph.createNode('RECTANGLE', page.id, {
      fills: [{ type: 'SOLID', color: origColor, opacity: 1, visible: true }],
    })
    applyPropertyValue(node, 'fill.0.color', '#FF0000')
    // Original should be unchanged
    expect(node.fills[0].color).toEqual({ r: 0, g: 0, b: 0, a: 1 })
  })

  test('width returns { width: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { width: 100 })
    const override = applyPropertyValue(node, 'width', 200)
    expect(override).toEqual({ width: 200 })
  })

  test('height returns { height: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { height: 50 })
    const override = applyPropertyValue(node, 'height', 100)
    expect(override).toEqual({ height: 100 })
  })

  test('gap returns { itemSpacing: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { itemSpacing: 0 })
    const override = applyPropertyValue(node, 'gap', 16)
    expect(override).toEqual({ itemSpacing: 16 })
  })

  test('name returns { name: value }', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id, { name: 'Old' })
    const override = applyPropertyValue(node, 'name', 'New Name')
    expect(override).toEqual({ name: 'New Name' })
  })

  test('unknown property returns empty object', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('FRAME', page.id)
    const override = applyPropertyValue(node, 'unknownProp', 42)
    expect(override).toEqual({})
  })

  test('stroke.fill.0.color returns strokes array with updated color', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const node = graph.createNode('RECTANGLE', page.id, {
      strokes: [{ color: { r: 0, g: 0, b: 0, a: 1 }, weight: 1, opacity: 1, visible: true, align: 'CENTER' }],
    })
    const override = applyPropertyValue(node, 'stroke.fill.0.color', '#00FF00')
    expect(override.strokes).toBeDefined()
    expect(override.strokes![0].color).toEqual(hexToColor('#00FF00'))
  })
})

// ─── resolveArgumentOverrides ───

describe('resolveArgumentOverrides', () => {
  test('returns empty maps when node has no arguments', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const instance = graph.createNode('INSTANCE', page.id, { componentId: null })
    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.size).toBe(0)
    expect(result.propertyOverrides.size).toBe(0)
  })

  test('returns empty maps for non-INSTANCE node', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]
    const frame = graph.createNode('FRAME', page.id)
    const result = resolveArgumentOverrides(graph, frame.id)
    expect(result.textOverrides.size).toBe(0)
    expect(result.propertyOverrides.size).toBe(0)
  })

  test('text argument binding -> textOverrides map has instance child ID -> value', () => {
    const { graph, component, compText, instance, instText } = createComponentInstanceGraph()

    // Define argument on component
    const args: ComponentArgument[] = [{
      id: 'arg-title',
      name: 'Title',
      type: 'text',
      defaultValue: 'Default',
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-title': [{ targetNodeId: compText.id, targetProperty: 'content' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })

    // Set argument value on instance
    setNodeData(graph, instance.id, { argumentValues: { 'arg-title': 'Hello World' } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.size).toBe(1)
    expect(result.textOverrides.get(instText.id)).toBe('Hello World')
  })

  test('boolean argument binding -> propertyOverrides map has instance child ID -> { visible: false }', () => {
    const { graph, component, compRect, instance, instRect } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-show',
      name: 'Show Background',
      type: 'boolean',
      defaultValue: true,
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-show': [{ targetNodeId: compRect.id, targetProperty: 'visible' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-show': false } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.propertyOverrides.size).toBe(1)
    expect(result.propertyOverrides.get(instRect.id)).toEqual({ visible: false })
  })

  test('color argument binding -> propertyOverrides map has instance child ID -> fills override', () => {
    const { graph, component, compRect, instance, instRect } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-bg',
      name: 'Background Color',
      type: 'color',
      defaultValue: '#3b82f6',
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-bg': [{ targetNodeId: compRect.id, targetProperty: 'fill.0.color' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-bg': '#FF0000' } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.propertyOverrides.size).toBe(1)
    const overrides = result.propertyOverrides.get(instRect.id)
    expect(overrides).toBeDefined()
    expect(overrides!.fills).toBeDefined()
    expect(overrides!.fills![0].color).toEqual(hexToColor('#FF0000'))
  })

  test('uses defaultValue when argumentValues has no entry for argId', () => {
    const { graph, component, compText, instance, instText } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-label',
      name: 'Label',
      type: 'text',
      defaultValue: 'Fallback Text',
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-label': [{ targetNodeId: compText.id, targetProperty: 'content' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    // Don't set argumentValues -> should use defaultValue
    setNodeData(graph, instance.id, { argumentValues: {} })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.get(instText.id)).toBe('Fallback Text')
  })

  test('maps targetNodeId (component child ID) to actual instance child ID via componentId back-reference', () => {
    const { graph, component, compIcon, instance, instIcon } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-opacity',
      name: 'Icon Opacity',
      type: 'number',
      defaultValue: 1,
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-opacity': [{ targetNodeId: compIcon.id, targetProperty: 'opacity' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-opacity': 0.5 } })

    const result = resolveArgumentOverrides(graph, instance.id)
    // The key should be the instance child ID, not the component child ID
    expect(result.propertyOverrides.has(instIcon.id)).toBe(true)
    expect(result.propertyOverrides.has(compIcon.id)).toBe(false)
    expect(result.propertyOverrides.get(instIcon.id)).toEqual({ opacity: 0.5 })
  })

  test('handles multiple bindings for same argument', () => {
    const { graph, component, compText, compRect, instance, instText, instRect } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-show',
      name: 'Show All',
      type: 'boolean',
      defaultValue: true,
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-show': [
        { targetNodeId: compText.id, targetProperty: 'visible' },
        { targetNodeId: compRect.id, targetProperty: 'visible' },
      ],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-show': false } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.propertyOverrides.size).toBe(2)
    expect(result.propertyOverrides.get(instText.id)).toEqual({ visible: false })
    expect(result.propertyOverrides.get(instRect.id)).toEqual({ visible: false })
  })

  test('handles multiple arguments with different types', () => {
    const { graph, component, compText, compRect, instance, instText, instRect } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [
      { id: 'arg-title', name: 'Title', type: 'text', defaultValue: '' },
      { id: 'arg-bg', name: 'BG Color', type: 'color', defaultValue: '#000000' },
    ]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-title': [{ targetNodeId: compText.id, targetProperty: 'content' }],
      'arg-bg': [{ targetNodeId: compRect.id, targetProperty: 'fill.0.color' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, {
      argumentValues: { 'arg-title': 'Custom Title', 'arg-bg': '#00FF00' },
    })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.get(instText.id)).toBe('Custom Title')
    expect(result.propertyOverrides.get(instRect.id)!.fills![0].color).toEqual(hexToColor('#00FF00'))
  })

  test('returns empty maps when component has no bindings', () => {
    const { graph, component, instance } = createComponentInstanceGraph()

    const args: ComponentArgument[] = [{
      id: 'arg-title',
      name: 'Title',
      type: 'text',
      defaultValue: 'Default',
    }]
    // Arguments defined but no bindings
    setNodeData(graph, component.id, { arguments: args, argumentBindings: {} })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-title': 'Hello' } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.size).toBe(0)
    expect(result.propertyOverrides.size).toBe(0)
  })

  test('handles deeply nested instance children with componentId mapping', () => {
    const graph = new SceneGraph()
    const page = graph.getPages()[0]

    // Component: root > container > text
    const component = graph.createNode('COMPONENT', page.id, { name: 'Nested' })
    const compContainer = graph.createNode('FRAME', component.id, { name: 'Container' })
    const compDeepText = graph.createNode('TEXT', compContainer.id, { name: 'DeepLabel', text: 'original' })

    // Instance: root > container(componentId=compContainer) > text(componentId=compDeepText)
    const instance = graph.createNode('INSTANCE', page.id, {
      name: 'Nested Instance',
      componentId: component.id,
    })
    const instContainer = graph.createNode('FRAME', instance.id, {
      name: 'Container',
      componentId: compContainer.id,
    })
    const instDeepText = graph.createNode('TEXT', instContainer.id, {
      name: 'DeepLabel',
      text: 'original',
      componentId: compDeepText.id,
    })

    const args: ComponentArgument[] = [{
      id: 'arg-deep',
      name: 'Deep Text',
      type: 'text',
      defaultValue: '',
    }]
    const bindings: Record<string, ArgumentBinding[]> = {
      'arg-deep': [{ targetNodeId: compDeepText.id, targetProperty: 'content' }],
    }
    setNodeData(graph, component.id, { arguments: args, argumentBindings: bindings })
    setNodeData(graph, instance.id, { argumentValues: { 'arg-deep': 'Deep Value' } })

    const result = resolveArgumentOverrides(graph, instance.id)
    expect(result.textOverrides.get(instDeepText.id)).toBe('Deep Value')
  })
})
