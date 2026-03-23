<script setup lang="ts">
import { computed } from 'vue'
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogClose
} from 'reka-ui'
import { useEditorStore } from '@/stores/editor'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'select', pageId: string): void
}>()

const store = useEditorStore()

const pages = computed(() => {
  void store.state.sceneVersion
  return store.graph.getPages().filter((p) => p.id !== store.state.currentPageId)
})

function selectPage(pageId: string) {
  emit('select', pageId)
  emit('update:open', false)
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-40 bg-black/50" />
      <DialogContent
        data-test-id="connection-target-picker"
        class="fixed top-1/2 left-1/2 z-50 flex max-h-[60vh] w-[320px] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border border-border bg-panel shadow-2xl outline-none"
      >
        <div class="flex shrink-0 items-center justify-between border-b border-border px-3 py-2.5">
          <DialogTitle class="text-xs font-semibold text-surface">Select Target Page</DialogTitle>
          <DialogClose
            class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
          >
            <icon-lucide-x class="size-3" />
          </DialogClose>
        </div>

        <div class="flex-1 overflow-y-auto p-1.5">
          <div v-if="pages.length === 0" class="px-3 py-4 text-center text-xs text-muted">
            No other pages in this document
          </div>
          <button
            v-for="page in pages"
            :key="page.id"
            :data-test-id="`target-page-${page.id}`"
            class="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-left text-xs text-surface hover:bg-hover"
            @click="selectPage(page.id)"
          >
            <icon-lucide-file class="size-3 shrink-0 text-muted" />
            <span class="truncate">{{ page.name }}</span>
          </button>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
