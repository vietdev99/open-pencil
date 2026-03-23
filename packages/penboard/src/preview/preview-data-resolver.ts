/**
 * Pre-generation data resolution pipeline for preview HTML generation.
 *
 * Transforms a SceneGraph page into fully resolved nodes by:
 * 1. Expanding INSTANCE nodes into actual component content
 * 2. Resolving data bindings against entity sample data
 * 3. Resolving variable references to concrete values
 * 4. Flattening SceneNode to ResolvedNode (v1.1-compatible shape)
 *
 * The pipeline runs in this order to ensure data bindings are resolved
 * before the HTML generator receives them.
 */

import type { SceneGraph, SceneNode, NodeType, Color, Fill, Stroke, Effect, Variable, VariableValue } from '@penboard/core'
import type { PenBoardDocumentMetadata } from '../types/metadata'
import type { ScreenConnection } from '../types/connection'
import type { DataEntity } from '../types/data-entity'
import { resolveDataBinding } from '../binding/resolve-data-binding'
import { resolveArgumentOverrides } from '../arguments/argument-apply'
import { getNodeData } from '../plugin-data'

// ---------------------------------------------------------------------------
// Public types
// ---------------------------------------------------------------------------

export interface ResolvedFill {
  type: 'solid' | 'linear_gradient' | 'radial_gradient'
  color?: string
  angle?: number
  stops?: { color: string; offset: number }[]
}

export interface ResolvedStroke {
  thickness: number
  fill: ResolvedFill[]
}

export interface ResolvedEffect {
  type: 'shadow'
  offsetX: number
  offsetY: number
  blur: number
  spread: number
  color: string
  inner: boolean
}

/** Flattened node shape for the HTML generator (v1.1-compatible). */
export interface ResolvedNode {
  id: string
  type: string // lowercase v1.1-style: 'frame', 'text', 'ellipse', etc.
  name: string
  x?: number
  y?: number
  width?: number | 'fill_container' | 'fit_content'
  height?: number | 'fill_container' | 'fit_content'
  visible: boolean
  opacity: number
  rotation?: number
  fill?: ResolvedFill[]
  stroke?: ResolvedStroke
  effects?: ResolvedEffect[]
  cornerRadius?: number | [number, number, number, number]
  text?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: number
  italic?: boolean
  textAlign?: string
  lineHeight?: number | null
  letterSpacing?: number
  textDecoration?: string
  layout?: 'vertical' | 'horizontal' | 'none'
  gap?: number
  padding?: number | [number, number, number, number]
  justifyContent?: string
  alignItems?: string
  clipContent?: boolean
  children?: ResolvedNode[]
  role?: string
  dataBinding?: { entityId: string; fieldMappings: { fieldId: string; slotKey: string }[] }
  /** For image nodes: base64 data URI or placeholder */
  src?: string
  imageRef?: string
}

export interface ResolvedPage {
  nodes: ResolvedNode[]
  connections: ScreenConnection[]
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Resolve a page's children through the full preview pipeline.
 *
 * @param graph - The SceneGraph
 * @param pageId - The page (CANVAS) node ID
 * @param metadata - Document-level metadata with connections, entities, etc.
 * @returns ResolvedPage with flattened nodes and filtered connections
 */
export function resolvePageForPreview(
  graph: SceneGraph,
  pageId: string,
  metadata: PenBoardDocumentMetadata,
): ResolvedPage {
  const page = graph.getNode(pageId)
  if (!page) return { nodes: [], connections: [] }

  const entities = metadata.dataEntities ?? []
  const connections = (metadata.connections ?? []).filter(
    (c) => c.sourcePageId === pageId,
  )

  // Collect text overrides from data bindings across the page
  const textOverrides = new Map<string, string>()
  collectDataBindingOverrides(graph, pageId, entities, textOverrides)

  // Get page children
  const children = graph.getChildren(pageId)

  // Resolve and flatten each child
  const nodes = children
    .map((child) => resolveAndFlatten(graph, child, entities, textOverrides))
    .filter((n): n is ResolvedNode => n !== null)

  return { nodes, connections }
}

/**
 * Expand an INSTANCE node into its component's content.
 *
 * @param graph - The SceneGraph
 * @param instanceNode - The INSTANCE SceneNode
 * @returns Array of resolved children (deep-cloned with argument overrides applied)
 */
export function expandInstanceNode(
  graph: SceneGraph,
  instanceNode: SceneNode,
): SceneNode[] {
  if (instanceNode.type !== 'INSTANCE' || !instanceNode.componentId) {
    return []
  }

  const component = graph.getNode(instanceNode.componentId)
  if (!component) return []

  // Deep-clone component's children
  const clonedChildren = deepCloneChildren(graph, component.id)

  // Apply argument overrides
  const { textOverrides, propertyOverrides } = resolveArgumentOverrides(graph, instanceNode.id)

  // Apply overrides to cloned children
  for (const child of walkAll(clonedChildren)) {
    const textOv = textOverrides.get(child.id)
    if (textOv !== undefined && child.type === 'TEXT') {
      child.text = textOv
    }
    const propOv = propertyOverrides.get(child.id)
    if (propOv) {
      Object.assign(child, propOv)
    }
  }

  return clonedChildren
}

// ---------------------------------------------------------------------------
// Internal: resolution pipeline
// ---------------------------------------------------------------------------

function resolveAndFlatten(
  graph: SceneGraph,
  node: SceneNode,
  entities: DataEntity[],
  textOverrides: Map<string, string>,
): ResolvedNode | null {
  // Skip invisible nodes
  if (!node.visible) return null

  // Handle INSTANCE nodes: expand to component content
  if (node.type === 'INSTANCE' && node.componentId) {
    return flattenInstanceNode(graph, node, entities, textOverrides)
  }

  // Flatten the node
  return flattenNode(graph, node, entities, textOverrides)
}

function flattenInstanceNode(
  graph: SceneGraph,
  instanceNode: SceneNode,
  entities: DataEntity[],
  textOverrides: Map<string, string>,
): ResolvedNode {
  const component = graph.getNode(instanceNode.componentId!)
  if (!component) {
    return {
      id: instanceNode.id,
      type: 'text',
      name: instanceNode.name,
      visible: true,
      opacity: 1,
      text: '[Component not found]',
    }
  }

  // Get argument overrides
  const argResult = resolveArgumentOverrides(graph, instanceNode.id)

  // Merge text overrides from arguments
  const mergedTextOverrides = new Map(textOverrides)
  for (const [id, text] of argResult.textOverrides) {
    mergedTextOverrides.set(id, text)
  }

  // Build children from component's children with overrides applied
  const componentChildren = graph.getChildren(component.id)
  const resolvedChildren = componentChildren
    .map((child) => {
      // Apply property overrides
      let effectiveChild = child
      const propOv = argResult.propertyOverrides.get(child.id)
      if (propOv) {
        effectiveChild = { ...child, ...propOv } as SceneNode
      }
      return resolveAndFlatten(graph, effectiveChild, entities, mergedTextOverrides)
    })
    .filter((n): n is ResolvedNode => n !== null)

  // Build resolved node using instance's position + component's layout
  const nodeData = getNodeData(instanceNode)
  return {
    id: instanceNode.id,
    type: 'frame',
    name: instanceNode.name || component.name,
    x: instanceNode.x,
    y: instanceNode.y,
    width: instanceNode.width || component.width,
    height: instanceNode.height || component.height,
    visible: instanceNode.visible,
    opacity: instanceNode.opacity,
    rotation: instanceNode.rotation || undefined,
    fill: mapFills(component.fills),
    stroke: mapStroke(component.strokes),
    effects: mapEffects(component.effects),
    cornerRadius: mapCornerRadius(component),
    layout: mapLayoutMode(component.layoutMode),
    gap: component.itemSpacing || undefined,
    padding: mapPadding(component),
    justifyContent: mapJustifyContent(component.primaryAxisAlign),
    alignItems: mapAlignItems(component.counterAxisAlign),
    clipContent: component.clipsContent || undefined,
    children: resolvedChildren,
    role: nodeData.context || undefined,
    dataBinding: nodeData.dataBinding || undefined,
  }
}

function flattenNode(
  graph: SceneGraph,
  node: SceneNode,
  entities: DataEntity[],
  textOverrides: Map<string, string>,
): ResolvedNode | null {
  const nodeData = getNodeData(node)
  const role = nodeData.context || undefined
  const type = mapNodeType(node.type)

  // Resolve children recursively
  let resolvedChildren: ResolvedNode[] | undefined
  if (isContainerType(node.type)) {
    const children = graph.getChildren(node.id)
    resolvedChildren = children
      .map((child) => resolveAndFlatten(graph, child, entities, textOverrides))
      .filter((n): n is ResolvedNode => n !== null)
  }

  // Build resolved node
  const resolved: ResolvedNode = {
    id: node.id,
    type,
    name: node.name,
    x: node.x || undefined,
    y: node.y || undefined,
    width: mapSizing(node.width, node.primaryAxisSizing, node.layoutMode === 'HORIZONTAL'),
    height: mapSizing(node.height, node.counterAxisSizing, node.layoutMode === 'VERTICAL'),
    visible: node.visible,
    opacity: node.opacity,
    rotation: node.rotation || undefined,
    fill: mapFills(node.fills),
    stroke: mapStroke(node.strokes),
    effects: mapEffects(node.effects),
    cornerRadius: mapCornerRadius(node),
    role,
    dataBinding: nodeData.dataBinding || undefined,
  }

  // Container/layout props
  if (isContainerType(node.type)) {
    resolved.layout = mapLayoutMode(node.layoutMode)
    resolved.gap = node.itemSpacing || undefined
    resolved.padding = mapPadding(node)
    resolved.justifyContent = mapJustifyContent(node.primaryAxisAlign)
    resolved.alignItems = mapAlignItems(node.counterAxisAlign)
    resolved.clipContent = node.clipsContent || undefined
    resolved.children = resolvedChildren
  }

  // Text props
  if (node.type === 'TEXT') {
    // Check for text override from data binding
    const override = textOverrides.get(node.id)
    resolved.text = override ?? node.text
    resolved.fontSize = node.fontSize
    resolved.fontFamily = node.fontFamily || undefined
    resolved.fontWeight = node.fontWeight || undefined
    resolved.italic = node.italic || undefined
    resolved.textAlign = node.textAlignHorizontal?.toLowerCase()
    resolved.lineHeight = node.lineHeight
    resolved.letterSpacing = node.letterSpacing || undefined
    resolved.textDecoration = node.textDecoration !== 'NONE' ? node.textDecoration?.toLowerCase() : undefined
  }

  // Image nodes: resolve from graph.images
  if (hasImageFill(node)) {
    const imageHash = node.fills.find((f) => f.type === 'IMAGE')?.imageHash
    if (imageHash) {
      const imageData = graph.images.get(imageHash)
      if (imageData) {
        resolved.src = `data:image/png;base64,${uint8ArrayToBase64(imageData)}`
      } else {
        resolved.src = ''
      }
      resolved.imageRef = imageHash
      resolved.type = 'image'
    }
  }

  // Expand dropdown/select options from entity rows
  if (
    (role === 'dropdown' || role === 'select') &&
    nodeData.dataBinding
  ) {
    resolved.children = expandDropdownOptions(resolved, entities, nodeData.dataBinding)
  }

  // Resolve variable bindings to concrete values
  resolveVariableBindings(graph, node, resolved)

  return resolved
}

// ---------------------------------------------------------------------------
// Variable resolution
// ---------------------------------------------------------------------------

function resolveVariableBindings(
  graph: SceneGraph,
  node: SceneNode,
  resolved: ResolvedNode,
): void {
  if (!node.boundVariables || Object.keys(node.boundVariables).length === 0) return

  for (const [field, varId] of Object.entries(node.boundVariables)) {
    const variable = graph.variables.get(varId)
    if (!variable) continue

    const value = resolveVariableValue(graph, variable)
    if (value === undefined) continue

    if (field === 'fills' && isColorValue(value)) {
      const color = value as Color
      const hex = colorToHex(color)
      if (resolved.fill && resolved.fill.length > 0) {
        resolved.fill[0] = { type: 'solid', color: hex }
      } else {
        resolved.fill = [{ type: 'solid', color: hex }]
      }
    }
    // Add more field mappings as needed
  }
}

function resolveVariableValue(
  graph: SceneGraph,
  variable: Variable,
): VariableValue | undefined {
  const collection = graph.variableCollections.get(variable.collectionId)
  if (!collection) return undefined

  const activeModeId = graph.activeMode.get(collection.id) ?? collection.defaultModeId
  let value = variable.valuesByMode[activeModeId]
  if (value === undefined) {
    // Fallback to default mode
    value = variable.valuesByMode[collection.defaultModeId]
  }

  // Resolve alias
  if (value && typeof value === 'object' && 'aliasId' in value) {
    const aliasVar = graph.variables.get(value.aliasId)
    if (aliasVar) return resolveVariableValue(graph, aliasVar)
    return undefined
  }

  return value
}

function isColorValue(value: VariableValue): value is Color {
  return typeof value === 'object' && value !== null && 'r' in value && 'g' in value && 'b' in value
}

// ---------------------------------------------------------------------------
// Type mapping helpers
// ---------------------------------------------------------------------------

const NODE_TYPE_MAP: Record<string, string> = {
  FRAME: 'frame',
  GROUP: 'group',
  RECTANGLE: 'rectangle',
  ROUNDED_RECTANGLE: 'rectangle',
  ELLIPSE: 'ellipse',
  TEXT: 'text',
  LINE: 'line',
  STAR: 'polygon',
  POLYGON: 'polygon',
  VECTOR: 'path',
  COMPONENT: 'frame',
  COMPONENT_SET: 'frame',
  INSTANCE: 'frame',
  SECTION: 'frame',
  CANVAS: 'frame',
  CONNECTOR: 'line',
  SHAPE_WITH_TEXT: 'frame',
}

function mapNodeType(nodeType: NodeType): string {
  return NODE_TYPE_MAP[nodeType] ?? 'div'
}

const CONTAINER_TYPES = new Set<NodeType>([
  'FRAME', 'GROUP', 'SECTION', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE', 'CANVAS', 'SHAPE_WITH_TEXT',
])

function isContainerType(nodeType: NodeType): boolean {
  return CONTAINER_TYPES.has(nodeType)
}

function mapLayoutMode(mode: string): 'vertical' | 'horizontal' | 'none' {
  if (mode === 'VERTICAL') return 'vertical'
  if (mode === 'HORIZONTAL') return 'horizontal'
  return 'none'
}

function mapJustifyContent(align: string): string | undefined {
  const map: Record<string, string> = {
    MIN: 'start',
    CENTER: 'center',
    MAX: 'end',
    SPACE_BETWEEN: 'space_between',
  }
  return map[align]
}

function mapAlignItems(align: string): string | undefined {
  const map: Record<string, string> = {
    MIN: 'start',
    CENTER: 'center',
    MAX: 'end',
    STRETCH: 'stretch',
    BASELINE: 'baseline',
  }
  return map[align]
}

function mapSizing(
  dimension: number,
  sizing: string,
  isPrimaryAxis: boolean,
): number | 'fill_container' | 'fit_content' | undefined {
  if (sizing === 'FILL') return 'fill_container'
  if (sizing === 'HUG') return 'fit_content'
  return dimension || undefined
}

function mapPadding(node: SceneNode): number | [number, number, number, number] | undefined {
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = node
  if (paddingTop === 0 && paddingRight === 0 && paddingBottom === 0 && paddingLeft === 0) {
    return undefined
  }
  if (paddingTop === paddingRight && paddingRight === paddingBottom && paddingBottom === paddingLeft) {
    return paddingTop
  }
  return [paddingTop, paddingRight, paddingBottom, paddingLeft]
}

function mapCornerRadius(
  node: SceneNode,
): number | [number, number, number, number] | undefined {
  if (node.independentCorners) {
    const corners: [number, number, number, number] = [
      node.topLeftRadius,
      node.topRightRadius,
      node.bottomRightRadius,
      node.bottomLeftRadius,
    ]
    if (corners.every((c) => c === 0)) return undefined
    return corners
  }
  return node.cornerRadius || undefined
}

// ---------------------------------------------------------------------------
// Fill/Stroke/Effect mapping
// ---------------------------------------------------------------------------

function colorToHex(color: Color): string {
  const r = Math.round(color.r * 255)
  const g = Math.round(color.g * 255)
  const b = Math.round(color.b * 255)
  if (color.a !== undefined && color.a < 1) {
    return `rgba(${r}, ${g}, ${b}, ${color.a.toFixed(2)})`
  }
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function mapFills(fills: Fill[]): ResolvedFill[] | undefined {
  if (!fills || fills.length === 0) return undefined
  const visible = fills.filter((f) => f.visible !== false)
  if (visible.length === 0) return undefined

  return visible.map((fill) => {
    if (fill.type === 'SOLID') {
      return { type: 'solid' as const, color: colorToHex(fill.color) }
    }
    if (fill.type === 'GRADIENT_LINEAR') {
      const stops = (fill.gradientStops ?? []).map((s) => ({
        color: colorToHex(s.color),
        offset: s.position,
      }))
      return { type: 'linear_gradient' as const, angle: 180, stops }
    }
    if (fill.type === 'GRADIENT_RADIAL') {
      const stops = (fill.gradientStops ?? []).map((s) => ({
        color: colorToHex(s.color),
        offset: s.position,
      }))
      return { type: 'radial_gradient' as const, stops }
    }
    // IMAGE fills handled separately
    return { type: 'solid' as const, color: '#cccccc' }
  })
}

function mapStroke(strokes: Stroke[]): ResolvedStroke | undefined {
  if (!strokes || strokes.length === 0) return undefined
  const visible = strokes.filter((s) => s.visible !== false)
  if (visible.length === 0) return undefined

  const stroke = visible[0]
  return {
    thickness: stroke.weight,
    fill: [{ type: 'solid', color: colorToHex(stroke.color) }],
  }
}

function mapEffects(effects: Effect[]): ResolvedEffect[] | undefined {
  if (!effects || effects.length === 0) return undefined
  const visible = effects.filter((e) => e.visible !== false)
  if (visible.length === 0) return undefined

  const mapped: ResolvedEffect[] = []
  for (const effect of visible) {
    if (effect.type === 'DROP_SHADOW' || effect.type === 'INNER_SHADOW') {
      mapped.push({
        type: 'shadow',
        offsetX: effect.offset.x,
        offsetY: effect.offset.y,
        blur: effect.radius,
        spread: effect.spread,
        color: colorToHex(effect.color),
        inner: effect.type === 'INNER_SHADOW',
      })
    }
  }
  return mapped.length > 0 ? mapped : undefined
}

function hasImageFill(node: SceneNode): boolean {
  return node.fills.some((f) => f.type === 'IMAGE' && f.imageHash)
}

// ---------------------------------------------------------------------------
// Dropdown expansion
// ---------------------------------------------------------------------------

function expandDropdownOptions(
  node: ResolvedNode,
  entities: DataEntity[],
  binding: { entityId: string; fieldMappings: { fieldId: string; slotKey: string }[] },
): ResolvedNode[] {
  const entity = entities.find((e) => e.id === binding.entityId)
  if (!entity || entity.rows.length === 0) return node.children ?? []

  const fieldId =
    binding.fieldMappings[0]?.fieldId ?? entity.fields[0]?.id
  if (!fieldId) return node.children ?? []

  return entity.rows.map((row, i) => {
    const value = row.values[fieldId]
    return {
      id: `${node.id}__opt${i}`,
      type: 'text',
      name: `option-${i}`,
      visible: true,
      opacity: 1,
      text: value != null ? String(value) : '',
    }
  })
}

// ---------------------------------------------------------------------------
// Data binding override collection
// ---------------------------------------------------------------------------

function collectDataBindingOverrides(
  graph: SceneGraph,
  pageId: string,
  entities: DataEntity[],
  overrides: Map<string, string>,
): void {
  const page = graph.getNode(pageId)
  if (!page) return

  // Walk all nodes on the page, resolve data bindings
  function walk(nodeId: string): void {
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    if (data.dataBinding) {
      const bindingOverrides = resolveDataBinding(graph, nodeId, entities)
      for (const [id, text] of bindingOverrides) {
        overrides.set(id, text)
      }
    }

    for (const childId of node.childIds) {
      walk(childId)
    }
  }

  walk(pageId)
}

// ---------------------------------------------------------------------------
// Deep clone helpers
// ---------------------------------------------------------------------------

function deepCloneChildren(graph: SceneGraph, parentId: string): SceneNode[] {
  const children = graph.getChildren(parentId)
  return children.map((child) => {
    const cloned = { ...child }
    // Recursively clone children
    if (child.childIds.length > 0) {
      const clonedGrandchildren = deepCloneChildren(graph, child.id)
      // Note: we don't modify childIds since the HTML generator uses graph.getChildren
      // The cloned children array is just for walkAll iteration
      ;(cloned as any)._clonedChildren = clonedGrandchildren
    }
    return cloned
  })
}

function* walkAll(nodes: SceneNode[]): Generator<SceneNode> {
  for (const node of nodes) {
    yield node
    const clonedChildren = (node as any)._clonedChildren
    if (clonedChildren) {
      yield* walkAll(clonedChildren)
    }
  }
}

// ---------------------------------------------------------------------------
// Base64 encoding helper
// ---------------------------------------------------------------------------

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}
