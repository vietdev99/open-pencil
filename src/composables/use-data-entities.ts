/**
 * Vue composable for data entity CRUD with reactivity.
 *
 * Wraps PenBoardMetadataStore entity/field/row methods with Vue reactive
 * computed properties, triggered by metadata event subscriptions.
 * Follows the same pattern as use-connections.ts.
 */

import { computed, ref } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import type { DataEntity, DataField, DataRow } from '@penboard/penboard'

export function useDataEntities() {
  const store = useEditorStore()
  const metadataStore = getOrCreateMetadataStore(store)

  // Reactive version counter -- incremented on any entity/field/row change
  const entityVersion = ref(0)

  // Subscribe to metadata events to trigger reactivity
  metadataStore.on((type) => {
    if (type.startsWith('entity:') || type.startsWith('field:') || type.startsWith('row:')) {
      entityVersion.value++
    }
  })

  const allEntities = computed(() => {
    void entityVersion.value
    return metadataStore.getEntities()
  })

  function getEntity(id: string): DataEntity | undefined {
    return metadataStore.getEntity(id)
  }

  function addEntity(name: string): string {
    const id = crypto.randomUUID()
    const entity: DataEntity = {
      id,
      name,
      fields: [],
      rows: [],
    }
    metadataStore.addEntity(entity)
    store.requestRender()
    return id
  }

  function updateEntity(id: string, changes: Partial<DataEntity>): void {
    metadataStore.updateEntity(id, changes)
    store.requestRender()
  }

  function removeEntity(id: string): void {
    metadataStore.removeEntity(id)
    store.requestRender()
  }

  function addField(entityId: string, field: Omit<DataField, 'id'>): string {
    const id = crypto.randomUUID()
    metadataStore.addField(entityId, { ...field, id })
    store.requestRender()
    return id
  }

  function updateField(entityId: string, fieldId: string, changes: Partial<DataField>): void {
    metadataStore.updateField(entityId, fieldId, changes)
    store.requestRender()
  }

  function removeField(entityId: string, fieldId: string): void {
    metadataStore.removeField(entityId, fieldId)
    store.requestRender()
  }

  function addRow(entityId: string): string {
    const id = crypto.randomUUID()
    const row: DataRow = { id, values: {} }
    metadataStore.addRow(entityId, row)
    store.requestRender()
    return id
  }

  function updateRowValue(entityId: string, rowId: string, fieldId: string, value: unknown): void {
    metadataStore.updateRow(entityId, rowId, fieldId, value)
    store.requestRender()
  }

  function removeRow(entityId: string, rowId: string): void {
    metadataStore.removeRow(entityId, rowId)
    store.requestRender()
  }

  function updateEntityErdPosition(entityId: string, pos: { x: number; y: number }): void {
    metadataStore.updateEntityErdPosition(entityId, pos)
    store.requestRender()
  }

  return {
    entityVersion,
    allEntities,
    getEntity,
    addEntity,
    updateEntity,
    removeEntity,
    addField,
    updateField,
    removeField,
    addRow,
    updateRowValue,
    removeRow,
    updateEntityErdPosition,
    metadataStore,
  }
}
