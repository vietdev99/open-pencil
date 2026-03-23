/**
 * Vue composable for reactive workflow diagram generation.
 *
 * Builds a WorkflowGraph from SceneGraph + MetadataStore,
 * generates Mermaid text, and auto-updates on connection/entity/page changes.
 * Supports focus mode filtering (current page + 1-hop neighbors).
 *
 * Ported from v1.1 src/hooks/use-workflow.ts to Vue 3 composable.
 */

import { ref, watch, onUnmounted } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import {
  buildWorkflowGraph,
  filterGraphByFocus,
  generateMermaid,
} from '@penboard/penboard'

export function useWorkflow() {
  const store = useEditorStore()
  const metadataStore = getOrCreateMetadataStore(store)

  const mermaidText = ref('%% No pages or connections')
  const focusMode = ref(true)
  const isLoading = ref(false)

  function regenerateNow() {
    try {
      isLoading.value = true
      let graph = buildWorkflowGraph(store.graph, metadataStore)

      if (focusMode.value) {
        graph = filterGraphByFocus(graph, store.state.currentPageId)
      }

      mermaidText.value = generateMermaid(graph)
    } catch (e) {
      console.warn('[useWorkflow] Failed to generate workflow graph:', e)
      mermaidText.value = '%% Error generating workflow'
    } finally {
      isLoading.value = false
    }
  }

  const regenerate = useDebounceFn(regenerateNow, 500)

  function toggleFocus() {
    focusMode.value = !focusMode.value
    regenerateNow()
  }

  // --- Auto-update subscriptions ---

  // Subscribe to metadata events (connection/entity/field/row changes)
  const unsubMetadata = metadataStore.on(() => {
    regenerate()
  })

  // Watch for scene version changes (covers pluginData edits like data binding)
  const stopWatchScene = watch(
    () => store.state.sceneVersion,
    () => { regenerate() }
  )

  // Watch for page switches (focus mode re-trigger)
  const stopWatchPage = watch(
    () => store.state.currentPageId,
    () => { regenerate() }
  )

  // Initial generation
  regenerateNow()

  // Cleanup on unmount
  onUnmounted(() => {
    unsubMetadata()
    stopWatchScene()
    stopWatchPage()
  })

  return {
    mermaidText,
    focusMode,
    toggleFocus,
    isLoading,
    regenerate,
  }
}
