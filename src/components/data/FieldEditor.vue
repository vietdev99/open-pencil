<script setup lang="ts">
import { ref, watch } from 'vue'
import {
  PopoverRoot,
  PopoverTrigger,
  PopoverContent,
  PopoverPortal,
  PopoverArrow
} from 'reka-ui'

import IconTrash2 from '~icons/lucide/trash-2'

import { useDataEntities } from '@/composables/use-data-entities'

import type { DataField, DataFieldType, DataEntity } from '@penboard/penboard'

const props = defineProps<{
  entityId: string
  field: DataField
  allEntities: readonly DataEntity[]
}>()

const emit = defineEmits<{
  close: []
}>()

const { updateField, removeField } = useDataEntities()

const FIELD_TYPES: { value: DataFieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Select' },
  { value: 'email', label: 'Email' },
  { value: 'url', label: 'URL' },
  { value: 'phone', label: 'Phone' },
  { value: 'relation', label: 'Relation' }
]

const CARDINALITIES: { value: '1:1' | '1:N' | 'N:M'; label: string }[] = [
  { value: '1:1', label: 'One to One' },
  { value: '1:N', label: 'One to Many' },
  { value: 'N:M', label: 'Many to Many' }
]

const localName = ref(props.field.name)
const localType = ref(props.field.type)
const localRequired = ref(props.field.required ?? false)
const localPrimaryKey = ref(props.field.isPrimaryKey ?? false)
const localOptions = ref(props.field.options?.join(', ') ?? '')
const localRelationEntityId = ref(props.field.relationEntityId ?? '')
const localCardinality = ref(props.field.relationCardinality ?? '1:N')

watch(
  () => props.field,
  (f) => {
    localName.value = f.name
    localType.value = f.type
    localRequired.value = f.required ?? false
    localPrimaryKey.value = f.isPrimaryKey ?? false
    localOptions.value = f.options?.join(', ') ?? ''
    localRelationEntityId.value = f.relationEntityId ?? ''
    localCardinality.value = f.relationCardinality ?? '1:N'
  }
)

function commitName() {
  const name = localName.value.trim()
  if (name && name !== props.field.name) {
    updateField(props.entityId, props.field.id, { name })
  }
}

function commitType() {
  if (localType.value !== props.field.type) {
    updateField(props.entityId, props.field.id, { type: localType.value })
  }
}

function commitRequired() {
  updateField(props.entityId, props.field.id, { required: localRequired.value })
}

function commitPrimaryKey() {
  updateField(props.entityId, props.field.id, { isPrimaryKey: localPrimaryKey.value })
}

function commitOptions() {
  const options = localOptions.value
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  updateField(props.entityId, props.field.id, { options })
}

function commitRelation() {
  updateField(props.entityId, props.field.id, {
    relationEntityId: localRelationEntityId.value || undefined,
    relationCardinality: localCardinality.value
  })
}

function deleteField() {
  removeField(props.entityId, props.field.id)
  emit('close')
}
</script>

<template>
  <PopoverRoot>
    <PopoverTrigger as-child>
      <slot />
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        data-test-id="field-editor-popover"
        side="bottom"
        :side-offset="4"
        align="start"
        class="z-50 w-64 rounded-lg border border-border bg-panel p-3 shadow-xl"
      >
        <PopoverArrow class="fill-panel" />

        <div class="flex flex-col gap-3">
          <!-- Field name -->
          <div>
            <label class="mb-1 block text-[11px] font-medium text-muted">Name</label>
            <input
              v-model="localName"
              data-test-id="field-editor-name"
              class="w-full rounded border border-border bg-surface/10 px-2 py-1 text-xs text-surface outline-none focus:border-accent"
              @blur="commitName"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
          </div>

          <!-- Field type -->
          <div>
            <label class="mb-1 block text-[11px] font-medium text-muted">Type</label>
            <select
              v-model="localType"
              data-test-id="field-editor-type"
              class="w-full rounded border border-border bg-surface/10 px-2 py-1 text-xs text-surface outline-none focus:border-accent"
              @change="commitType"
            >
              <option
                v-for="ft in FIELD_TYPES"
                :key="ft.value"
                :value="ft.value"
              >
                {{ ft.label }}
              </option>
            </select>
          </div>

          <!-- Required toggle -->
          <label class="flex items-center gap-2 text-xs text-surface">
            <input
              v-model="localRequired"
              type="checkbox"
              class="accent-accent"
              @change="commitRequired"
            />
            Required
          </label>

          <!-- Primary Key toggle -->
          <label class="flex items-center gap-2 text-xs text-surface">
            <input
              v-model="localPrimaryKey"
              type="checkbox"
              class="accent-accent"
              @change="commitPrimaryKey"
            />
            Primary Key
          </label>

          <!-- Select options (only for select type) -->
          <div v-if="localType === 'select'">
            <label class="mb-1 block text-[11px] font-medium text-muted">Options (comma-separated)</label>
            <input
              v-model="localOptions"
              data-test-id="field-editor-options"
              class="w-full rounded border border-border bg-surface/10 px-2 py-1 text-xs text-surface outline-none focus:border-accent"
              placeholder="Option 1, Option 2, ..."
              @blur="commitOptions"
              @keydown.enter="($event.target as HTMLInputElement).blur()"
            />
          </div>

          <!-- Relation config (only for relation type) -->
          <template v-if="localType === 'relation'">
            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">Related Entity</label>
              <select
                v-model="localRelationEntityId"
                data-test-id="field-editor-relation-entity"
                class="w-full rounded border border-border bg-surface/10 px-2 py-1 text-xs text-surface outline-none focus:border-accent"
                @change="commitRelation"
              >
                <option value="">Select entity...</option>
                <option
                  v-for="entity in allEntities"
                  :key="entity.id"
                  :value="entity.id"
                >
                  {{ entity.name }}
                </option>
              </select>
            </div>

            <div>
              <label class="mb-1 block text-[11px] font-medium text-muted">Cardinality</label>
              <select
                v-model="localCardinality"
                data-test-id="field-editor-cardinality"
                class="w-full rounded border border-border bg-surface/10 px-2 py-1 text-xs text-surface outline-none focus:border-accent"
                @change="commitRelation"
              >
                <option
                  v-for="c in CARDINALITIES"
                  :key="c.value"
                  :value="c.value"
                >
                  {{ c.label }}
                </option>
              </select>
            </div>
          </template>

          <!-- Delete button -->
          <button
            data-test-id="field-editor-delete"
            class="mt-1 flex w-full cursor-pointer items-center justify-center gap-1.5 rounded border-none bg-red-500/10 px-2 py-1.5 text-xs text-red-400 hover:bg-red-500/20"
            @click="deleteField"
          >
            <IconTrash2 class="size-3" />
            Delete field
          </button>
        </div>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>
