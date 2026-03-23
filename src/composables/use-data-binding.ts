/**
 * Vue composable for data binding CRUD with undo/redo.
 *
 * Provides reactive binding state for the selected node, methods for
 * setting/clearing/updating bindings with undo support, and automatic
 * cascade cleanup when entities are deleted.
 *
 * Follows the patterns of use-node-context.ts (pluginData + undo) and
 * use-data-entities.ts (metadata event subscription for reactivity).
 */

import { computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import {
  getNodeData,
  setNodeData,
  clearBindingsForEntity,
} from '@penboard/penboard'
import type { DataBinding, FieldMapping } from '@penboard/penboard'

export function useDataBinding() {
  const store = useEditorStore()
  const metadataStore = getOrCreateMetadataStore(store)

  // --- Reactive binding state ---

  /** Current dataBinding for the single selected node. */
  const binding = computed(() => {
    void store.state.sceneVersion
    const node = store.selectedNode.value
    if (!node) return undefined
    return getNodeData(node).dataBinding
  })

  /** The DataEntity referenced by the current binding, if any. */
  const boundEntity = computed(() => {
    if (!binding.value) return undefined
    return metadataStore.getEntity(binding.value.entityId)
  })

  // --- Binding CRUD with undo/redo ---

  /**
   * Set dataBinding on a node with undo/redo support.
   */
  function setBinding(nodeId: string, newBinding: DataBinding): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const previousBinding = getNodeData(node).dataBinding

    setNodeData(graph, nodeId, { dataBinding: newBinding })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Set data binding',
      forward: () => {
        setNodeData(graph, nodeId, { dataBinding: newBinding })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { dataBinding: previousBinding })
        store.requestRender()
      },
    })
  }

  /**
   * Remove dataBinding from a node with undo/redo support.
   */
  function clearBinding(nodeId: string): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const previousBinding = getNodeData(node).dataBinding
    if (!previousBinding) return

    setNodeData(graph, nodeId, { dataBinding: undefined })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Clear data binding',
      forward: () => {
        setNodeData(graph, nodeId, { dataBinding: undefined })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { dataBinding: previousBinding })
        store.requestRender()
      },
    })
  }

  /**
   * Update only the fieldMappings array on an existing binding with undo/redo.
   */
  function updateFieldMappings(nodeId: string, mappings: FieldMapping[]): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const currentBinding = getNodeData(node).dataBinding
    if (!currentBinding) return

    const updatedBinding: DataBinding = {
      ...currentBinding,
      fieldMappings: mappings,
    }

    setBinding(nodeId, updatedBinding)
  }

  // --- Entity deletion cascade ---

  metadataStore.on((type, id) => {
    if (type === 'entity:deleted') {
      clearBindingsForEntity(store.graph, id)
      store.requestRender()
    }
  })

  return {
    binding,
    boundEntity,
    setBinding,
    clearBinding,
    updateFieldMappings,
  }
}
