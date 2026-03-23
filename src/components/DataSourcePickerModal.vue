<script setup lang="ts">
import {
  DialogRoot,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogTitle,
  DialogDescription,
  DialogClose
} from 'reka-ui'
import { useDataEntities } from '@/composables/use-data-entities'

const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{
  (e: 'update:open', value: boolean): void
  (e: 'select', entityId: string): void
}>()

const { allEntities } = useDataEntities()

function selectEntity(entityId: string) {
  emit('select', entityId)
  emit('update:open', false)
}
</script>

<template>
  <DialogRoot :open="props.open" @update:open="emit('update:open', $event)">
    <DialogPortal>
      <DialogOverlay class="fixed inset-0 z-40 bg-black/50" />
      <DialogContent
        data-test-id="data-source-picker"
        class="fixed top-1/2 left-1/2 z-50 flex max-h-[60vh] w-[380px] max-w-[90vw] -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg border border-border bg-panel shadow-2xl outline-none"
      >
        <div class="flex shrink-0 items-center justify-between border-b border-border px-3 py-2.5">
          <div>
            <DialogTitle class="text-xs font-semibold text-surface">Bind to Data Entity</DialogTitle>
            <DialogDescription class="mt-0.5 text-[10px] text-muted">
              Select an entity to bind this component
            </DialogDescription>
          </div>
          <DialogClose
            class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
          >
            <icon-lucide-x class="size-3" />
          </DialogClose>
        </div>

        <div class="flex-1 overflow-y-auto p-1.5">
          <div v-if="allEntities.length === 0" class="px-3 py-4 text-center text-xs text-muted">
            No data entities. Create entities in the Data Panel first.
          </div>
          <button
            v-for="entity in allEntities"
            :key="entity.id"
            :data-test-id="`data-source-entity-${entity.id}`"
            class="flex w-full cursor-pointer items-center gap-2 rounded px-2.5 py-1.5 text-left hover:bg-hover"
            @click="selectEntity(entity.id)"
          >
            <icon-lucide-database class="size-3.5 shrink-0 text-muted" />
            <div class="min-w-0 flex-1">
              <p class="truncate text-[12px] font-medium text-surface">{{ entity.name }}</p>
              <p class="text-[10px] text-muted">
                {{ entity.fields.length }} fields &middot; {{ entity.rows.length }} rows
              </p>
            </div>
          </button>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
