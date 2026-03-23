/**
 * Pure argument resolution pipeline.
 *
 * Maps argument definitions + bindings + instance values into per-node
 * property overrides for canvas rendering.
 *
 * PURE FUNCTIONS: do not modify the graph.
 */

import type { SceneGraph, SceneNode, Color, Fill } from '@penboard/core'
import { getNodeData } from '../plugin-data'

/**
 * Parse a hex color string (e.g. '#FF0000') into a Color object.
 */
function parseHexColor(hex: string): Color {
  const h = hex.replace('#', '')
  return {
    r: parseInt(h.slice(0, 2), 16) / 255,
    g: parseInt(h.slice(2, 4), 16) / 255,
    b: parseInt(h.slice(4, 6), 16) / 255,
    a: 1,
  }
}

/**
 * Apply a property value to a SceneNode, returning a partial override object.
 * Does NOT mutate the node -- returns overrides for the renderer.
 *
 * Supported properties:
 * - 'content' (TEXT node) -> { text: String(value) }
 * - 'visible' -> { visible: Boolean(value) }
 * - 'opacity' -> { opacity: Number(value) }
 * - 'width' -> { width: Number(value) }
 * - 'height' -> { height: Number(value) }
 * - 'gap' -> { itemSpacing: Number(value) }
 * - 'name' -> { name: String(value) }
 * - 'fontSize' (TEXT node) -> update via styleRuns if exists
 * - 'fill.0.color' -> clone fills[0] with updated color
 * - 'stroke.fill.0.color' -> clone strokes[0] with updated color
 * - Unknown -> {}
 */
export function applyPropertyValue(
  node: SceneNode,
  property: string,
  value: string | number | boolean
): Partial<SceneNode> {
  switch (property) {
    case 'content': {
      if (node.type === 'TEXT') {
        return { text: String(value) }
      }
      return {}
    }

    case 'visible':
      return { visible: Boolean(value) }

    case 'opacity':
      return { opacity: Number(value) }

    case 'width':
      return { width: Number(value) }

    case 'height':
      return { height: Number(value) }

    case 'gap':
      return { itemSpacing: Number(value) }

    case 'name':
      return { name: String(value) }

    case 'fontSize': {
      if (node.type === 'TEXT') {
        return { fontSize: Number(value) }
      }
      return {}
    }

    case 'fill.0.color': {
      if (!node.fills || node.fills.length === 0) return {}
      const clonedFills: Fill[] = node.fills.map((f) => ({ ...f }))
      clonedFills[0] = { ...clonedFills[0], color: parseHexColor(String(value)) }
      return { fills: clonedFills }
    }

    case 'stroke.fill.0.color': {
      if (!node.strokes || node.strokes.length === 0) return {}
      const clonedStrokes = node.strokes.map((s) => ({ ...s }))
      clonedStrokes[0] = { ...clonedStrokes[0], color: parseHexColor(String(value)) }
      return { strokes: clonedStrokes }
    }

    default:
      return {}
  }
}

/**
 * Build a map of component child ID -> instance child ID by walking
 * instance children recursively, using child.componentId as key.
 */
function buildComponentToInstanceMap(
  graph: SceneGraph,
  instanceId: string
): Map<string, string> {
  const mapping = new Map<string, string>()

  function walk(nodeId: string): void {
    const node = graph.getNode(nodeId)
    if (!node) return
    for (const childId of node.childIds) {
      const child = graph.getNode(childId)
      if (!child) continue
      if (child.componentId) {
        mapping.set(child.componentId, child.id)
      }
      if (child.childIds.length > 0) {
        walk(child.id)
      }
    }
  }

  walk(instanceId)
  return mapping
}

/**
 * Resolve argument overrides for an instance node.
 *
 * Returns two maps:
 * - textOverrides: Map<instanceChildId, string> for text overrides
 * - propertyOverrides: Map<instanceChildId, Partial<SceneNode>> for all other property overrides
 *
 * PURE FUNCTION: does not modify the graph.
 */
export function resolveArgumentOverrides(
  graph: SceneGraph,
  instanceId: string
): { textOverrides: Map<string, string>; propertyOverrides: Map<string, Partial<SceneNode>> } {
  const textOverrides = new Map<string, string>()
  const propertyOverrides = new Map<string, Partial<SceneNode>>()

  const instance = graph.getNode(instanceId)
  if (!instance || instance.type !== 'INSTANCE' || !instance.componentId) {
    return { textOverrides, propertyOverrides }
  }

  const component = graph.getNode(instance.componentId)
  if (!component) {
    return { textOverrides, propertyOverrides }
  }

  // Read argument definitions and bindings from component
  const compData = getNodeData(component)
  const args = compData.arguments
  const argBindings = compData.argumentBindings
  if (!args || !argBindings || args.length === 0) {
    return { textOverrides, propertyOverrides }
  }

  // Read argument values from instance
  const instData = getNodeData(instance)
  const argValues = instData.argumentValues ?? {}

  // Build mapping: component child ID -> instance child ID
  const compToInstMap = buildComponentToInstanceMap(graph, instanceId)

  for (const arg of args) {
    const value = argValues[arg.id] ?? arg.defaultValue
    const bindings = argBindings[arg.id]
    if (!bindings) continue

    for (const binding of bindings) {
      // Map component child ID to instance child ID
      const instChildId = compToInstMap.get(binding.targetNodeId)
      if (!instChildId) continue

      const instChild = graph.getNode(instChildId)
      if (!instChild) continue

      const override = applyPropertyValue(instChild, binding.targetProperty, value)

      // If override has 'text' key -> textOverrides, else -> propertyOverrides
      if ('text' in override) {
        textOverrides.set(instChildId, override.text as string)
      } else if (Object.keys(override).length > 0) {
        // Merge with existing overrides for the same node
        const existing = propertyOverrides.get(instChildId) ?? {}
        propertyOverrides.set(instChildId, { ...existing, ...override })
      }
    }
  }

  return { textOverrides, propertyOverrides }
}
