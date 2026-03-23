<script setup lang="ts">
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from 'reka-ui'
import { Markdown } from 'vue-stream-markdown'
import 'vue-stream-markdown/index.css'
import { computed, ref } from 'vue'
import { useEditorStore } from '@/stores/editor'
import { useNodeContext } from '@/composables/use-node-context'
import { useContextSuggest } from '@/composables/use-context-suggest'

const store = useEditorStore()
const { context, pageContext, multiContexts, setContext, setContextWithUndo } = useNodeContext()
const { loading: suggestLoading, error: suggestError, suggestContext } = useContextSuggest()

// Sub-tab state: 'edit' | 'preview'
const subTab = ref<'edit' | 'preview'>('edit')

// Track previous value for undo
const previousValue = ref('')

const selectedCount = computed(() => store.selectedNodes.value.length)
const isMultiSelect = computed(() => selectedCount.value > 1)
const hasSelection = computed(() => selectedCount.value > 0)
const singleNode = computed(() => store.selectedNode.value)

// Current page node for page-level context display
const pageName = computed(() => {
  const pageNode = store.graph.getNode(store.state.currentPageId)
  return pageNode?.name ?? 'Page'
})

// Expanded state for multi-select accordion
const expandedIds = ref<Set<string>>(new Set())

function toggleExpanded(nodeId: string) {
  const next = new Set(expandedIds.value)
  if (next.has(nodeId)) next.delete(nodeId)
  else next.add(nodeId)
  expandedIds.value = next
}

// Context editing handlers
function onFocus(currentValue: string) {
  previousValue.value = currentValue
}

function onBlur(nodeId: string, newValue: string) {
  if (newValue !== previousValue.value) {
    setContextWithUndo(nodeId, newValue, previousValue.value)
  }
}

function onInput(nodeId: string, event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  setContext(nodeId, value)
}

// Page context handlers
function onPageFocus() {
  previousValue.value = pageContext.value
}

function onPageBlur(event: Event) {
  const newValue = (event.target as HTMLTextAreaElement).value
  const pageId = store.state.currentPageId
  if (newValue !== previousValue.value) {
    setContextWithUndo(pageId, newValue, previousValue.value)
  }
}

function onPageInput(event: Event) {
  const value = (event.target as HTMLTextAreaElement).value
  setContext(store.state.currentPageId, value)
}

// AI Suggest handler
async function handleSuggest(nodeId: string) {
  const result = await suggestContext(nodeId)
  if (result) {
    const prev = context.value
    setContext(nodeId, result)
    setContextWithUndo(nodeId, result, prev)
  }
}

// Active context for preview (single or page)
const previewContent = computed(() => {
  if (hasSelection.value && !isMultiSelect.value) return context.value
  if (!hasSelection.value) return pageContext.value
  return ''
})
</script>

<template>
  <div
    data-test-id="context-tab"
    class="scrollbar-thin flex-1 overflow-x-hidden overflow-y-auto pb-4"
  >
    <!-- Sub-tab bar: Edit | Preview -->
    <TabsRoot v-model="subTab" class="flex flex-col">
      <TabsList
        class="flex shrink-0 items-center gap-1 border-b border-border px-3 py-1.5"
      >
        <TabsTrigger
          value="edit"
          data-test-id="context-subtab-edit"
          class="rounded px-2 py-0.5 text-[11px] text-muted hover:text-surface data-[state=active]:font-semibold data-[state=active]:text-surface"
        >
          Edit
        </TabsTrigger>
        <TabsTrigger
          value="preview"
          data-test-id="context-subtab-preview"
          class="rounded px-2 py-0.5 text-[11px] text-muted hover:text-surface data-[state=active]:font-semibold data-[state=active]:text-surface"
        >
          Preview
        </TabsTrigger>
      </TabsList>

      <!-- ========== EDIT SUB-TAB ========== -->
      <TabsContent value="edit" class="flex flex-col">
        <!-- No selection: Page context -->
        <template v-if="!hasSelection">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">PAGE</span>
            <span class="text-xs font-semibold">{{ pageName }}</span>
          </div>
          <div class="px-3 py-2">
            <textarea
              data-test-id="context-page-textarea"
              :value="pageContext"
              placeholder="Add page-level context for AI..."
              class="w-full min-h-[120px] resize-y rounded border border-border bg-transparent px-2 py-1.5 text-xs text-surface placeholder:text-muted/50 focus:border-accent focus:outline-none"
              @focus="onPageFocus"
              @blur="onPageBlur"
              @input="onPageInput"
            />
          </div>
        </template>

        <!-- Single selection -->
        <template v-else-if="singleNode && !isMultiSelect">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">{{ singleNode.type }}</span>
            <span class="flex-1 truncate text-xs font-semibold">{{ singleNode.name }}</span>
            <button
              data-test-id="context-suggest-btn"
              class="flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-muted hover:text-accent disabled:opacity-40"
              :disabled="suggestLoading"
              :title="suggestLoading ? 'Generating...' : 'AI Suggest'"
              @click="handleSuggest(singleNode.id)"
            >
              <icon-lucide-loader
                v-if="suggestLoading"
                class="size-3 animate-spin"
              />
              <icon-lucide-sparkles v-else class="size-3" />
            </button>
          </div>
          <div class="px-3 py-2">
            <textarea
              data-test-id="context-node-textarea"
              :value="context"
              placeholder="Add context for AI to understand this element..."
              class="w-full min-h-[120px] resize-y rounded border border-border bg-transparent px-2 py-1.5 text-xs text-surface placeholder:text-muted/50 focus:border-accent focus:outline-none"
              @focus="onFocus(context)"
              @blur="onBlur(singleNode.id, ($event.target as HTMLTextAreaElement).value)"
              @input="onInput(singleNode.id, $event)"
            />
            <p v-if="suggestError" class="mt-1 text-[11px] text-red-400">
              {{ suggestError }}
            </p>
          </div>
        </template>

        <!-- Multi-select: per-element expandable list -->
        <template v-else-if="isMultiSelect">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">Mixed</span>
            <span class="text-xs font-semibold">{{ selectedCount }} elements</span>
          </div>
          <div class="flex flex-col">
            <div
              v-for="item in multiContexts"
              :key="item.nodeId"
              class="border-b border-border"
            >
              <button
                class="flex w-full items-center gap-1.5 px-3 py-1.5 text-left hover:bg-hover"
                @click="toggleExpanded(item.nodeId)"
              >
                <icon-lucide-chevron-right
                  class="size-3 text-muted transition-transform"
                  :class="{ 'rotate-90': expandedIds.has(item.nodeId) }"
                />
                <span class="text-[11px] text-muted">{{ item.type }}</span>
                <span class="flex-1 truncate text-xs">{{ item.name }}</span>
                <span
                  v-if="item.context"
                  class="size-1.5 shrink-0 rounded-full bg-accent"
                  title="Has context"
                />
              </button>
              <div
                v-if="expandedIds.has(item.nodeId)"
                class="px-3 pb-2"
              >
                <textarea
                  :data-test-id="`context-multi-textarea-${item.nodeId}`"
                  :value="item.context"
                  placeholder="Add context for AI..."
                  class="w-full min-h-[80px] resize-y rounded border border-border bg-transparent px-2 py-1.5 text-xs text-surface placeholder:text-muted/50 focus:border-accent focus:outline-none"
                  @focus="onFocus(item.context)"
                  @blur="onBlur(item.nodeId, ($event.target as HTMLTextAreaElement).value)"
                  @input="onInput(item.nodeId, $event)"
                />
              </div>
            </div>
          </div>
        </template>
      </TabsContent>

      <!-- ========== PREVIEW SUB-TAB ========== -->
      <TabsContent value="preview" class="flex flex-col">
        <!-- No selection: Page context preview -->
        <template v-if="!hasSelection">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">PAGE</span>
            <span class="text-xs font-semibold">{{ pageName }}</span>
          </div>
          <div class="px-3 py-2">
            <div
              v-if="pageContext"
              class="prose prose-sm prose-invert max-w-none text-xs text-surface"
            >
              <Markdown :content="pageContext" :mermaid="false" />
            </div>
            <p v-else class="text-[11px] text-muted/50 italic">
              No page context set
            </p>
          </div>
        </template>

        <!-- Single selection preview -->
        <template v-else-if="singleNode && !isMultiSelect">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">{{ singleNode.type }}</span>
            <span class="flex-1 truncate text-xs font-semibold">{{ singleNode.name }}</span>
          </div>
          <div class="px-3 py-2">
            <div
              v-if="previewContent"
              class="prose prose-sm prose-invert max-w-none text-xs text-surface"
            >
              <Markdown :content="previewContent" :mermaid="false" />
            </div>
            <p v-else class="text-[11px] text-muted/50 italic">
              No context set
            </p>
          </div>
        </template>

        <!-- Multi-select preview -->
        <template v-else-if="isMultiSelect">
          <div class="flex items-center gap-1.5 border-b border-border px-3 py-2">
            <span class="text-[11px] text-muted">Mixed</span>
            <span class="text-xs font-semibold">{{ selectedCount }} elements</span>
          </div>
          <div class="flex flex-col">
            <div
              v-for="item in multiContexts"
              :key="item.nodeId"
              class="border-b border-border"
            >
              <div class="flex items-center gap-1.5 px-3 py-1.5">
                <span class="text-[11px] text-muted">{{ item.type }}</span>
                <span class="flex-1 truncate text-xs">{{ item.name }}</span>
              </div>
              <div v-if="item.context" class="px-3 pb-2">
                <div class="prose prose-sm prose-invert max-w-none text-xs text-surface">
                  <Markdown :content="item.context" :mermaid="false" />
                </div>
              </div>
              <p v-else class="px-3 pb-2 text-[11px] text-muted/50 italic">
                No context set
              </p>
            </div>
          </div>
        </template>
      </TabsContent>
    </TabsRoot>
  </div>
</template>
