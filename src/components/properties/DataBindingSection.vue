<script setup lang="ts">
import { ref, computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useDataBinding } from '@/composables/use-data-binding'
import { useDataEntities } from '@/composables/use-data-entities'
import { buildAutoFieldMappings } from '@penboard/penboard'
import DataSourcePickerModal from '@/components/DataSourcePickerModal.vue'

const store = useEditorStore()
const { binding, boundEntity, setBinding, clearBinding, updateFieldMappings } = useDataBinding()
const { allEntities } = useDataEntities()

const selectorOpen = ref(false)

const selectedNode = computed(() => store.selectedNode.value)
const hasSelection = computed(() => !!selectedNode.value)
const isEntityMissing = computed(() => !!binding.value && !boundEntity.value)

function handleBind(entityId: string) {
  const node = selectedNode.value
  if (!node) return
  const entity = allEntities.value.find((e) => e.id === entityId)
  const autoMappings = entity ? buildAutoFieldMappings(entity, store.graph, node.id) : []
  setBinding(node.id, { entityId, fieldMappings: autoMappings })
  selectorOpen.value = false
}

function handleUnbind() {
  const node = selectedNode.value
  if (!node) return
  clearBinding(node.id)
}

function handleFieldToggle(slotKey: string, fieldId: string, checked: boolean) {
  const node = selectedNode.value
  if (!node || !binding.value) return
  const existing = binding.value.fieldMappings.filter((m) => m.slotKey !== slotKey)
  const updated = checked ? [...existing, { slotKey, fieldId }] : existing
  updateFieldMappings(node.id, updated)
}
</script>

<template>
  <div v-if="hasSelection" data-test-id="data-binding-section" class="border-b border-border">
    <!-- Section header -->
    <div class="flex items-center justify-between px-3 py-2">
      <span class="text-[11px] font-medium text-muted">Data Binding</span>
    </div>

    <!-- Entity missing warning -->
    <div
      v-if="isEntityMissing"
      class="mx-3 mb-2 flex items-center gap-1.5 rounded bg-red-500/10 px-2 py-1.5 text-[11px] text-red-400"
    >
      <icon-lucide-alert-circle class="size-3 shrink-0" />
      <span>Entity not found -- binding is stale</span>
    </div>

    <!-- Bound state: entity name + field mappings + unbind -->
    <div v-if="binding && boundEntity" class="space-y-2 px-3 pb-2">
      <!-- Entity display -->
      <div class="flex items-center gap-2 rounded border border-border bg-surface/5 px-2 py-1.5">
        <icon-lucide-database class="size-3 shrink-0 text-muted" />
        <span class="flex-1 truncate text-[11px] font-medium">{{ boundEntity.name }}</span>
        <span class="shrink-0 text-[10px] text-muted">{{ boundEntity.fields.length }} fields</span>
      </div>

      <!-- Field mapping checkboxes -->
      <div v-if="boundEntity.fields.length > 0" class="space-y-1">
        <p class="text-[10px] text-muted">Show columns</p>
        <label
          v-for="(field, idx) in boundEntity.fields"
          :key="field.id"
          class="flex cursor-pointer items-center gap-2 rounded px-0.5 py-0.5 hover:bg-hover"
        >
          <input
            type="checkbox"
            :checked="binding.fieldMappings.some((m) => m.slotKey === `col-${idx}`)"
            class="size-3.5 rounded border-border accent-blue-500"
            @change="
              handleFieldToggle(
                `col-${idx}`,
                field.id,
                ($event.target as HTMLInputElement).checked
              )
            "
          />
          <span class="truncate text-[11px]">{{ field.name }}</span>
        </label>
      </div>

      <!-- Unbind button -->
      <button
        data-test-id="data-binding-unbind"
        class="flex w-full items-center justify-center gap-1.5 rounded border border-border bg-transparent px-2 py-1 text-[11px] text-muted hover:bg-hover hover:text-surface"
        @click="handleUnbind"
      >
        <icon-lucide-unlink class="size-3" />
        Remove binding
      </button>

      <!-- Change entity link -->
      <button
        class="w-full text-center text-[10px] text-muted hover:text-surface"
        @click="selectorOpen = true"
      >
        Change entity
      </button>
    </div>

    <!-- Unbound state: bind button -->
    <div v-else class="px-3 pb-2">
      <button
        data-test-id="data-binding-bind"
        class="flex w-full items-center justify-center gap-1.5 rounded border border-border bg-transparent px-2 py-1 text-[11px]"
        :disabled="allEntities.length === 0"
        :class="
          allEntities.length === 0
            ? 'cursor-not-allowed text-muted/50'
            : 'text-muted hover:text-surface hover:bg-hover'
        "
        @click="selectorOpen = true"
      >
        <icon-lucide-database class="size-3" />
        {{ allEntities.length === 0 ? 'No entities available' : 'Bind to data entity...' }}
      </button>
    </div>

    <!-- Entity picker dialog -->
    <DataSourcePickerModal v-model:open="selectorOpen" @select="handleBind" />
  </div>
</template>
