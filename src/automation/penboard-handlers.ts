/**
 * Browser-side PenBoard command handlers for MCP automation.
 *
 * Dispatches penboard-specific commands (entity/connection/binding/context/
 * preview/workflow) to the live EditorStore + PenBoardMetadataStore.
 *
 * All handlers follow the action-based dispatch pattern:
 *   { name: 'manage_entities', action: 'add_entity', ... }
 */
import type { EditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import {
  getNodeData,
  setNodeData,
  generatePreviewHTML,
  buildWorkflowGraph,
  filterGraphByFocus,
  generateMermaid,
} from '@penboard/penboard'
import type {
  ScreenConnection,
  DataEntity,
  DataField,
  DataRow,
  FieldMapping,
} from '@penboard/penboard'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface PenBoardCommandArgs {
  name: string
  [key: string]: unknown
}

// ---------------------------------------------------------------------------
// Main dispatcher
// ---------------------------------------------------------------------------

export async function handlePenBoardCommand(
  store: EditorStore,
  args: unknown
): Promise<unknown> {
  const { name, ...params } = args as PenBoardCommandArgs
  if (!name) throw new Error('Missing "name" in penboard command args')

  switch (name) {
    case 'manage_entities':
      return handleManageEntities(store, params)
    case 'manage_connections':
      return handleManageConnections(store, params)
    case 'manage_data_binding':
      return handleManageDataBinding(store, params)
    case 'set_context':
      return handleSetContext(store, params)
    case 'get_context':
      return handleGetContext(store, params)
    case 'generate_preview':
      return handleGeneratePreview(store, params)
    case 'export_workflow':
      return handleExportWorkflow(store, params)
    case 'get_workspace':
      return handleGetWorkspace(store)
    default:
      throw new Error(`Unknown penboard command: ${name}`)
  }
}

// ---------------------------------------------------------------------------
// manage_entities
// ---------------------------------------------------------------------------

function handleManageEntities(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const ms = getOrCreateMetadataStore(store)
  const action = params.action as string
  if (!action) throw new Error('Missing "action" in manage_entities')

  switch (action) {
    case 'add_entity': {
      const id = crypto.randomUUID()
      const entity: DataEntity = {
        id,
        name: (params.name as string) ?? 'Untitled Entity',
        fields: [],
        rows: [],
      }
      ms.addEntity(entity)
      return { ok: true, result: entity }
    }
    case 'update_entity': {
      const id = params.id as string
      if (!id) throw new Error('Missing "id" for update_entity')
      const changes = parseJsonParam(params.changes) as Partial<DataEntity>
      ms.updateEntity(id, changes)
      const updated = ms.getEntity(id)
      return { ok: true, result: updated }
    }
    case 'remove_entity': {
      const id = params.id as string
      if (!id) throw new Error('Missing "id" for remove_entity')
      ms.removeEntity(id)
      return { ok: true, result: { deleted: id } }
    }
    case 'add_field': {
      const entityId = params.entityId as string
      if (!entityId) throw new Error('Missing "entityId" for add_field')
      const id = crypto.randomUUID()
      const fieldData = parseJsonParam(params.field) as Partial<DataField> | undefined
      const field: DataField = {
        ...fieldData,
        id,
        name: (params.name as string) ?? fieldData?.name ?? 'Untitled Field',
        type: fieldData?.type ?? 'text',
      } as DataField
      ms.addField(entityId, field)
      return { ok: true, result: field }
    }
    case 'update_field': {
      const entityId = params.entityId as string
      const fieldId = params.fieldId as string
      if (!entityId || !fieldId) throw new Error('Missing "entityId" or "fieldId" for update_field')
      const changes = parseJsonParam(params.changes) as Partial<DataField>
      ms.updateField(entityId, fieldId, changes)
      return { ok: true, result: { entityId, fieldId, ...changes } }
    }
    case 'remove_field': {
      const entityId = params.entityId as string
      const fieldId = params.fieldId as string
      if (!entityId || !fieldId) throw new Error('Missing "entityId" or "fieldId" for remove_field')
      ms.removeField(entityId, fieldId)
      return { ok: true, result: { deleted: fieldId } }
    }
    case 'add_row': {
      const entityId = params.entityId as string
      if (!entityId) throw new Error('Missing "entityId" for add_row')
      const id = crypto.randomUUID()
      const values = parseJsonParam(params.values) as Record<string, unknown> | undefined
      const row: DataRow = { id, values: values ?? {} }
      ms.addRow(entityId, row)
      return { ok: true, result: row }
    }
    case 'update_row': {
      const entityId = params.entityId as string
      const rowId = params.rowId as string
      const fieldId = params.fieldId as string
      if (!entityId || !rowId || !fieldId)
        throw new Error('Missing "entityId", "rowId", or "fieldId" for update_row')
      const value = params.value
      ms.updateRow(entityId, rowId, fieldId, value)
      return { ok: true, result: { entityId, rowId, fieldId, value } }
    }
    case 'remove_row': {
      const entityId = params.entityId as string
      const rowId = params.rowId as string
      if (!entityId || !rowId) throw new Error('Missing "entityId" or "rowId" for remove_row')
      ms.removeRow(entityId, rowId)
      return { ok: true, result: { deleted: rowId } }
    }
    case 'list_entities': {
      return { ok: true, result: ms.getEntities() }
    }
    case 'get_entity': {
      const id = params.id as string
      if (!id) throw new Error('Missing "id" for get_entity')
      const entity = ms.getEntity(id)
      if (!entity) throw new Error(`Entity not found: ${id}`)
      return { ok: true, result: entity }
    }
    default:
      throw new Error(`Unknown manage_entities action: ${action}`)
  }
}

// ---------------------------------------------------------------------------
// manage_connections
// ---------------------------------------------------------------------------

function handleManageConnections(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const ms = getOrCreateMetadataStore(store)
  const action = params.action as string
  if (!action) throw new Error('Missing "action" in manage_connections')

  switch (action) {
    case 'add_connection': {
      const id = crypto.randomUUID()
      const connection: ScreenConnection = {
        id,
        sourceElementId: params.sourceElementId as string ?? '',
        sourcePageId: params.sourcePageId as string ?? '',
        targetPageId: params.targetPageId as string ?? '',
        targetFrameId: (params.targetFrameId as string) || undefined,
        label: (params.label as string) || undefined,
        triggerEvent: (params.triggerEvent as ScreenConnection['triggerEvent']) ?? 'click',
        transitionType: (params.transitionType as ScreenConnection['transitionType']) ?? 'push',
      }
      ms.addConnection(connection)
      store.requestRender()
      return { ok: true, result: connection }
    }
    case 'update_connection': {
      const id = params.id as string
      if (!id) throw new Error('Missing "id" for update_connection')
      const changes: Partial<ScreenConnection> = {}
      if (params.sourceElementId !== undefined) changes.sourceElementId = params.sourceElementId as string
      if (params.sourcePageId !== undefined) changes.sourcePageId = params.sourcePageId as string
      if (params.targetPageId !== undefined) changes.targetPageId = params.targetPageId as string
      if (params.targetFrameId !== undefined) changes.targetFrameId = params.targetFrameId as string
      if (params.label !== undefined) changes.label = params.label as string
      if (params.triggerEvent !== undefined)
        changes.triggerEvent = params.triggerEvent as ScreenConnection['triggerEvent']
      if (params.transitionType !== undefined)
        changes.transitionType = params.transitionType as ScreenConnection['transitionType']
      ms.updateConnection(id, changes)
      store.requestRender()
      const updated = ms.getConnection(id)
      return { ok: true, result: updated }
    }
    case 'remove_connection': {
      const id = params.id as string
      if (!id) throw new Error('Missing "id" for remove_connection')
      ms.removeConnection(id)
      store.requestRender()
      return { ok: true, result: { deleted: id } }
    }
    case 'list_connections': {
      let connections = ms.getConnections()
      const pageId = params.pageId as string | undefined
      if (pageId) {
        connections = connections.filter(
          (c) => c.sourcePageId === pageId || c.targetPageId === pageId
        )
      }
      return { ok: true, result: connections }
    }
    default:
      throw new Error(`Unknown manage_connections action: ${action}`)
  }
}

// ---------------------------------------------------------------------------
// manage_data_binding
// ---------------------------------------------------------------------------

function handleManageDataBinding(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const action = params.action as string
  if (!action) throw new Error('Missing "action" in manage_data_binding')

  switch (action) {
    case 'set_binding': {
      const nodeId = params.nodeId as string
      if (!nodeId) throw new Error('Missing "nodeId" for set_binding')
      const entityId = params.entityId as string
      if (!entityId) throw new Error('Missing "entityId" for set_binding')
      const mappingsRaw = parseJsonParam(params.fieldMappings) as FieldMapping[] | undefined
      const fieldMappings: FieldMapping[] = mappingsRaw ?? []
      const node = store.graph.getNode(nodeId)
      if (!node) throw new Error(`Node not found: ${nodeId}`)
      setNodeData(store.graph, nodeId, {
        dataBinding: { entityId, fieldMappings },
      })
      store.requestRender()
      return { ok: true, result: { nodeId, dataBinding: { entityId, fieldMappings } } }
    }
    case 'remove_binding': {
      const nodeId = params.nodeId as string
      if (!nodeId) throw new Error('Missing "nodeId" for remove_binding')
      const node = store.graph.getNode(nodeId)
      if (!node) throw new Error(`Node not found: ${nodeId}`)
      setNodeData(store.graph, nodeId, { dataBinding: undefined })
      store.requestRender()
      return { ok: true, result: { nodeId, removed: true } }
    }
    case 'list_bindings': {
      const pageId = params.pageId as string
      if (!pageId) throw new Error('Missing "pageId" for list_bindings')
      const page = store.graph.getNode(pageId)
      if (!page) throw new Error(`Page not found: ${pageId}`)
      const bindings: Array<{ nodeId: string; nodeName: string; binding: unknown }> = []
      walkNodes(store, pageId, (node) => {
        const data = getNodeData(node)
        if (data.dataBinding) {
          bindings.push({
            nodeId: node.id,
            nodeName: node.name,
            binding: data.dataBinding,
          })
        }
      })
      return { ok: true, result: bindings }
    }
    default:
      throw new Error(`Unknown manage_data_binding action: ${action}`)
  }
}

// ---------------------------------------------------------------------------
// set_context / get_context
// ---------------------------------------------------------------------------

function handleSetContext(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const nodeId = params.nodeId as string
  const context = params.context as string
  if (!nodeId) throw new Error('Missing "nodeId" for set_context')
  if (context === undefined) throw new Error('Missing "context" for set_context')
  const node = store.graph.getNode(nodeId)
  if (!node) throw new Error(`Node not found: ${nodeId}`)
  setNodeData(store.graph, nodeId, { context })
  return { ok: true, result: { nodeId, context } }
}

function handleGetContext(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const nodeId = params.nodeId as string
  if (!nodeId) throw new Error('Missing "nodeId" for get_context')
  const node = store.graph.getNode(nodeId)
  if (!node) throw new Error(`Node not found: ${nodeId}`)
  const data = getNodeData(node)
  return { ok: true, result: { nodeId, name: node.name, context: data.context ?? null } }
}

// ---------------------------------------------------------------------------
// generate_preview
// ---------------------------------------------------------------------------

function handleGeneratePreview(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const pageId = params.pageId as string
  if (!pageId) throw new Error('Missing "pageId" for generate_preview')
  const frameId = (params.frameId as string) || null
  const ms = getOrCreateMetadataStore(store)
  const pageType = ms.getPageType(pageId)
  if (pageType !== 'screen') {
    throw new Error(`Page ${pageId} is type "${pageType}", not "screen". Preview is only for screen pages.`)
  }
  const metadata = ms.toJSON()
  const html = generatePreviewHTML(store.graph, pageId, frameId, metadata)
  return { ok: true, result: { html } }
}

// ---------------------------------------------------------------------------
// export_workflow
// ---------------------------------------------------------------------------

function handleExportWorkflow(
  store: EditorStore,
  params: Record<string, unknown>
): unknown {
  const format = (params.format as string) ?? 'mermaid'
  const focusPageId = params.focusPageId as string | undefined
  const ms = getOrCreateMetadataStore(store)

  let graph = buildWorkflowGraph(store.graph, ms)
  if (focusPageId) {
    graph = filterGraphByFocus(graph, focusPageId)
  }

  const mermaidText = generateMermaid(graph)

  if (format === 'mermaid') {
    return { ok: true, result: { mermaid: mermaidText } }
  }

  if (format === 'svg') {
    // SVG rendering requires mermaid library which runs in DOM context.
    // Return mermaid text with a flag indicating SVG was requested but
    // server-side SVG rendering is not available in this handler.
    // The MCP tool layer can render SVG if needed via mermaid-js.
    return { ok: true, result: { mermaid: mermaidText, format: 'svg', note: 'SVG rendering requires mermaid-js DOM. Use mermaid text to render client-side.' } }
  }

  throw new Error(`Unknown export_workflow format: ${format}`)
}

// ---------------------------------------------------------------------------
// get_workspace
// ---------------------------------------------------------------------------

function handleGetWorkspace(store: EditorStore): unknown {
  const ms = getOrCreateMetadataStore(store)
  const workspace = ms.getWorkspace()
  if (!workspace) {
    return { ok: false, error: 'No workspace configured in this document' }
  }
  return { ok: true, result: workspace }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Walk all nodes in a page subtree, invoking callback for each.
 */
function walkNodes(
  store: EditorStore,
  rootId: string,
  callback: (node: ReturnType<EditorStore['graph']['getNode']> & {}) => void
): void {
  const stack = [rootId]
  while (stack.length > 0) {
    const id = stack.pop()!
    const node = store.graph.getNode(id)
    if (!node) continue
    callback(node)
    if (node.childIds) {
      for (const childId of node.childIds) {
        stack.push(childId)
      }
    }
  }
}

/**
 * Parse a parameter that may be a JSON string or already an object.
 */
function parseJsonParam(value: unknown): unknown {
  if (value === undefined || value === null) return undefined
  if (typeof value === 'string') {
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  }
  return value
}
