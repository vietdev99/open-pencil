import { computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { getNodeData, setNodeData } from '@penboard/penboard'

export function useNodeContext() {
  const store = useEditorStore()

  // For single selection: reactive context string
  const context = computed(() => {
    void store.state.sceneVersion
    const node = store.selectedNode.value
    if (!node) return ''
    return getNodeData(node).context ?? ''
  })

  // For page context (no selection)
  const pageContext = computed(() => {
    void store.state.sceneVersion
    const pageNode = store.graph.getNode(store.state.currentPageId)
    if (!pageNode) return ''
    return getNodeData(pageNode).context ?? ''
  })

  // For multi-select: array of { nodeId, name, type, context }
  const multiContexts = computed(() => {
    void store.state.sceneVersion
    return store.selectedNodes.value.map(node => ({
      nodeId: node.id,
      name: node.name,
      type: node.type,
      context: getNodeData(node).context ?? ''
    }))
  })

  function setContext(nodeId: string, value: string) {
    setNodeData(store.graph, nodeId, { context: value || undefined })
    store.requestRender()
  }

  function setContextWithUndo(nodeId: string, value: string, previousValue: string) {
    const graph = store.graph
    const newVal = value || undefined
    const prevVal = previousValue || undefined
    setNodeData(graph, nodeId, { context: newVal })
    store.requestRender()
    store.pushUndoEntry({
      label: 'Set context',
      forward: () => { setNodeData(graph, nodeId, { context: newVal }); store.requestRender() },
      inverse: () => { setNodeData(graph, nodeId, { context: prevVal }); store.requestRender() }
    })
  }

  return { context, pageContext, multiContexts, setContext, setContextWithUndo }
}
