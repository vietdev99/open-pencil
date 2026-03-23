<script setup lang="ts">
import { computed, onMounted, onUnmounted, provide, ref } from 'vue'
import { useBreakpoints, useEventListener, useUrlSearchParams } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { useHead } from '@unhead/vue'
import { SplitterGroup, SplitterPanel, SplitterResizeHandle } from 'reka-ui'

import { useKeyboard } from '@/composables/use-keyboard'
import { useMenu } from '@/composables/use-menu'
import { useCollab, COLLAB_KEY } from '@/composables/use-collab'
import { connectAutomation } from '@/automation/server'
import { spawnMCPIfNeeded } from '@/automation/spawn-mcp'
import { createDemoShapes } from '@/demo'
import { useEditorStore } from '@/stores/editor'
import { createTab, activeTab, getActiveStore } from '@/stores/tabs'

import { getOrCreateMetadataStore } from '@/composables/use-connections'

import CollabPanel from '@/components/CollabPanel.vue'
import EditorCanvas from '@/components/EditorCanvas.vue'
import FlowTab from '@/components/FlowTab.vue'
import LayersPanel from '@/components/LayersPanel.vue'
import MobileDrawer from '@/components/MobileDrawer.vue'
import MobileHud from '@/components/MobileHud.vue'
import PropertiesPanel from '@/components/PropertiesPanel.vue'
import SafariBanner from '@/components/SafariBanner.vue'
import TabBar from '@/components/TabBar.vue'
import Toolbar from '@/components/Toolbar.vue'
import WorkflowPanel from '@/components/WorkflowPanel.vue'

const route = useRoute()
const firstTab = createTab()
const store = useEditorStore()
const breakpoints = useBreakpoints({ mobile: 768 })
const isMobile = breakpoints.smaller('mobile')
useKeyboard()
useMenu()
const { disconnect: disconnectAutomation } = connectAutomation(getActiveStore)
const mcpCleanup = ref<(() => void) | null>(null)
onMounted(async () => {
  try {
    mcpCleanup.value = await spawnMCPIfNeeded()
  } catch (e) {
    console.error(e)
  }
})
onUnmounted(() => {
  mcpCleanup.value?.()
  disconnectAutomation()
})
const collab = useCollab(firstTab.store)
provide(COLLAB_KEY, collab)

useEventListener(
  document,
  'wheel',
  (e: WheelEvent) => {
    if (e.ctrlKey || e.metaKey) e.preventDefault()
  },
  { passive: false }
)

const params = useUrlSearchParams('history')
const showChrome = !('no-chrome' in params)
if (route.meta.demo && !('test' in params)) {
  createDemoShapes(firstTab.store)
}

useHead({ title: route.meta.demo ? 'Demo' : undefined })

const metadataStore = getOrCreateMetadataStore(store)
const hasWorkspace = computed(() => !!metadataStore.getWorkspace())
const isFlowTab = computed(() => store.state.activeTopTab === 'flow')
</script>

<template>
  <div data-test-id="editor-root" class="flex h-screen w-screen flex-col">
    <SafariBanner />
    <TabBar />

    <!-- Desktop layout -->
    <SplitterGroup
      v-if="!isMobile && showChrome && store.state.showUI"
      :key="activeTab?.id"
      direction="horizontal"
      class="flex-1 overflow-hidden"
      auto-save-id="editor-layout"
    >
      <SplitterPanel :default-size="18" :min-size="10" :max-size="30" class="flex">
        <LayersPanel />
      </SplitterPanel>
      <SplitterResizeHandle
        data-test-id="left-splitter-handle"
        class="group relative z-10 -mx-1 w-2 cursor-col-resize"
      >
        <div class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2" />
      </SplitterResizeHandle>
      <SplitterPanel :default-size="64" :min-size="30" class="flex flex-col">
        <!-- Canvas/Flow tab switcher (only when workspace is configured) -->
        <div
          v-if="hasWorkspace"
          class="flex h-6 shrink-0 items-center gap-px border-b border-border bg-[#1e1e1e] px-1"
        >
          <button
            class="rounded px-2 py-0.5 text-[10px] font-medium transition-colors"
            :class="!isFlowTab ? 'bg-panel text-surface' : 'text-muted hover:text-surface'"
            @click="store.state.activeTopTab = 'canvas'"
          >
            Canvas
          </button>
          <button
            class="rounded px-2 py-0.5 text-[10px] font-medium transition-colors"
            :class="isFlowTab ? 'bg-panel text-surface' : 'text-muted hover:text-surface'"
            @click="store.state.activeTopTab = 'flow'"
          >
            Flow
          </button>
        </div>

        <!-- Flow tab content -->
        <template v-if="isFlowTab">
          <FlowTab />
        </template>

        <!-- When workflow panel is visible: vertical split -->
        <template v-else-if="store.state.showWorkflowPanel">
          <SplitterGroup direction="vertical" class="flex-1" auto-save-id="editor-vertical">
            <SplitterPanel :default-size="70" :min-size="30" class="flex">
              <div class="relative flex min-w-0 flex-1">
                <EditorCanvas />
                <Toolbar />
              </div>
            </SplitterPanel>
            <SplitterResizeHandle class="group relative z-10 -my-1 h-2 cursor-row-resize">
              <div class="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2" />
            </SplitterResizeHandle>
            <SplitterPanel :default-size="30" :min-size="15" :max-size="50" class="flex flex-col">
              <WorkflowPanel />
            </SplitterPanel>
          </SplitterGroup>
        </template>

        <!-- When workflow panel hidden: just canvas -->
        <template v-else>
          <div class="relative flex min-w-0 flex-1">
            <EditorCanvas />
            <Toolbar />
          </div>
        </template>
      </SplitterPanel>
      <SplitterResizeHandle class="group relative z-10 -mx-1 w-2 cursor-col-resize">
        <div class="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2" />
      </SplitterResizeHandle>
      <SplitterPanel :default-size="18" :min-size="10" :max-size="30" class="flex flex-col">
        <div
          class="flex shrink-0 items-center justify-between border-b border-border px-1.5 py-1.5"
        >
          <CollabPanel />
        </div>
        <PropertiesPanel />
      </SplitterPanel>
    </SplitterGroup>

    <!-- Mobile layout -->
    <div
      v-else-if="isMobile && showChrome && store.state.showUI"
      :key="'mobile-' + activeTab?.id"
      class="flex flex-1 overflow-hidden"
    >
      <div class="relative flex min-w-0 flex-1">
        <EditorCanvas />
        <MobileHud
          :collab-state="collab.state.value"
          :collab-peers="collab.remotePeers.value"
          :pending-room-id="pendingRoomId"
          :following-peer="collab.followingPeer.value"
          @share="onShare"
          @join="onJoin"
          @disconnect="onDisconnect"
          @update:collab-name="collab.setLocalName"
          @follow="collab.followPeer"
        />
        <Toolbar />
      </div>
      <MobileDrawer />
    </div>

    <!-- Collapsed UI (showUI=false) -->
    <div
      v-else-if="showChrome"
      :key="'collapsed-' + activeTab?.id"
      class="flex flex-1 overflow-hidden"
    >
      <div class="relative flex min-w-0 flex-1">
        <EditorCanvas />
        <div
          v-if="!isMobile"
          class="absolute top-7 left-7 z-10 flex items-center gap-2 rounded-lg border border-border bg-panel px-2 py-1 shadow-sm"
        >
          <img src="/favicon-32.png" class="size-4" alt="PenBoard" />
          <span data-test-id="editor-document-name" class="text-xs text-surface">{{
            store.state.documentName
          }}</span>
          <button
            data-test-id="editor-show-ui"
            class="ml-1 flex size-6 cursor-pointer items-center justify-center rounded text-muted transition-colors hover:bg-hover hover:text-surface"
            title="Show UI (⌘\)"
            @click="store.state.showUI = true"
          >
            <icon-lucide-sidebar class="size-3.5" />
          </button>
        </div>
      </div>
    </div>

    <!-- Bare canvas (no chrome, e.g. ?no-chrome) -->
    <div v-else :key="'bare-' + activeTab?.id" class="flex flex-1 overflow-hidden">
      <div class="relative flex min-w-0 flex-1">
        <EditorCanvas />
      </div>
    </div>
  </div>
</template>
