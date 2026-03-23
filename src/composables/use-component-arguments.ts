/**
 * Vue composable for component argument CRUD with undo/redo.
 *
 * Provides reactive argument state for the selected node and methods for
 * adding/updating/removing arguments, bindings, and values with undo support.
 *
 * Follows the pattern of use-data-binding.ts (pluginData + undo).
 */

import { computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { getNodeData, setNodeData } from '@penboard/penboard'
import type { ComponentArgument, ArgumentBinding } from '@penboard/penboard'

export function useComponentArguments() {
  const store = useEditorStore()

  // --- Reactive argument state ---

  /** Argument definitions on the selected node. */
  const arguments_ = computed(() => {
    void store.state.sceneVersion
    const node = store.selectedNode.value
    if (!node) return []
    return getNodeData(node).arguments ?? []
  })

  /** Argument bindings on the selected node: argId -> binding targets. */
  const argumentBindings = computed(() => {
    void store.state.sceneVersion
    const node = store.selectedNode.value
    if (!node) return {} as Record<string, ArgumentBinding[]>
    return getNodeData(node).argumentBindings ?? {}
  })

  /** Argument values on the selected node (instance): argId -> value. */
  const argumentValues = computed(() => {
    void store.state.sceneVersion
    const node = store.selectedNode.value
    if (!node) return {} as Record<string, string | number | boolean>
    return getNodeData(node).argumentValues ?? {}
  })

  /** Whether selected node is a COMPONENT. */
  const isComponent = computed(() => {
    const node = store.selectedNode.value
    return node?.type === 'COMPONENT'
  })

  /** Whether selected node is an INSTANCE. */
  const isInstance = computed(() => {
    const node = store.selectedNode.value
    return node?.type === 'INSTANCE'
  })

  // --- CRUD functions with undo/redo ---

  /**
   * Add a new argument definition to a component node.
   */
  function addArgument(nodeId: string, arg: Omit<ComponentArgument, 'id'>): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    const prevArgs = data.arguments ?? []
    const newArg: ComponentArgument = { ...arg, id: crypto.randomUUID() }
    const nextArgs = [...prevArgs, newArg]

    setNodeData(graph, nodeId, { arguments: nextArgs })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Add argument',
      forward: () => {
        setNodeData(graph, nodeId, { arguments: nextArgs })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { arguments: prevArgs })
        store.requestRender()
      },
    })
  }

  /**
   * Update an existing argument definition on a component node.
   */
  function updateArgument(nodeId: string, argId: string, updates: Partial<ComponentArgument>): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    const prevArgs = data.arguments ?? []
    const idx = prevArgs.findIndex((a) => a.id === argId)
    if (idx === -1) return

    const nextArgs = prevArgs.map((a, i) => (i === idx ? { ...a, ...updates } : a))

    setNodeData(graph, nodeId, { arguments: nextArgs })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Update argument',
      forward: () => {
        setNodeData(graph, nodeId, { arguments: nextArgs })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { arguments: prevArgs })
        store.requestRender()
      },
    })
  }

  /**
   * Remove an argument definition and its bindings from a component node.
   */
  function removeArgument(nodeId: string, argId: string): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    const prevArgs = data.arguments ?? []
    const prevBindings = data.argumentBindings ?? {}

    const nextArgs = prevArgs.filter((a) => a.id !== argId)
    const { [argId]: _, ...nextBindings } = prevBindings

    setNodeData(graph, nodeId, { arguments: nextArgs, argumentBindings: nextBindings })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Remove argument',
      forward: () => {
        setNodeData(graph, nodeId, { arguments: nextArgs, argumentBindings: nextBindings })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { arguments: prevArgs, argumentBindings: prevBindings })
        store.requestRender()
      },
    })
  }

  /**
   * Add a binding for an argument to a target node property.
   */
  function addArgumentBinding(nodeId: string, argId: string, binding: ArgumentBinding): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    const prevBindings = data.argumentBindings ?? {}
    const prevArgBindings = prevBindings[argId] ?? []

    const nextArgBindings = [...prevArgBindings, binding]
    const nextBindings = { ...prevBindings, [argId]: nextArgBindings }

    setNodeData(graph, nodeId, { argumentBindings: nextBindings })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Add argument binding',
      forward: () => {
        setNodeData(graph, nodeId, { argumentBindings: nextBindings })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { argumentBindings: prevBindings })
        store.requestRender()
      },
    })
  }

  /**
   * Remove a specific binding for an argument by target node ID and property.
   */
  function removeArgumentBinding(
    nodeId: string,
    argId: string,
    targetNodeId: string,
    targetProperty: string
  ): void {
    const graph = store.graph
    const node = graph.getNode(nodeId)
    if (!node) return

    const data = getNodeData(node)
    const prevBindings = data.argumentBindings ?? {}
    const prevArgBindings = prevBindings[argId] ?? []

    const nextArgBindings = prevArgBindings.filter(
      (b) => !(b.targetNodeId === targetNodeId && b.targetProperty === targetProperty)
    )
    const nextBindings = { ...prevBindings, [argId]: nextArgBindings }

    setNodeData(graph, nodeId, { argumentBindings: nextBindings })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Remove argument binding',
      forward: () => {
        setNodeData(graph, nodeId, { argumentBindings: nextBindings })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, nodeId, { argumentBindings: prevBindings })
        store.requestRender()
      },
    })
  }

  /**
   * Set an argument value on an instance node.
   */
  function setArgumentValue(instanceId: string, argId: string, value: string | number | boolean): void {
    const graph = store.graph
    const node = graph.getNode(instanceId)
    if (!node) return

    const data = getNodeData(node)
    const prevValues = data.argumentValues ?? {}

    const nextValues = { ...prevValues, [argId]: value }

    setNodeData(graph, instanceId, { argumentValues: nextValues })
    store.requestRender()

    store.pushUndoEntry({
      label: 'Set argument value',
      forward: () => {
        setNodeData(graph, instanceId, { argumentValues: nextValues })
        store.requestRender()
      },
      inverse: () => {
        setNodeData(graph, instanceId, { argumentValues: prevValues })
        store.requestRender()
      },
    })
  }

  return {
    arguments: arguments_,
    argumentBindings,
    argumentValues,
    isComponent,
    isInstance,
    addArgument,
    updateArgument,
    removeArgument,
    addArgumentBinding,
    removeArgumentBinding,
    setArgumentValue,
  }
}
