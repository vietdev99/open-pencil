<script setup lang="ts">
import { ref, computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useConnections } from '@/composables/use-connections'
import ConnectionTargetPicker from '@/components/ConnectionTargetPicker.vue'
import ConnectionNavigateModal from '@/components/ConnectionNavigateModal.vue'
import type { ScreenConnection } from '@penboard/penboard'

const store = useEditorStore()
const { selectedElementConnections, addConnection, updateConnection, removeConnection } =
  useConnections()

const showTargetPicker = ref(false)
const showNavigateModal = ref(false)

const selectedNode = computed(() => store.selectedNode.value)
const hasSelection = computed(() => !!selectedNode.value)

function handleAddConnection(targetPageId: string) {
  const node = selectedNode.value
  if (!node) return
  addConnection({
    sourceElementId: node.id,
    sourcePageId: store.state.currentPageId,
    targetPageId,
    triggerEvent: 'click',
    transitionType: 'push'
  })
}

function handleDelete(id: string) {
  removeConnection(id)
}

function handleNavigate(conn: ScreenConnection) {
  store.clearSelection()
  store.switchPage(conn.targetPageId)
  if (conn.targetFrameId) {
    store.state.selectedIds = new Set([conn.targetFrameId])
  }
  store.requestRender()
}

function getPageName(pageId: string): string {
  const page = store.graph.getNode(pageId)
  return page?.name ?? 'Unknown Page'
}

function handleTriggerChange(conn: ScreenConnection, value: string) {
  updateConnection(conn.id, { triggerEvent: value as ScreenConnection['triggerEvent'] })
}

function handleTransitionChange(conn: ScreenConnection, value: string) {
  updateConnection(conn.id, { transitionType: value as ScreenConnection['transitionType'] })
}

const triggerOptions = ['click', 'hover', 'submit'] as const
const transitionOptions = ['push', 'modal', 'replace'] as const
</script>

<template>
  <div
    v-if="hasSelection"
    data-test-id="connection-section"
    class="border-b border-border"
  >
    <!-- Section header -->
    <div class="flex items-center justify-between px-3 py-2">
      <div class="flex items-center gap-1.5">
        <span class="text-[11px] font-medium text-muted">Connections</span>
        <span
          v-if="selectedElementConnections.length > 0"
          class="flex size-4 items-center justify-center rounded-full bg-blue-500/15 text-[10px] font-medium text-blue-400"
        >
          {{ selectedElementConnections.length }}
        </span>
      </div>
      <button
        data-test-id="connection-navigate-btn"
        class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
        title="Browse all connections"
        @click="showNavigateModal = true"
      >
        <icon-lucide-compass class="size-3" />
      </button>
    </div>

    <!-- Connection list -->
    <div
      v-for="conn in selectedElementConnections"
      :key="conn.id"
      :data-test-id="`connection-row-${conn.id}`"
      class="group flex items-center gap-1.5 px-3 py-1"
    >
      <!-- Target page name (clickable for navigate) -->
      <button
        :data-test-id="`connection-navigate-${conn.id}`"
        class="min-w-0 flex-1 cursor-pointer truncate border-none bg-transparent text-left text-xs font-medium text-surface hover:underline"
        :title="`Navigate to ${getPageName(conn.targetPageId)}`"
        @click="handleNavigate(conn)"
      >
        {{ getPageName(conn.targetPageId) }}
      </button>

      <!-- Trigger dropdown -->
      <select
        :value="conn.triggerEvent"
        class="cursor-pointer rounded border border-border bg-surface/10 px-1 py-0.5 text-[10px] text-muted outline-none hover:border-border/80"
        @change="handleTriggerChange(conn, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="opt in triggerOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>

      <!-- Transition dropdown -->
      <select
        :value="conn.transitionType"
        class="cursor-pointer rounded border border-border bg-surface/10 px-1 py-0.5 text-[10px] text-muted outline-none hover:border-border/80"
        @change="handleTransitionChange(conn, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="opt in transitionOptions" :key="opt" :value="opt">{{ opt }}</option>
      </select>

      <!-- Delete button -->
      <button
        :data-test-id="`connection-delete-${conn.id}`"
        class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-red-400"
        title="Delete connection"
        @click="handleDelete(conn.id)"
      >
        <icon-lucide-trash-2 class="size-3" />
      </button>
    </div>

    <!-- Add connection button -->
    <div class="px-3 py-1.5">
      <button
        data-test-id="connection-add-btn"
        class="cursor-pointer border-none bg-transparent text-xs text-blue-500 hover:text-blue-400"
        @click="showTargetPicker = true"
      >
        + Add Connection
      </button>
    </div>

    <!-- Target picker dialog -->
    <ConnectionTargetPicker
      v-model:open="showTargetPicker"
      @select="handleAddConnection"
    />

    <!-- Navigate modal -->
    <ConnectionNavigateModal v-model:open="showNavigateModal" />
  </div>
</template>
