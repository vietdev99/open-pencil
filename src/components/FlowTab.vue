<script setup lang="ts">
import { ref, onMounted, nextTick } from 'vue'
import mermaid from 'mermaid'

import IconGitBranch from '~icons/lucide/git-branch'
import IconRefresh from '~icons/lucide/refresh-cw'
import IconLoader from '~icons/lucide/loader'

import { IS_TAURI } from '@/constants'
import { useEditorStore } from '@/stores/editor'
import { getOrCreateMetadataStore } from '@/composables/use-connections'

// ---------------------------------------------------------------------------
// Mermaid initialization (shared config with WorkflowPanel)
// ---------------------------------------------------------------------------

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  flowchart: { curve: 'basis', padding: 20 },
  securityLevel: 'loose',
})

// ---------------------------------------------------------------------------
// Store & workspace resolution
// ---------------------------------------------------------------------------

const store = useEditorStore()
const metadataStore = getOrCreateMetadataStore(store)

interface FlowEntry {
  name: string
  content: string
  mermaidBlocks: string[]
  description: string
}

const flows = ref<FlowEntry[]>([])
const isLoading = ref(false)
const error = ref<string | null>(null)

// ---------------------------------------------------------------------------
// Filesystem helpers
// ---------------------------------------------------------------------------

/**
 * Resolve the absolute .penboard/flows/ directory path.
 * workspace is relative to the .pb file location.
 */
function resolveFlowsDir(): string | null {
  const workspace = metadataStore.getWorkspace()
  if (!workspace) return null
  const docPath = store.documentFilePath
  if (!docPath) return null

  // Get directory of the .pb file
  const sep = docPath.includes('\\') ? '\\' : '/'
  const parts = docPath.split(sep)
  parts.pop() // remove filename
  const docDir = parts.join(sep)

  // Resolve workspace relative to docDir
  let wsPath = workspace
  if (wsPath.startsWith('./') || wsPath.startsWith('.\\')) {
    wsPath = wsPath.slice(2)
  }
  const basePath = wsPath ? `${docDir}${sep}${wsPath}` : docDir
  return `${basePath}${sep}.penboard${sep}flows`
}

/**
 * Parse a markdown file: extract mermaid code blocks and surrounding text.
 */
function parseMdContent(content: string): { mermaidBlocks: string[]; description: string } {
  const mermaidBlocks: string[] = []
  const textParts: string[] = []
  const regex = /```mermaid\n([\s\S]*?)```/g
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = regex.exec(content)) !== null) {
    const before = content.slice(lastIndex, match.index).trim()
    if (before) textParts.push(before)
    mermaidBlocks.push(match[1].trim())
    lastIndex = match.index + match[0].length
  }

  const after = content.slice(lastIndex).trim()
  if (after) textParts.push(after)

  return { mermaidBlocks, description: textParts.join('\n\n') }
}

// ---------------------------------------------------------------------------
// Load flows
// ---------------------------------------------------------------------------

async function loadFlows() {
  isLoading.value = true
  error.value = null
  flows.value = []

  try {
    if (IS_TAURI) {
      await loadFlowsTauri()
    } else {
      error.value = 'Flow tab requires Tauri desktop app.'
    }
  } catch (e) {
    error.value = e instanceof Error ? e.message : String(e)
  } finally {
    isLoading.value = false
  }

  // Render mermaid after DOM update
  await nextTick()
  await renderAllMermaid()
}

async function loadFlowsTauri() {
  const flowsDir = resolveFlowsDir()
  if (!flowsDir) {
    error.value = 'No workspace configured. Set a workspace path in the document settings.'
    return
  }

  const { readDir, readTextFile } = await import('@tauri-apps/plugin-fs')

  let entries: Array<{ name: string; isFile: boolean }>
  try {
    entries = await readDir(flowsDir)
  } catch {
    // Directory doesn't exist yet - that's fine, just show empty state
    return
  }

  const mdFiles = entries.filter((e) => e.isFile && e.name.endsWith('.md'))
  const loaded: FlowEntry[] = []

  for (const entry of mdFiles) {
    const filePath = `${flowsDir}${flowsDir.includes('\\') ? '\\' : '/'}${entry.name}`
    const content = await readTextFile(filePath)
    const { mermaidBlocks, description } = parseMdContent(content)
    loaded.push({
      name: entry.name.replace(/\.md$/, ''),
      content,
      mermaidBlocks,
      description,
    })
  }

  flows.value = loaded
}

// ---------------------------------------------------------------------------
// Mermaid rendering
// ---------------------------------------------------------------------------

let renderId = 0

async function renderAllMermaid() {
  for (let i = 0; i < flows.value.length; i++) {
    const flow = flows.value[i]
    for (let j = 0; j < flow.mermaidBlocks.length; j++) {
      const containerId = `flow-mermaid-${i}-${j}`
      const container = document.getElementById(containerId)
      if (!container) continue

      renderId++
      const svgId = `flow-svg-${renderId}`

      try {
        const { svg } = await mermaid.render(svgId, flow.mermaidBlocks[j])
        container.innerHTML = svg

        // Set up proper sizing
        const svgEl = container.querySelector('svg')
        if (svgEl) {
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
          svgEl.style.maxHeight = '500px'
        }
      } catch (e) {
        container.innerHTML = `<div class="text-xs text-red-400 p-2">Mermaid render error: ${e instanceof Error ? e.message : String(e)}</div>`
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Lifecycle
// ---------------------------------------------------------------------------

onMounted(() => {
  loadFlows()
})
</script>

<template>
  <div class="flex flex-1 flex-col overflow-hidden bg-panel">
    <!-- Header bar -->
    <div class="flex h-8 shrink-0 items-center gap-1 border-b border-border px-2">
      <IconGitBranch class="size-3 text-muted" />
      <span class="text-[10px] font-medium text-surface">Flows</span>

      <IconLoader
        v-if="isLoading"
        class="size-3 animate-spin text-muted"
      />

      <div class="flex-1" />

      <button
        class="rounded px-1.5 py-0.5 text-[10px] text-muted transition-colors hover:text-surface"
        title="Refresh flows"
        @click="loadFlows"
      >
        <IconRefresh class="size-3" />
      </button>
    </div>

    <!-- Content area -->
    <div class="flex-1 overflow-y-auto">
      <!-- Error state -->
      <div
        v-if="error"
        class="flex h-full items-center justify-center p-4"
      >
        <div class="flex flex-col items-center gap-2 text-muted">
          <IconGitBranch class="size-8 opacity-30" />
          <span class="text-center text-xs">{{ error }}</span>
        </div>
      </div>

      <!-- Empty state -->
      <div
        v-else-if="!isLoading && flows.length === 0"
        class="flex h-full items-center justify-center p-4"
      >
        <div class="flex flex-col items-center gap-2 text-muted">
          <IconGitBranch class="size-8 opacity-30" />
          <span class="text-center text-xs">No flows yet. AI agents can create flows via MCP tools.</span>
        </div>
      </div>

      <!-- Flow content -->
      <template v-else>
        <!-- Table of contents -->
        <nav
          v-if="flows.length > 1"
          class="border-b border-border px-4 py-2"
        >
          <p class="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted">Contents</p>
          <ul class="space-y-0.5">
            <li
              v-for="(flow, idx) in flows"
              :key="idx"
            >
              <a
                :href="`#flow-section-${idx}`"
                class="text-xs text-blue-400 hover:text-blue-300 hover:underline"
              >
                {{ flow.name }}
              </a>
            </li>
          </ul>
        </nav>

        <!-- Flow sections -->
        <div class="space-y-6 p-4">
          <section
            v-for="(flow, idx) in flows"
            :id="`flow-section-${idx}`"
            :key="idx"
            class="rounded-lg border border-border bg-[#1a1a2e] p-4"
          >
            <!-- Section header -->
            <h2 class="mb-3 text-sm font-semibold text-surface">{{ flow.name }}</h2>

            <!-- Mermaid diagrams -->
            <div
              v-for="(_, blockIdx) in flow.mermaidBlocks"
              :id="`flow-mermaid-${idx}-${blockIdx}`"
              :key="blockIdx"
              class="mb-3 overflow-hidden rounded border border-border/50 bg-[#0d0d1a] p-2"
            />

            <!-- Description text -->
            <p
              v-if="flow.description"
              class="whitespace-pre-wrap text-xs leading-relaxed text-muted"
            >
              {{ flow.description }}
            </p>
          </section>
        </div>
      </template>
    </div>
  </div>
</template>
