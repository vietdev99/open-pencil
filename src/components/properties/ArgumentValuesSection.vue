<script setup lang="ts">
import { computed } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useComponentArguments } from '@/composables/use-component-arguments'
import { getNodeData } from '@penboard/penboard'
import type { ComponentArgument } from '@penboard/penboard'

const store = useEditorStore()
const { setArgumentValue } = useComponentArguments()

const selectedNode = computed(() => store.selectedNode.value)

/** The main component this instance references. */
const mainComponent = computed(() => {
  const node = selectedNode.value
  if (!node || node.type !== 'INSTANCE' || !node.componentId) return null
  return store.graph.getNode(node.componentId) ?? null
})

/** Argument definitions from the component. */
const componentArgs = computed((): ComponentArgument[] => {
  void store.state.sceneVersion
  const comp = mainComponent.value
  if (!comp) return []
  return getNodeData(comp).arguments ?? []
})

/** Argument values stored on this instance. */
const instanceValues = computed((): Record<string, string | number | boolean> => {
  void store.state.sceneVersion
  const node = selectedNode.value
  if (!node) return {}
  return getNodeData(node).argumentValues ?? {}
})

function getValue(arg: ComponentArgument): string | number | boolean {
  const val = instanceValues.value[arg.id]
  return val !== undefined ? val : arg.defaultValue
}

function isDefault(arg: ComponentArgument): boolean {
  return instanceValues.value[arg.id] === undefined
}

function handleChange(arg: ComponentArgument, value: string | number | boolean) {
  const node = selectedNode.value
  if (!node) return
  setArgumentValue(node.id, arg.id, value)
}
</script>

<template>
  <div
    v-if="selectedNode"
    data-test-id="argument-values-section"
    class="border-b border-border"
  >
    <!-- Section header -->
    <div class="flex items-center justify-between px-3 py-2">
      <span class="text-[11px] font-medium text-muted">Arguments</span>
    </div>

    <!-- No arguments -->
    <div
      v-if="componentArgs.length === 0"
      class="px-3 pb-2 text-[11px] italic text-muted"
    >
      No arguments
    </div>

    <!-- Value inputs per argument -->
    <div
      v-for="arg in componentArgs"
      :key="arg.id"
      class="flex items-center gap-2 px-3 py-1"
    >
      <!-- Label -->
      <div class="flex min-w-0 shrink-0 items-center gap-1">
        <span class="truncate text-[10px] font-medium text-muted">{{ arg.name }}</span>
        <span
          v-if="isDefault(arg)"
          class="shrink-0 rounded bg-muted/15 px-1 py-px text-[9px] text-muted"
        >
          default
        </span>
      </div>

      <!-- text -->
      <input
        v-if="arg.type === 'text'"
        type="text"
        :value="getValue(arg)"
        :placeholder="String(arg.defaultValue)"
        class="min-w-0 flex-1 rounded border border-border bg-transparent px-1.5 py-0.5 text-[10px] text-surface outline-none placeholder:text-muted/50"
        @blur="handleChange(arg, ($event.target as HTMLInputElement).value)"
      />

      <!-- number -->
      <input
        v-else-if="arg.type === 'number'"
        type="number"
        :value="getValue(arg)"
        step="1"
        class="min-w-0 flex-1 rounded border border-border bg-transparent px-1.5 py-0.5 text-[10px] text-surface outline-none"
        @blur="handleChange(arg, Number(($event.target as HTMLInputElement).value))"
      />

      <!-- boolean -->
      <input
        v-else-if="arg.type === 'boolean'"
        type="checkbox"
        :checked="!!getValue(arg)"
        class="size-3.5 rounded border-border accent-blue-500"
        @change="handleChange(arg, ($event.target as HTMLInputElement).checked)"
      />

      <!-- select -->
      <select
        v-else-if="arg.type === 'select'"
        :value="getValue(arg)"
        class="min-w-0 flex-1 cursor-pointer rounded border border-border bg-surface/10 px-1 py-0.5 text-[10px] text-muted outline-none hover:border-border/80"
        @change="handleChange(arg, ($event.target as HTMLSelectElement).value)"
      >
        <option v-for="opt in arg.options ?? []" :key="opt" :value="opt">
          {{ opt }}
        </option>
      </select>

      <!-- color -->
      <div v-else-if="arg.type === 'color'" class="flex items-center gap-1.5">
        <input
          type="color"
          :value="getValue(arg)"
          class="size-5 shrink-0 cursor-pointer rounded border border-border bg-transparent p-0"
          @input="handleChange(arg, ($event.target as HTMLInputElement).value)"
        />
        <span class="text-[10px] text-muted">{{ getValue(arg) }}</span>
      </div>
    </div>
  </div>
</template>
