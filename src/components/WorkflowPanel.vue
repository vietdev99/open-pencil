<script setup lang="ts">
import { ref, watch, onMounted, onUnmounted, nextTick } from 'vue'
import mermaid from 'mermaid'

import IconX from '~icons/lucide/x'
import IconMaximize from '~icons/lucide/maximize'
import IconFocus from '~icons/lucide/scan'
import IconCopy from '~icons/lucide/clipboard-copy'
import IconImage from '~icons/lucide/image'
import IconFileDown from '~icons/lucide/file-down'
import IconLoader from '~icons/lucide/loader'
import IconGitBranch from '~icons/lucide/git-branch'

import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import { useWorkflow } from '@/composables/use-workflow'
import { exportMermaid, exportSVG, exportPNG } from '@penboard/penboard'
import { toast } from '@/composables/use-toast'

// ---------------------------------------------------------------------------
// Mermaid initialization (module-level, once)
// ---------------------------------------------------------------------------

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  flowchart: { curve: 'basis', padding: 20 },
  securityLevel: 'loose',
})

// ---------------------------------------------------------------------------
// Store & composable
// ---------------------------------------------------------------------------

const store = useEditorStore()
const metadataStore = getOrCreateMetadataStore(store)
const { mermaidText, focusMode, toggleFocus, isLoading } = useWorkflow()

// ---------------------------------------------------------------------------
// Mermaid rendering
// ---------------------------------------------------------------------------

const containerRef = ref<HTMLDivElement | null>(null)
const svgRef = ref<SVGElement | null>(null)
const isEmpty = ref(false)
let renderId = 0

async function renderMermaid(text: string) {
  if (!containerRef.value) return

  // Check empty state
  if (text.startsWith('%%')) {
    isEmpty.value = true
    containerRef.value.innerHTML = ''
    svgRef.value = null
    return
  }
  isEmpty.value = false

  renderId++
  const currentId = `workflow-svg-${renderId}`

  try {
    const { svg } = await mermaid.render(currentId, text)
    if (!containerRef.value) return
    containerRef.value.innerHTML = svg

    // Set up viewBox for proper sizing
    const svgEl = containerRef.value.querySelector('svg')
    if (svgEl) {
      svgRef.value = svgEl

      // Read natural dimensions and set viewBox
      const width = svgEl.getAttribute('width')
      const height = svgEl.getAttribute('height')
      if (width && height) {
        const w = parseFloat(width)
        const h = parseFloat(height)
        if (!isNaN(w) && !isNaN(h)) {
          svgEl.setAttribute('viewBox', `0 0 ${w} ${h}`)
        }
      }
      svgEl.removeAttribute('width')
      svgEl.removeAttribute('height')
      svgEl.style.width = '100%'
      svgEl.style.height = '100%'
    }
  } catch (e) {
    console.warn('[WorkflowPanel] Mermaid render error:', e)
    if (containerRef.value) {
      containerRef.value.innerHTML = '<div class="flex items-center justify-center h-full text-muted text-xs">Diagram render error</div>'
    }
    svgRef.value = null
  }
}

watch(mermaidText, (text) => {
  renderMermaid(text)
})

onMounted(() => {
  nextTick(() => renderMermaid(mermaidText.value))
})

// ---------------------------------------------------------------------------
// Zoom & Pan
// ---------------------------------------------------------------------------

const zoom = ref(1)
const pan = ref({ x: 0, y: 0 })
let isPanning = false
let panStart = { x: 0, y: 0 }
let panOrigin = { x: 0, y: 0 }

function onWheel(e: WheelEvent) {
  e.preventDefault()
  const newZoom = Math.max(0.5, Math.min(5, zoom.value - e.deltaY * 0.001))
  zoom.value = newZoom
}

function onMouseDown(e: MouseEvent) {
  // Only start pan with middle button or left + space, or just left click on empty area
  if (e.button === 1 || e.button === 0) {
    isPanning = true
    panStart = { x: e.clientX, y: e.clientY }
    panOrigin = { ...pan.value }
  }
}

function onMouseMove(e: MouseEvent) {
  if (!isPanning) return
  pan.value = {
    x: panOrigin.x + (e.clientX - panStart.x),
    y: panOrigin.y + (e.clientY - panStart.y),
  }
}

function onMouseUp() {
  isPanning = false
}

function fitView() {
  zoom.value = 1
  pan.value = { x: 0, y: 0 }
}

// Global mouse listeners for panning
onMounted(() => {
  window.addEventListener('mousemove', onMouseMove)
  window.addEventListener('mouseup', onMouseUp)
})
onUnmounted(() => {
  window.removeEventListener('mousemove', onMouseMove)
  window.removeEventListener('mouseup', onMouseUp)
})

// ---------------------------------------------------------------------------
// Click-to-navigate
// ---------------------------------------------------------------------------

function onDiagramClick(e: MouseEvent) {
  // Don't navigate if user was panning
  if (Math.abs(e.clientX - panStart.x) > 5 || Math.abs(e.clientY - panStart.y) > 5) return

  // Find closest .node group
  const target = e.target as Element
  const nodeGroup = target.closest('.node')
  if (!nodeGroup) return

  // Extract node ID from mermaid format: flowchart-{sanitizedId}-{counter}
  const groupId = nodeGroup.id
  if (!groupId) return

  // Strip "flowchart-" prefix and "-{number}" suffix
  const match = groupId.match(/^flowchart-(.+)-\d+$/)
  if (!match) return
  const rawId = match[1]

  // Try to match against pages
  const pages = store.graph.getPages()
  for (const page of pages) {
    // Direct ID match
    if (page.id === rawId) {
      store.state.currentPageId = page.id
      return
    }
    // Sanitized match (mermaid sanitizes IDs)
    const sanitized = page.id.replace(/[^a-zA-Z0-9_-]/g, '_')
    if (sanitized === rawId) {
      store.state.currentPageId = page.id
      return
    }
  }

  // Try to match against entities
  const entities = metadataStore.getEntities()
  for (const entity of entities) {
    if (entity.id === rawId || entity.id.replace(/[^a-zA-Z0-9_-]/g, '_') === rawId) {
      // Find ERD page and navigate there
      for (const page of pages) {
        if (metadataStore.getPageType(page.id) === 'erd') {
          store.state.currentPageId = page.id
          return
        }
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Export handlers
// ---------------------------------------------------------------------------

async function handleExportMermaid() {
  try {
    await exportMermaid(mermaidText.value)
    toast({ title: 'Mermaid copied to clipboard' })
  } catch (e) {
    console.warn('[WorkflowPanel] Export mermaid failed:', e)
  }
}

function handleExportSVG() {
  if (!svgRef.value) return
  exportSVG(svgRef.value)
}

async function handleExportPNG() {
  if (!svgRef.value) return
  try {
    await exportPNG(svgRef.value)
  } catch (e) {
    console.warn('[WorkflowPanel] Export PNG failed:', e)
  }
}

// ---------------------------------------------------------------------------
// Close
// ---------------------------------------------------------------------------

function close() {
  store.state.showWorkflowPanel = false
}
</script>

<template>
  <div class="flex flex-1 flex-col overflow-hidden border-t border-border bg-panel">
    <!-- Header bar -->
    <div class="flex h-8 shrink-0 items-center gap-1 border-b border-border px-2">
      <IconGitBranch class="size-3 text-muted" />
      <span class="text-[10px] font-medium text-surface">Workflow</span>

      <!-- Loading indicator -->
      <IconLoader
        v-if="isLoading"
        class="size-3 animate-spin text-muted"
      />

      <div class="flex-1" />

      <!-- Focus toggle -->
      <button
        class="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] transition-colors"
        :class="
          focusMode
            ? 'bg-blue-500/20 text-blue-400'
            : 'text-muted hover:text-surface'
        "
        title="Focus mode: show current page + neighbors"
        @click="toggleFocus()"
      >
        <IconFocus class="size-3" />
        <span>Focus</span>
      </button>

      <!-- Fit button -->
      <button
        class="rounded px-1.5 py-0.5 text-[10px] text-muted transition-colors hover:text-surface"
        title="Fit to view"
        @click="fitView"
      >
        <IconMaximize class="size-3" />
      </button>

      <div class="h-3 w-px bg-border" />

      <!-- Export buttons -->
      <button
        class="rounded px-1.5 py-0.5 text-[10px] text-muted transition-colors hover:text-surface"
        title="Copy Mermaid to clipboard"
        @click="handleExportMermaid"
      >
        <IconCopy class="size-3" />
      </button>
      <button
        class="rounded px-1.5 py-0.5 text-[10px] text-muted transition-colors hover:text-surface"
        title="Export SVG"
        @click="handleExportSVG"
      >
        <IconFileDown class="size-3" />
      </button>
      <button
        class="rounded px-1.5 py-0.5 text-[10px] text-muted transition-colors hover:text-surface"
        title="Export PNG"
        @click="handleExportPNG"
      >
        <IconImage class="size-3" />
      </button>

      <div class="h-3 w-px bg-border" />

      <!-- Close button -->
      <button
        class="rounded px-0.5 py-0.5 text-muted transition-colors hover:text-surface"
        title="Close workflow panel"
        @click="close"
      >
        <IconX class="size-3" />
      </button>
    </div>

    <!-- Diagram area -->
    <div
      class="relative flex-1 overflow-hidden"
      @wheel.prevent="onWheel"
      @mousedown="onMouseDown"
      @click="onDiagramClick"
    >
      <!-- Empty state -->
      <div
        v-if="isEmpty"
        class="flex h-full items-center justify-center"
      >
        <div class="flex flex-col items-center gap-2 text-muted">
          <IconGitBranch class="size-8 opacity-30" />
          <span class="text-xs">No pages or connections to visualize</span>
        </div>
      </div>

      <!-- Mermaid SVG container with zoom/pan transform -->
      <div
        v-show="!isEmpty"
        ref="containerRef"
        class="h-full w-full origin-top-left"
        :style="{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          cursor: isPanning ? 'grabbing' : 'grab',
        }"
      />
    </div>
  </div>
</template>
