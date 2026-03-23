<script setup lang="ts">
import { computed, h, ref, type Component } from 'vue'
import { useVueTable, getCoreRowModel, FlexRender, type ColumnDef } from '@tanstack/vue-table'

import IconType from '~icons/lucide/type'
import IconHash from '~icons/lucide/hash'
import IconToggleLeft from '~icons/lucide/toggle-left'
import IconCalendar from '~icons/lucide/calendar'
import IconList from '~icons/lucide/list'
import IconMail from '~icons/lucide/mail'
import IconLink from '~icons/lucide/link'
import IconPhone from '~icons/lucide/phone'
import IconGitBranch from '~icons/lucide/git-branch'
import IconPlus from '~icons/lucide/plus'
import IconX from '~icons/lucide/x'

import FieldEditor from './FieldEditor.vue'
import { useDataEntities } from '@/composables/use-data-entities'

import type { DataEntity, DataField, DataFieldType, DataRow } from '@penboard/penboard'

const props = defineProps<{
  entity: DataEntity
}>()

const { addField, addRow, updateRowValue, removeRow, allEntities } = useDataEntities()

const FIELD_TYPE_ICONS: Record<DataFieldType, Component> = {
  text: IconType,
  number: IconHash,
  boolean: IconToggleLeft,
  date: IconCalendar,
  select: IconList,
  email: IconMail,
  url: IconLink,
  phone: IconPhone,
  relation: IconGitBranch
}

// Track which cell is being edited
const editingCell = ref<{ rowId: string; fieldId: string } | null>(null)
const editValue = ref<string>('')

function startEdit(rowId: string, fieldId: string, currentValue: unknown) {
  editingCell.value = { rowId, fieldId }
  editValue.value = currentValue != null ? String(currentValue) : ''
}

function commitEdit(entityId: string, rowId: string, fieldId: string, field: DataField) {
  let parsed: unknown = editValue.value
  if (field.type === 'number') {
    const num = parseFloat(editValue.value)
    parsed = isNaN(num) ? 0 : num
  } else if (field.type === 'boolean') {
    parsed = editValue.value === 'true'
  }
  updateRowValue(entityId, rowId, fieldId, parsed)
  editingCell.value = null
}

function toggleBoolean(entityId: string, rowId: string, fieldId: string, currentValue: unknown) {
  updateRowValue(entityId, rowId, fieldId, !currentValue)
}

function handleAddField() {
  addField(props.entity.id, { name: 'New Field', type: 'text' })
}

function handleAddRow() {
  addRow(props.entity.id)
}

// Dynamic columns based on entity fields
const columns = computed<ColumnDef<DataRow>[]>(() => {
  const fieldCols: ColumnDef<DataRow>[] = props.entity.fields.map((field) => ({
    id: field.id,
    header: () => {
      const icon = h(FIELD_TYPE_ICONS[field.type] ?? IconType, {
        class: 'size-3 shrink-0 text-muted'
      })
      const label = h('span', { class: 'truncate' }, field.name)

      return h(
        FieldEditor,
        {
          entityId: props.entity.id,
          field,
          allEntities: allEntities.value
        },
        {
          default: () =>
            h(
              'button',
              {
                class:
                  'flex items-center gap-1.5 cursor-pointer border-none bg-transparent text-[11px] font-medium text-muted hover:text-surface',
                'data-test-id': `field-header-${field.id}`
              },
              [icon, label]
            )
        }
      )
    },
    size: 160,
    minSize: 80,
    maxSize: 400,
    cell: ({ row }: { row: { original: DataRow } }) => {
      const rowData = row.original
      const value = rowData.values[field.id]
      const isEditing =
        editingCell.value?.rowId === rowData.id && editingCell.value?.fieldId === field.id

      // Boolean: checkbox
      if (field.type === 'boolean') {
        return h('input', {
          type: 'checkbox',
          checked: !!value,
          class: 'accent-accent cursor-pointer',
          onChange: () => toggleBoolean(props.entity.id, rowData.id, field.id, value)
        })
      }

      // Select: dropdown
      if (field.type === 'select') {
        return h(
          'select',
          {
            value: value ?? '',
            class:
              'w-full border-none bg-transparent text-xs text-surface outline-none cursor-pointer',
            onChange: (e: Event) => {
              updateRowValue(
                props.entity.id,
                rowData.id,
                field.id,
                (e.target as HTMLSelectElement).value
              )
            }
          },
          [
            h('option', { value: '' }, '—'),
            ...(field.options ?? []).map((opt) => h('option', { value: opt, key: opt }, opt))
          ]
        )
      }

      // Relation: entity picker dropdown
      if (field.type === 'relation') {
        return h(
          'select',
          {
            value: value ?? '',
            class:
              'w-full border-none bg-transparent text-xs text-surface outline-none cursor-pointer',
            onChange: (e: Event) => {
              updateRowValue(
                props.entity.id,
                rowData.id,
                field.id,
                (e.target as HTMLSelectElement).value
              )
            }
          },
          [
            h('option', { value: '' }, '—'),
            ...allEntities.value.map((ent) =>
              h('option', { value: ent.id, key: ent.id }, ent.name)
            )
          ]
        )
      }

      // Inline editable text for all other types
      if (isEditing) {
        const inputType = field.type === 'number' ? 'number' : 'text'
        return h('input', {
          type: inputType,
          value: editValue.value,
          class:
            'w-full rounded border border-accent bg-surface/10 px-1 py-0.5 text-xs text-surface outline-none',
          autofocus: true,
          onInput: (e: Event) => {
            editValue.value = (e.target as HTMLInputElement).value
          },
          onBlur: () => commitEdit(props.entity.id, rowData.id, field.id, field),
          onKeydown: (e: KeyboardEvent) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
            if (e.key === 'Escape') {
              editingCell.value = null
            }
          }
        })
      }

      // Display value (click to edit)
      const display = value != null && value !== '' ? String(value) : '—'
      return h(
        'span',
        {
          class: 'cursor-text truncate text-xs text-surface',
          onClick: () => startEdit(rowData.id, field.id, value)
        },
        display
      )
    }
  }))

  // "+" column for adding fields
  const addFieldCol: ColumnDef<DataRow> = {
    id: '__add_field',
    header: () =>
      h(
        'button',
        {
          class:
            'flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface',
          'data-test-id': 'entity-table-add-field',
          onClick: handleAddField
        },
        h(IconPlus, { class: 'size-3' })
      ),
    size: 40,
    minSize: 40,
    maxSize: 40,
    enableResizing: false,
    cell: () => null
  }

  // Actions column (delete row)
  const actionsCol: ColumnDef<DataRow> = {
    id: '__actions',
    header: '',
    size: 36,
    minSize: 36,
    maxSize: 36,
    enableResizing: false,
    cell: ({ row }: { row: { original: DataRow } }) =>
      h(
        'button',
        {
          class:
            'flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted opacity-0 transition-opacity group-hover:opacity-100 hover:text-surface',
          onClick: () => removeRow(props.entity.id, row.original.id)
        },
        h(IconX, { class: 'size-3' })
      )
  }

  return [...fieldCols, addFieldCol, actionsCol]
})

const table = useVueTable({
  get data() {
    return props.entity.rows
  },
  get columns() {
    return columns.value
  },
  columnResizeMode: 'onChange',
  getCoreRowModel: getCoreRowModel(),
  defaultColumn: {
    minSize: 40,
    maxSize: 800
  },
  getRowId: (row) => row.id
})
</script>

<template>
  <div class="flex flex-1 flex-col overflow-hidden">
    <!-- Table area -->
    <div class="flex-1 overflow-auto">
      <table
        data-test-id="entity-table"
        class="w-full border-collapse"
        :style="{ width: `${table.getCenterTotalSize()}px` }"
      >
        <thead class="sticky top-0 z-10 bg-panel">
          <tr
            v-for="headerGroup in table.getHeaderGroups()"
            :key="headerGroup.id"
            class="border-b border-border"
          >
            <th
              v-for="header in headerGroup.headers"
              :key="header.id"
              class="relative px-4 py-2 text-left text-[11px] font-medium text-muted"
              :style="{ width: `${header.getSize()}px` }"
            >
              <FlexRender
                v-if="!header.isPlaceholder"
                :render="header.column.columnDef.header"
                :props="header.getContext()"
              />
              <!-- Resize handle -->
              <div
                v-if="header.column.getCanResize()"
                class="absolute top-0 right-0 h-full w-1 cursor-col-resize touch-none select-none"
                :class="
                  header.column.getIsResizing()
                    ? 'bg-accent'
                    : 'bg-transparent hover:bg-border'
                "
                @mousedown="header.getResizeHandler()?.($event)"
                @touchstart="header.getResizeHandler()?.($event)"
                @dblclick="header.column.resetSize()"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="row in table.getRowModel().rows"
            :key="row.id"
            data-test-id="entity-row"
            class="group border-b border-border/30 hover:bg-hover/50"
          >
            <td
              v-for="cell in row.getVisibleCells()"
              :key="cell.id"
              class="px-4 py-1.5"
              :style="{ width: `${cell.column.getSize()}px` }"
            >
              <FlexRender
                :render="cell.column.columnDef.cell"
                :props="cell.getContext()"
              />
            </td>
          </tr>
        </tbody>
      </table>

      <!-- Empty state when no fields -->
      <div
        v-if="entity.fields.length === 0"
        class="flex flex-col items-center justify-center py-12 text-center"
      >
        <p class="text-sm text-muted">No fields yet</p>
        <button
          data-test-id="entity-table-add-first-field"
          class="mt-2 cursor-pointer rounded bg-hover px-3 py-1.5 text-xs text-surface hover:bg-border"
          @click="handleAddField"
        >
          Add first field
        </button>
      </div>
    </div>

    <!-- Footer: Add row -->
    <button
      data-test-id="entity-table-add-row"
      class="flex w-full shrink-0 cursor-pointer items-center gap-1.5 border-t border-border bg-transparent px-4 py-2 text-xs text-muted hover:bg-hover hover:text-surface"
      @click="handleAddRow"
    >
      <IconPlus class="size-3.5" />
      Add row
    </button>
  </div>
</template>
