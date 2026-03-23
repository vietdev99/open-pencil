<script setup lang="ts">
import { computed } from 'vue'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogClose,
  TabsRoot,
  TabsList,
  TabsTrigger,
  TabsContent
} from 'reka-ui'
import { useEditorStore } from '@/stores/editor'
import { useConnections } from '@/composables/use-connections'
import type { ScreenConnection } from '@penboard/penboard'

const open = defineModel<boolean>('open', { default: false })
const store = useEditorStore()
const { currentPageConnections, incomingConnections } = useConnections()

const outgoing = computed(() => currentPageConnections.value)
const incoming = computed(() => incomingConnections.value)

function getNodeName(nodeId: string): string {
  const node = store.graph.getNode(nodeId)
  return node?.name ?? 'Unknown'
}

function getPageName(pageId: string): string {
  const page = store.graph.getNode(pageId)
  return page?.name ?? 'Unknown Page'
}

function navigateTo(conn: ScreenConnection) {
  store.clearSelection()
  store.switchPage(conn.targetPageId)
  if (conn.targetFrameId) {
    store.state.selectedIds = new Set([conn.targetFrameId])
  }
  store.requestRender()
  open.value = false
}

function navigateToSource(conn: ScreenConnection) {
  store.clearSelection()
  store.switchPage(conn.sourcePageId)
  store.state.selectedIds = new Set([conn.sourceElementId])
  store.requestRender()
  open.value = false
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" />
      <DialogContent
        data-test-id="navigate-modal"
        class="fixed top-1/2 left-1/2 z-50 flex max-h-[70vh] w-[400px] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border border-border bg-panel p-0 shadow-2xl outline-none"
      >
        <!-- Header -->
        <div class="flex shrink-0 items-center justify-between border-b border-border px-3 py-2.5">
          <DialogTitle class="text-xs font-semibold text-surface">
            Navigate Connections
          </DialogTitle>
          <DialogClose
            class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
          >
            <icon-lucide-x class="size-3" />
          </DialogClose>
        </div>

        <!-- Tabs -->
        <TabsRoot default-value="outgoing" class="flex flex-1 flex-col overflow-hidden">
          <TabsList class="flex shrink-0 gap-0.5 border-b border-border px-3 py-1">
            <TabsTrigger
              value="outgoing"
              data-test-id="navigate-outgoing-tab"
              class="cursor-pointer rounded border-none px-2.5 py-1 text-xs text-muted data-[state=active]:bg-hover data-[state=active]:text-surface"
            >
              Outgoing ({{ outgoing.length }})
            </TabsTrigger>
            <TabsTrigger
              value="incoming"
              data-test-id="navigate-incoming-tab"
              class="cursor-pointer rounded border-none px-2.5 py-1 text-xs text-muted data-[state=active]:bg-hover data-[state=active]:text-surface"
            >
              Incoming ({{ incoming.length }})
            </TabsTrigger>
          </TabsList>

          <!-- Outgoing tab -->
          <TabsContent value="outgoing" class="flex-1 overflow-y-auto outline-none">
            <div v-if="outgoing.length === 0" class="px-3 py-6 text-center text-xs text-muted">
              No outgoing connections from this page
            </div>
            <button
              v-for="conn in outgoing"
              :key="conn.id"
              :data-test-id="`navigate-row-${conn.id}`"
              class="flex w-full cursor-pointer items-center gap-2 border-none bg-transparent px-3 py-2 text-left hover:bg-hover"
              @click="navigateTo(conn)"
            >
              <!-- Source element name -->
              <span class="min-w-0 max-w-[120px] truncate text-xs text-muted">
                {{ getNodeName(conn.sourceElementId) }}
              </span>
              <!-- Arrow -->
              <icon-lucide-arrow-right class="size-3 shrink-0 text-muted/50" />
              <!-- Target page name -->
              <span class="min-w-0 flex-1 truncate text-xs font-medium text-surface">
                {{ getPageName(conn.targetPageId) }}
              </span>
              <!-- Trigger badge -->
              <span class="shrink-0 rounded bg-blue-500/10 px-1 text-[10px] text-blue-400">
                {{ conn.triggerEvent }}
              </span>
            </button>
          </TabsContent>

          <!-- Incoming tab -->
          <TabsContent value="incoming" class="flex-1 overflow-y-auto outline-none">
            <div v-if="incoming.length === 0" class="px-3 py-6 text-center text-xs text-muted">
              No incoming connections to this page
            </div>
            <button
              v-for="conn in incoming"
              :key="conn.id"
              :data-test-id="`navigate-row-${conn.id}`"
              class="flex w-full cursor-pointer items-center gap-2 border-none bg-transparent px-3 py-2 text-left hover:bg-hover"
              @click="navigateToSource(conn)"
            >
              <!-- Source page + element -->
              <span class="min-w-0 max-w-[120px] truncate text-xs text-muted">
                {{ getPageName(conn.sourcePageId) }}
              </span>
              <span class="min-w-0 max-w-[80px] truncate text-[10px] text-muted/70">
                {{ getNodeName(conn.sourceElementId) }}
              </span>
              <!-- Arrow -->
              <icon-lucide-arrow-right class="size-3 shrink-0 text-muted/50" />
              <!-- This page -->
              <span class="min-w-0 flex-1 truncate text-xs font-medium text-surface">
                This page
              </span>
              <!-- Trigger badge -->
              <span class="shrink-0 rounded bg-blue-500/10 px-1 text-[10px] text-blue-400">
                {{ conn.triggerEvent }}
              </span>
            </button>
          </TabsContent>
        </TabsRoot>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
