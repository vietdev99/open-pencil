<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuRoot,
  DropdownMenuTrigger,
} from 'reka-ui'

import { useInlineRename } from '@/composables/use-inline-rename'
import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'

const store = useEditorStore()
const metadataStore = getOrCreateMetadataStore(store)

const DIVIDER_RE = /^[-–—*\s]+$/
const pageInputRefs = new Map<string, HTMLInputElement>()

function isDivider(page: { name: string; childIds: string[] }) {
  return page.childIds.length === 0 && DIVIDER_RE.test(page.name)
}

const pages = computed(() => {
  void store.state.sceneVersion
  return store.graph.getPages()
})

function getPageType(pageId: string): string {
  return metadataStore.getPageType(pageId)
}

const rename = useInlineRename((id, name) => store.renamePage(id, name))
const activeRenameId = ref<string | null>(null)

function setPageInputRef(pageId: string, el: HTMLInputElement | null) {
  if (el) pageInputRefs.set(pageId, el)
  else pageInputRefs.delete(pageId)

  if (el && activeRenameId.value === pageId) {
    activeRenameId.value = null
    void rename.focusInput(el)
  }
}

function startRename(pg: { id: string; name: string }) {
  rename.start(pg.id, pg.name)
  activeRenameId.value = pg.id
}

function addScreenPage() {
  store.addPage()
}

function addErdPage() {
  const pageId = store.addPage('ERD')
  metadataStore.setPageType(pageId, 'erd')
  store.requestRender()
}

function addComponentPage() {
  const pageId = store.addPage('Components')
  metadataStore.setPageType(pageId, 'component')
  store.requestRender()
}
</script>

<template>
  <div data-test-id="pages-panel" class="flex min-h-0 flex-1 flex-col">
    <div class="flex shrink-0 items-center justify-between px-3 py-1.5">
      <span data-test-id="pages-header" class="text-[11px] tracking-wider text-muted uppercase"
        >Pages</span
      >
      <DropdownMenuRoot>
        <DropdownMenuTrigger as-child>
          <button
            data-test-id="pages-add"
            class="cursor-pointer rounded border-none bg-transparent px-1 text-base leading-none text-muted hover:bg-hover hover:text-surface"
            title="Add page"
          >
            +
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          class="z-50 min-w-[120px] rounded-lg border border-border bg-surface p-1 shadow-lg"
          side="bottom"
          align="end"
          :side-offset="4"
        >
          <DropdownMenuItem
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-muted hover:bg-hover hover:text-surface"
            @select="addScreenPage"
          >
            <icon-lucide-monitor class="size-3 shrink-0" />
            Screen
          </DropdownMenuItem>
          <DropdownMenuItem
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-muted hover:bg-hover hover:text-surface"
            @select="addErdPage"
          >
            <icon-lucide-database class="size-3 shrink-0" />
            ERD
          </DropdownMenuItem>
          <DropdownMenuItem
            data-test-id="pages-add-component"
            class="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-xs text-muted hover:bg-hover hover:text-surface"
            @select="addComponentPage"
          >
            <icon-lucide-puzzle class="size-3 shrink-0" />
            Component
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenuRoot>
    </div>
    <div class="scrollbar-thin overflow-x-hidden overflow-y-auto px-1 pb-1">
      <div v-for="pg in pages" :key="pg.id">
        <div
          v-if="rename.editingId.value === pg.id"
          class="flex w-full items-center gap-1.5 rounded px-2 py-1"
        >
          <icon-lucide-database v-if="getPageType(pg.id) === 'erd'" class="size-3 shrink-0 opacity-70" />
          <icon-lucide-puzzle v-else-if="getPageType(pg.id) === 'component'" class="size-3 shrink-0 opacity-70" />
          <icon-lucide-monitor v-else class="size-3 shrink-0 opacity-70" />
          <input
            :ref="(el) => setPageInputRef(pg.id, el as HTMLInputElement | null)"
            data-test-id="pages-item-input"
            class="min-w-0 flex-1 rounded border border-accent bg-input px-1 py-0 text-xs text-surface outline-none"
            :value="pg.name"
            @blur="rename.commit(pg.id, $event.target as HTMLInputElement)"
            @keydown="rename.onKeydown"
          />
        </div>
        <div
          v-else-if="isDivider(pg)"
          class="my-1 flex items-center px-2"
          @dblclick="startRename(pg)"
        >
          <div class="h-px flex-1 bg-border" />
        </div>
        <button
          v-else
          data-test-id="pages-item"
          class="flex w-full cursor-pointer items-center gap-1.5 rounded border-none px-2 py-1 text-left text-xs"
          :class="
            pg.id === store.state.currentPageId
              ? 'bg-hover text-surface'
              : 'bg-transparent text-muted hover:bg-hover hover:text-surface'
          "
          @click="store.switchPage(pg.id)"
          @dblclick="startRename(pg)"
        >
          <icon-lucide-database v-if="getPageType(pg.id) === 'erd'" class="size-3 shrink-0" />
          <icon-lucide-puzzle v-else-if="getPageType(pg.id) === 'component'" class="size-3 shrink-0" />
          <icon-lucide-monitor v-else class="size-3 shrink-0" />
          <span class="truncate">{{ pg.name }}</span>
        </button>
      </div>
    </div>
  </div>
</template>
