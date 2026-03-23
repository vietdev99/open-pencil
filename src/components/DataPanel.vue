<script setup lang="ts">
import { ref, watch, nextTick } from 'vue'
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
  TabsContent,
  ContextMenuRoot,
  ContextMenuTrigger,
  ContextMenuPortal,
  ContextMenuContent,
  ContextMenuItem
} from 'reka-ui'

import IconDatabase from '~icons/lucide/database'

import EntityTable from './data/EntityTable.vue'
import { useDataEntities } from '@/composables/use-data-entities'

const open = defineModel<boolean>('open', { default: false })

const {
  allEntities,
  addEntity,
  updateEntity,
  removeEntity
} = useDataEntities()

// Active entity tab
const activeEntityId = ref('')
watch(
  allEntities,
  (entities) => {
    if (!activeEntityId.value && entities.length > 0) {
      activeEntityId.value = entities[0].id
    }
    // If active entity was deleted, select first
    if (activeEntityId.value && !entities.find((e) => e.id === activeEntityId.value)) {
      activeEntityId.value = entities[0]?.id ?? ''
    }
  },
  { immediate: true }
)

// Inline rename state
const editingTabId = ref<string | null>(null)
const tabInputRefs = new Map<string, HTMLInputElement>()
const pendingFocusId = ref<string | null>(null)

function setTabInputRef(id: string, el: HTMLInputElement | null) {
  if (el) tabInputRefs.set(id, el)
  else tabInputRefs.delete(id)

  if (el && pendingFocusId.value === id) {
    pendingFocusId.value = null
    void nextTick(() => {
      el.focus()
      el.select()
    })
  }
}

function startRename(id: string) {
  editingTabId.value = id
  pendingFocusId.value = id
}

function commitRename(id: string, input: HTMLInputElement) {
  if (editingTabId.value !== id) return
  const value = input.value.trim()
  const entity = allEntities.value.find((e) => e.id === id)
  if (entity && value && value !== entity.name) {
    updateEntity(id, { name: value })
  }
  editingTabId.value = null
}

// Create new entity
function handleCreateEntity() {
  const id = addEntity('New Entity')
  activeEntityId.value = id
}

// Delete entity with confirmation
const confirmDeleteId = ref<string | null>(null)

function requestDelete(id: string) {
  confirmDeleteId.value = id
}

function confirmDelete() {
  if (confirmDeleteId.value) {
    removeEntity(confirmDeleteId.value)
    confirmDeleteId.value = null
  }
}

function cancelDelete() {
  confirmDeleteId.value = null
}
</script>

<template>
  <DialogRoot v-model:open="open">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-40 bg-black/50" />
      <DialogContent
        data-test-id="data-panel-dialog"
        class="fixed top-1/2 left-1/2 z-50 flex h-[75vh] w-[800px] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-border bg-panel shadow-2xl outline-none"
      >
        <!-- Empty state: no entities -->
        <div v-if="allEntities.length === 0" class="flex flex-1 flex-col">
          <div class="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
            <DialogTitle class="text-sm font-semibold text-surface">Data Entities</DialogTitle>
            <DialogClose
              class="flex size-6 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
            >
              <icon-lucide-x class="size-4" />
            </DialogClose>
          </div>
          <div class="flex flex-1 items-center justify-center">
            <div class="text-center">
              <IconDatabase class="mx-auto mb-3 size-10 text-muted/50" />
              <p class="text-sm text-muted">No data entities yet</p>
              <button
                data-test-id="data-panel-create-first"
                class="mt-2 cursor-pointer rounded bg-hover px-3 py-1.5 text-xs text-surface hover:bg-border"
                @click="handleCreateEntity"
              >
                Create your first entity
              </button>
            </div>
          </div>
        </div>

        <!-- Entities present -->
        <template v-else>
          <TabsRoot v-model="activeEntityId" class="flex flex-1 flex-col overflow-hidden">
            <!-- Top bar: entity tabs + actions -->
            <div class="flex shrink-0 items-center border-b border-border">
              <TabsList class="flex flex-1 gap-0.5 overflow-x-auto px-3 py-1">
                <template v-for="entity in allEntities" :key="entity.id">
                  <!-- Inline rename input -->
                  <input
                    v-if="editingTabId === entity.id"
                    :ref="(el) => setTabInputRef(entity.id, el as HTMLInputElement | null)"
                    class="w-24 rounded border border-accent bg-input px-2 py-0.5 text-xs text-surface outline-none"
                    :value="entity.name"
                    @blur="commitRename(entity.id, $event.target as HTMLInputElement)"
                    @keydown.enter="($event.target as HTMLInputElement).blur()"
                    @keydown.escape="editingTabId = null"
                  />

                  <!-- Tab trigger with context menu -->
                  <ContextMenuRoot v-else>
                    <ContextMenuTrigger as-child>
                      <TabsTrigger
                        :value="entity.id"
                        data-test-id="data-panel-entity-tab"
                        class="cursor-pointer rounded border-none px-2.5 py-1 text-xs whitespace-nowrap text-muted data-[state=active]:bg-hover data-[state=active]:text-surface"
                        @dblclick="startRename(entity.id)"
                      >
                        {{ entity.name }}
                      </TabsTrigger>
                    </ContextMenuTrigger>
                    <ContextMenuPortal>
                      <ContextMenuContent
                        class="z-50 min-w-32 rounded-lg border border-border bg-panel p-1 shadow-xl"
                      >
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-surface outline-none hover:bg-hover"
                          @select="startRename(entity.id)"
                        >
                          Rename
                        </ContextMenuItem>
                        <ContextMenuItem
                          class="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-xs text-red-400 outline-none hover:bg-red-500/10"
                          @select="requestDelete(entity.id)"
                        >
                          Delete
                        </ContextMenuItem>
                      </ContextMenuContent>
                    </ContextMenuPortal>
                  </ContextMenuRoot>
                </template>
              </TabsList>

              <div class="flex items-center gap-1.5 px-3">
                <button
                  data-test-id="data-panel-add-entity"
                  class="flex cursor-pointer items-center gap-1 rounded border-none bg-transparent px-2 py-1 text-xs text-muted hover:bg-hover hover:text-surface"
                  @click="handleCreateEntity"
                >
                  <icon-lucide-plus class="size-3" />
                  New Entity
                </button>
                <DialogClose
                  class="flex size-6 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
                >
                  <icon-lucide-x class="size-4" />
                </DialogClose>
              </div>
            </div>

            <!-- Tab content: entity table -->
            <TabsContent
              v-for="entity in allEntities"
              :key="entity.id"
              :value="entity.id"
              class="flex flex-1 flex-col overflow-hidden outline-none"
            >
              <EntityTable :entity="entity" />
            </TabsContent>
          </TabsRoot>
        </template>

        <!-- Delete confirmation overlay -->
        <div
          v-if="confirmDeleteId"
          class="absolute inset-0 z-60 flex items-center justify-center rounded-xl bg-black/40"
        >
          <div class="rounded-lg border border-border bg-panel p-4 shadow-xl">
            <p class="mb-3 text-sm text-surface">
              Delete entity "{{ allEntities.find((e) => e.id === confirmDeleteId)?.name }}"?
            </p>
            <p class="mb-4 text-xs text-muted">
              This will also remove any relation fields referencing this entity.
            </p>
            <div class="flex justify-end gap-2">
              <button
                class="cursor-pointer rounded border-none bg-hover px-3 py-1.5 text-xs text-surface hover:bg-border"
                @click="cancelDelete"
              >
                Cancel
              </button>
              <button
                data-test-id="data-panel-confirm-delete"
                class="cursor-pointer rounded border-none bg-red-500/20 px-3 py-1.5 text-xs text-red-400 hover:bg-red-500/30"
                @click="confirmDelete"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
