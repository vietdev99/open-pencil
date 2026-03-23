<script setup lang="ts">
import { computed } from 'vue'
import { TabsList, TabsRoot, TabsTrigger } from 'reka-ui'

import { useTabsStore, createTab } from '@/stores/tabs'
import { usePreview } from '@/composables/use-preview'

const { tabs, activeTabId, switchTab, closeTab } = useTabsStore()
const { openPreview } = usePreview()

const modelValue = computed({
  get: () => activeTabId.value,
  set: (id: string) => switchTab(id)
})

function onMiddleClick(e: MouseEvent, tabId: string) {
  if (e.button === 1) {
    e.preventDefault()
    closeTab(tabId)
  }
}

function onClose(e: MouseEvent, tabId: string) {
  e.stopPropagation()
  closeTab(tabId)
}
</script>

<template>
  <div class="flex h-9 shrink-0 items-center border-b border-border bg-[#1e1e1e]">
    <!-- Tabs section: only shown when multiple tabs are open -->
    <TabsRoot
      v-if="tabs.length > 1"
      v-model="modelValue"
      activation-mode="automatic"
      class="scrollbar-none flex min-w-0 flex-1 items-end overflow-x-auto"
    >
      <TabsList class="flex h-9 items-end">
        <TabsTrigger
          v-for="tab in tabs"
          :key="tab.id"
          :value="tab.id"
          data-test-id="tabbar-tab"
          class="group/tab flex h-full max-w-48 min-w-0 cursor-pointer items-center gap-1.5 border-r border-border px-3 text-xs transition-colors outline-none select-none focus-visible:ring-1 focus-visible:ring-accent data-[state=active]:bg-panel data-[state=active]:text-surface data-[state=inactive]:text-muted data-[state=inactive]:hover:text-surface"
          @mousedown="onMiddleClick($event, tab.id)"
        >
          <icon-lucide-file class="size-3 shrink-0 opacity-50" />
          <span class="min-w-0 flex-1 truncate">{{ tab.name }}</span>
          <button
            data-test-id="tabbar-close"
            class="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded opacity-0 transition-opacity group-hover/tab:opacity-100 hover:bg-hover data-[state=active]:opacity-100"
            :class="tab.isActive ? 'opacity-100' : ''"
            :title="`Close ${tab.name}`"
            :aria-label="`Close ${tab.name}`"
            tabindex="-1"
            @click="onClose($event, tab.id)"
          >
            <icon-lucide-x class="size-3" />
          </button>
        </TabsTrigger>
      </TabsList>
      <button
        data-test-id="tabbar-new"
        class="flex size-9 shrink-0 cursor-pointer items-center justify-center text-muted transition-colors hover:text-surface"
        title="New tab"
        aria-label="New tab"
        @click="createTab()"
      >
        <icon-lucide-plus class="size-3.5" />
      </button>
    </TabsRoot>

    <!-- Spacer when tabs are hidden (single tab) -->
    <div v-else class="flex-1" />

    <!-- Preview button: always visible -->
    <button
      data-test-id="tabbar-preview"
      class="flex size-9 shrink-0 cursor-pointer items-center justify-center text-muted transition-colors hover:bg-hover hover:text-surface"
      title="Preview (interactive HTML)"
      aria-label="Preview"
      @click="openPreview"
    >
      <icon-lucide-play class="size-3.5" />
    </button>
  </div>
</template>
