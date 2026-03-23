<script setup lang="ts">
import { ref, computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useComponentArguments } from '@/composables/use-component-arguments'
import { getDefaultForType } from '@penboard/penboard'
import type { ArgumentType, ComponentArgument } from '@penboard/penboard'

const store = useEditorStore()
const {
  arguments: args,
  argumentBindings,
  addArgument,
  updateArgument,
  removeArgument,
  removeArgumentBinding,
} = useComponentArguments()

const selectedNode = computed(() => store.selectedNode.value)

/** Track which argument name is currently being edited inline. */
const editingNameId = ref<string | null>(null)
const editingNameValue = ref('')

const argTypes: { value: ArgumentType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'number', label: 'Number' },
  { value: 'boolean', label: 'Boolean' },
  { value: 'select', label: 'Select' },
  { value: 'color', label: 'Color' },
]

function handleAdd() {
  const node = selectedNode.value
  if (!node) return
  addArgument(node.id, {
    name: `arg${(args.value?.length ?? 0) + 1}`,
    type: 'text',
    defaultValue: getDefaultForType('text'),
  })
}

function startEditName(arg: ComponentArgument) {
  editingNameId.value = arg.id
  editingNameValue.value = arg.name
}

function commitEditName(arg: ComponentArgument) {
  const node = selectedNode.value
  if (!node) return
  const trimmed = editingNameValue.value.trim()
  if (trimmed && trimmed !== arg.name) {
    updateArgument(node.id, arg.id, { name: trimmed })
  }
  editingNameId.value = null
}

function handleTypeChange(arg: ComponentArgument, newType: ArgumentType) {
  const node = selectedNode.value
  if (!node) return
  updateArgument(node.id, arg.id, {
    type: newType,
    defaultValue: getDefaultForType(newType),
    options: newType === 'select' ? [] : undefined,
  })
}

function handleDefaultChange(arg: ComponentArgument, value: string | number | boolean) {
  const node = selectedNode.value
  if (!node) return
  updateArgument(node.id, arg.id, { defaultValue: value })
}

function handleSelectOptionsBlur(arg: ComponentArgument, raw: string) {
  const node = selectedNode.value
  if (!node) return
  const options = raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  const defaultValue = options.length > 0 ? options[0] : ''
  updateArgument(node.id, arg.id, { options, defaultValue })
}

function handleRemove(argId: string) {
  const node = selectedNode.value
  if (!node) return
  removeArgument(node.id, argId)
}

function handleUnbind(argId: string, targetNodeId: string, targetProperty: string) {
  const node = selectedNode.value
  if (!node) return
  removeArgumentBinding(node.id, argId, targetNodeId, targetProperty)
}

function getTargetNodeName(targetNodeId: string): string {
  return store.graph.getNode(targetNodeId)?.name ?? 'Unknown'
}

function getBindingsForArg(argId: string) {
  return argumentBindings.value?.[argId] ?? []
}
</script>

<template>
  <div
    v-if="selectedNode"
    data-test-id="argument-definition-section"
    class="border-b border-border"
  >
    <!-- Section header -->
    <div class="flex items-center justify-between px-3 py-2">
      <span class="text-[11px] font-medium text-muted">Component Arguments</span>
      <button
        class="flex size-5 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:bg-hover hover:text-surface"
        title="Add argument"
        @click="handleAdd"
      >
        <icon-lucide-plus class="size-3.5" />
      </button>
    </div>

    <!-- Empty state -->
    <div
      v-if="!args || args.length === 0"
      class="px-3 pb-2 text-[11px] italic text-muted"
    >
      No arguments defined
    </div>

    <!-- Argument rows -->
    <div
      v-for="arg in args"
      :key="arg.id"
      class="mx-2 mb-1.5 rounded bg-secondary/30 px-2 py-1.5"
    >
      <!-- Main row: drag handle + name + type + delete -->
      <div class="flex items-center gap-1.5">
        <!-- Drag handle (wired in Plan 03) -->
        <icon-lucide-grip-vertical
          class="size-3 shrink-0 cursor-grab text-muted/50"
          title="Drag to canvas element to bind"
        />

        <!-- Editable name -->
        <input
          v-if="editingNameId === arg.id"
          v-model="editingNameValue"
          class="min-w-0 flex-1 rounded border border-border bg-transparent px-1 py-0 text-[11px] text-surface outline-none"
          @blur="commitEditName(arg)"
          @keydown.enter="commitEditName(arg)"
          @keydown.escape="editingNameId = null"
          @vue:mounted="($el as HTMLInputElement).focus()"
        />
        <button
          v-else
          class="min-w-0 flex-1 cursor-text truncate border-none bg-transparent p-0 text-left text-[11px] font-medium text-surface"
          @click="startEditName(arg)"
        >
          {{ arg.name }}
        </button>

        <!-- Type selector -->
        <select
          :value="arg.type"
          class="cursor-pointer rounded border border-border bg-surface/10 px-1 py-0 text-[10px] text-muted outline-none hover:border-border/80"
          @change="handleTypeChange(arg, ($event.target as HTMLSelectElement).value as ArgumentType)"
        >
          <option v-for="opt in argTypes" :key="opt.value" :value="opt.value">
            {{ opt.label }}
          </option>
        </select>

        <!-- Delete button -->
        <button
          class="flex size-4 shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:text-red-400"
          title="Remove argument"
          @click="handleRemove(arg.id)"
        >
          <icon-lucide-trash-2 class="size-3" />
        </button>
      </div>

      <!-- Default value editor -->
      <div class="mt-1.5">
        <!-- text -->
        <input
          v-if="arg.type === 'text'"
          type="text"
          :value="arg.defaultValue"
          placeholder="Default text"
          class="w-full rounded border border-border bg-transparent px-1.5 py-0.5 text-[10px] text-surface outline-none placeholder:text-muted/50"
          @blur="handleDefaultChange(arg, ($event.target as HTMLInputElement).value)"
        />

        <!-- number -->
        <input
          v-else-if="arg.type === 'number'"
          type="number"
          :value="arg.defaultValue"
          step="1"
          class="w-full rounded border border-border bg-transparent px-1.5 py-0.5 text-[10px] text-surface outline-none"
          @blur="handleDefaultChange(arg, Number(($event.target as HTMLInputElement).value))"
        />

        <!-- boolean -->
        <label v-else-if="arg.type === 'boolean'" class="flex items-center gap-1.5">
          <input
            type="checkbox"
            :checked="!!arg.defaultValue"
            class="size-3.5 rounded border-border accent-blue-500"
            @change="handleDefaultChange(arg, ($event.target as HTMLInputElement).checked)"
          />
          <span class="text-[10px] text-muted">Default: {{ arg.defaultValue ? 'On' : 'Off' }}</span>
        </label>

        <!-- select -->
        <input
          v-else-if="arg.type === 'select'"
          type="text"
          :value="(arg.options ?? []).join(', ')"
          placeholder="option1, option2, ..."
          class="w-full rounded border border-border bg-transparent px-1.5 py-0.5 text-[10px] text-surface outline-none placeholder:text-muted/50"
          @blur="handleSelectOptionsBlur(arg, ($event.target as HTMLInputElement).value)"
        />

        <!-- color -->
        <div v-else-if="arg.type === 'color'" class="flex items-center gap-1.5">
          <input
            type="color"
            :value="arg.defaultValue"
            class="size-5 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0"
            @input="handleDefaultChange(arg, ($event.target as HTMLInputElement).value)"
          />
          <span class="text-[10px] text-muted">{{ arg.defaultValue }}</span>
        </div>
      </div>

      <!-- Bindings display -->
      <div
        v-if="getBindingsForArg(arg.id).length > 0"
        class="mt-1.5 space-y-0.5"
      >
        <div
          v-for="binding in getBindingsForArg(arg.id)"
          :key="`${binding.targetNodeId}-${binding.targetProperty}`"
          class="flex items-center gap-1 text-[10px] text-muted"
        >
          <span class="truncate">
            &rarr; {{ getTargetNodeName(binding.targetNodeId) }} : {{ binding.targetProperty }}
          </span>
          <button
            class="flex size-3.5 shrink-0 cursor-pointer items-center justify-center rounded border-none bg-transparent text-muted hover:text-red-400"
            title="Remove binding"
            @click="handleUnbind(arg.id, binding.targetNodeId, binding.targetProperty)"
          >
            <icon-lucide-unlink class="size-2.5" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
