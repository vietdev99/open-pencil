/**
 * Vue composable for connection CRUD with reactivity.
 *
 * Wraps PenBoardMetadataStore connection methods with Vue reactive
 * computed properties, triggered by metadata event subscriptions.
 */

import { computed, ref } from 'vue'
import { useEditorStore, type EditorStore } from '@/stores/editor'
import { PenBoardMetadataStore, type ScreenConnection } from '@penboard/penboard'

/**
 * WeakMap to lazily create one PenBoardMetadataStore per EditorStore instance.
 */
const storeMap = new WeakMap<EditorStore, PenBoardMetadataStore>()

/**
 * Get or lazily create a PenBoardMetadataStore for the given EditorStore.
 * On first access, loads existing metadata from the SceneGraph sidecar.
 */
export function getOrCreateMetadataStore(editorStore: EditorStore): PenBoardMetadataStore {
  let ms = storeMap.get(editorStore)
  if (!ms) {
    ms = new PenBoardMetadataStore()
    ms.loadFromGraph(editorStore.graph)
    storeMap.set(editorStore, ms)
  }
  return ms
}

export function useConnections() {
  const store = useEditorStore()
  const metadataStore = getOrCreateMetadataStore(store)

  // Reactive version counter -- incremented on any connection change
  const connectionVersion = ref(0)

  // Subscribe to metadata events to trigger reactivity
  metadataStore.on((type) => {
    if (type.startsWith('connection:')) connectionVersion.value++
  })

  const allConnections = computed(() => {
    void connectionVersion.value
    return metadataStore.getConnections()
  })

  // Connections where source element is on current page
  const currentPageConnections = computed(() => {
    void connectionVersion.value
    return metadataStore.getConnections().filter(
      (c) => c.sourcePageId === store.state.currentPageId
    )
  })

  // Connections for the currently selected element
  const selectedElementConnections = computed(() => {
    void connectionVersion.value
    const sel = store.selectedNode.value
    if (!sel) return []
    return metadataStore.getConnections().filter(
      (c) => c.sourceElementId === sel.id
    )
  })

  // Incoming connections to current page
  const incomingConnections = computed(() => {
    void connectionVersion.value
    return metadataStore.getConnections().filter(
      (c) => c.targetPageId === store.state.currentPageId
    )
  })

  function addConnection(conn: Omit<ScreenConnection, 'id'>): string {
    const id = crypto.randomUUID()
    metadataStore.addConnection({ ...conn, id })
    store.requestRender()
    return id
  }

  function updateConnection(id: string, changes: Partial<ScreenConnection>): void {
    metadataStore.updateConnection(id, changes)
    store.requestRender()
  }

  function removeConnection(id: string): void {
    metadataStore.removeConnection(id)
    store.requestRender()
  }

  function getConnectionsForNode(nodeId: string): readonly ScreenConnection[] {
    return metadataStore.getConnections().filter((c) => c.sourceElementId === nodeId)
  }

  function getConnectionCountForNode(nodeId: string): number {
    return metadataStore.getConnections().filter((c) => c.sourceElementId === nodeId).length
  }

  return {
    allConnections,
    currentPageConnections,
    selectedElementConnections,
    incomingConnections,
    addConnection,
    updateConnection,
    removeConnection,
    getConnectionsForNode,
    getConnectionCountForNode,
    metadataStore,
  }
}
