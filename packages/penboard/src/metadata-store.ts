/**
 * Document-level PenBoard metadata store.
 *
 * Manages connections[], dataEntities[], and workspace settings stored in
 * the penboard.json sidecar within the ZIP archive.
 *
 * This data does NOT participate in undo/redo or CRDT sync.
 * It's loaded once at file open and saved at file save.
 */
import type { SceneGraph } from '@penboard/core'
import type { PenBoardDocumentMetadata } from './types/metadata'
import type { ScreenConnection } from './types/connection'
import type { DataEntity, DataField, DataRow } from './types/data-entity'

export const PENBOARD_SIDECAR_KEY = 'penboard.json'

export type MetadataEventType =
  | 'connection:created'
  | 'connection:updated'
  | 'connection:deleted'
  | 'entity:created'
  | 'entity:updated'
  | 'entity:deleted'
  | 'field:created'
  | 'field:updated'
  | 'field:deleted'
  | 'row:created'
  | 'row:updated'
  | 'row:deleted'

export type MetadataListener = (type: MetadataEventType, id: string) => void

/**
 * In-memory store for PenBoard document-level metadata.
 * Backed by penboard.json sidecar in the file ZIP.
 */
export class PenBoardMetadataStore {
  private connections: ScreenConnection[] = []
  private dataEntities: DataEntity[] = []
  private pageTypes: Record<string, string> = {}
  private workspace: string | undefined = undefined
  private listeners: MetadataListener[] = []

  // --- Load/Save ---

  /**
   * Load metadata from a SceneGraph's sidecar JSON (after file parse).
   */
  loadFromGraph(graph: SceneGraph): void {
    const raw = graph.sidecarJson.get(PENBOARD_SIDECAR_KEY) as PenBoardDocumentMetadata | undefined
    if (!raw) {
      this.connections = []
      this.dataEntities = []
      this.pageTypes = {}
      this.workspace = undefined
      return
    }
    this.connections = raw.connections ?? []
    this.dataEntities = raw.dataEntities ?? []
    this.pageTypes = raw.pageTypes ?? {}
    this.workspace = raw.workspace
  }

  /**
   * Save metadata back to a SceneGraph's sidecar JSON (before file export).
   */
  saveToGraph(graph: SceneGraph): void {
    const meta: PenBoardDocumentMetadata = {
      connections: this.connections,
      dataEntities: this.dataEntities,
      pageTypes: Object.keys(this.pageTypes).length > 0 ? this.pageTypes : undefined,
      workspace: this.workspace,
    }
    graph.sidecarJson.set(PENBOARD_SIDECAR_KEY, meta)
  }

  /**
   * Export as a plain JSON object.
   */
  toJSON(): PenBoardDocumentMetadata {
    return {
      connections: [...this.connections],
      dataEntities: [...this.dataEntities],
      pageTypes: Object.keys(this.pageTypes).length > 0 ? { ...this.pageTypes } : undefined,
      workspace: this.workspace,
    }
  }

  // --- Event system ---

  on(listener: MetadataListener): () => void {
    this.listeners.push(listener)
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener)
    }
  }

  private emit(type: MetadataEventType, id: string): void {
    for (const listener of this.listeners) {
      listener(type, id)
    }
  }

  // --- Connection CRUD ---

  getConnections(): readonly ScreenConnection[] {
    return this.connections
  }

  getConnection(id: string): ScreenConnection | undefined {
    return this.connections.find((c) => c.id === id)
  }

  addConnection(connection: ScreenConnection): void {
    this.connections.push(connection)
    this.emit('connection:created', connection.id)
  }

  updateConnection(id: string, changes: Partial<ScreenConnection>): void {
    const idx = this.connections.findIndex((c) => c.id === id)
    if (idx < 0) return
    this.connections[idx] = { ...this.connections[idx], ...changes }
    this.emit('connection:updated', id)
  }

  removeConnection(id: string): void {
    const idx = this.connections.findIndex((c) => c.id === id)
    if (idx < 0) return
    this.connections.splice(idx, 1)
    this.emit('connection:deleted', id)
  }

  // --- Data Entity CRUD ---

  getEntities(): readonly DataEntity[] {
    return this.dataEntities
  }

  getEntity(id: string): DataEntity | undefined {
    return this.dataEntities.find((e) => e.id === id)
  }

  addEntity(entity: DataEntity): void {
    this.dataEntities.push(entity)
    this.emit('entity:created', entity.id)
  }

  updateEntity(id: string, changes: Partial<DataEntity>): void {
    const idx = this.dataEntities.findIndex((e) => e.id === id)
    if (idx < 0) return
    this.dataEntities[idx] = { ...this.dataEntities[idx], ...changes }
    this.emit('entity:updated', id)
  }

  removeEntity(id: string): void {
    const idx = this.dataEntities.findIndex((e) => e.id === id)
    if (idx < 0) return
    this.dataEntities.splice(idx, 1)
    // Cascade: remove relation fields in other entities that reference the deleted entity
    for (const entity of this.dataEntities) {
      entity.fields = entity.fields.filter((f) => f.relationEntityId !== id)
    }
    this.emit('entity:deleted', id)
  }

  // --- Field CRUD ---

  addField(entityId: string, field: DataField): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    entity.fields.push(field)
    this.emit('field:created', field.id)
  }

  updateField(entityId: string, fieldId: string, changes: Partial<DataField>): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    const idx = entity.fields.findIndex((f) => f.id === fieldId)
    if (idx < 0) return
    entity.fields[idx] = { ...entity.fields[idx], ...changes }
    this.emit('field:updated', fieldId)
  }

  removeField(entityId: string, fieldId: string): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    const idx = entity.fields.findIndex((f) => f.id === fieldId)
    if (idx < 0) return
    entity.fields.splice(idx, 1)
    // Clean up field values from all rows
    for (const row of entity.rows) {
      delete row.values[fieldId]
    }
    this.emit('field:deleted', fieldId)
  }

  // --- Row CRUD ---

  addRow(entityId: string, row: DataRow): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    entity.rows.push(row)
    this.emit('row:created', row.id)
  }

  updateRow(entityId: string, rowId: string, fieldId: string, value: unknown): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    const row = entity.rows.find((r) => r.id === rowId)
    if (!row) return
    row.values[fieldId] = value
    this.emit('row:updated', rowId)
  }

  removeRow(entityId: string, rowId: string): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    const idx = entity.rows.findIndex((r) => r.id === rowId)
    if (idx < 0) return
    entity.rows.splice(idx, 1)
    this.emit('row:deleted', rowId)
  }

  // --- ERD Position ---

  updateEntityErdPosition(entityId: string, pos: { x: number; y: number }): void {
    const entity = this.dataEntities.find((e) => e.id === entityId)
    if (!entity) return
    entity.erdPosition = pos
    this.emit('entity:updated', entityId)
  }

  // --- Page Types ---

  getPageType(pageId: string): string {
    return this.pageTypes[pageId] ?? 'screen'
  }

  setPageType(pageId: string, type: string): void {
    if (type === 'screen') {
      delete this.pageTypes[pageId]
    } else {
      this.pageTypes[pageId] = type
    }
  }

  // --- Workspace ---

  getWorkspace(): string | undefined {
    return this.workspace
  }

  setWorkspace(workspace: string | undefined): void {
    this.workspace = workspace
  }
}
