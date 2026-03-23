/**
 * Vue composable for preview window management.
 *
 * Opens a Tauri WebviewWindow with the generated interactive HTML preview
 * of the current page. Supports hot reload via debounced re-generation.
 *
 * In non-Tauri mode (web/dev), falls back to window.open with a Blob URL.
 */

import { ref, watch, onUnmounted } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import { IS_TAURI } from '@/constants'
import { getActiveStore } from '@/stores/tabs'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import { generatePreviewHTML } from '@penboard/penboard'
import type { PenBoardDocumentMetadata } from '@penboard/penboard'

// ---------------------------------------------------------------------------
// Shared state across usePreview() instances
// ---------------------------------------------------------------------------

/** Active preview window reference (Tauri WebviewWindow or browser Window) */
let previewWindow: { close: () => Promise<void> | void } | null = null

/** Temp file path used for the preview HTML in Tauri mode */
let tempFilePath: string | null = null

/**
 * Fixed preview window label matching Tauri capabilities.
 * Must match an entry in desktop/capabilities/penboard.json "windows" array.
 */
const PREVIEW_LABEL = 'preview'

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function buildMetadata(
  store: ReturnType<typeof getActiveStore>
): PenBoardDocumentMetadata {
  const ms = getOrCreateMetadataStore(store)
  const graph = store.graph
  const pages = graph.getPages()
  const pageTypes: Record<string, string> = {}
  for (const p of pages) {
    pageTypes[p.id] = ms.getPageType(p.id)
  }
  return {
    connections: ms.getConnections() as any[],
    dataEntities: ms.getEntities() as any[],
    pageTypes,
  }
}

function getPageName(store: ReturnType<typeof getActiveStore>): string {
  const graph = store.graph
  const pageId = store.state.currentPageId
  const page = graph.getNode(pageId)
  return page?.name || store.state.documentName || 'Untitled'
}

function generateHTML(store: ReturnType<typeof getActiveStore>): string | null {
  const graph = store.graph
  const pageId = store.state.currentPageId
  const metadata = buildMetadata(store)

  // Only screen pages are previewable (skip ERD, component pages)
  const ms = getOrCreateMetadataStore(store)
  if (ms.getPageType(pageId) === 'erd') return null

  return generatePreviewHTML(graph, pageId, null, metadata)
}

// ---------------------------------------------------------------------------
// Tauri mode: write HTML to temp file, open WebviewWindow
// ---------------------------------------------------------------------------

async function openTauriPreview(html: string, title: string): Promise<void> {
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow')
  const { tempDir, join } = await import('@tauri-apps/api/path')
  const { writeTextFile } = await import('@tauri-apps/plugin-fs')
  const { convertFileSrc } = await import('@tauri-apps/api/core')

  // Close existing preview window if open
  if (previewWindow) {
    try {
      await previewWindow.close()
    } catch {
      // Window may already be closed
    }
    previewWindow = null
  }

  // Write HTML to temp file (reuse same path to avoid temp file accumulation)
  if (!tempFilePath) {
    const tmpDir = await tempDir()
    tempFilePath = await join(tmpDir, 'penboard-preview.html')
  }
  await writeTextFile(tempFilePath, html)

  // Convert to asset URL for the webview
  const assetUrl = convertFileSrc(tempFilePath)

  // Create preview WebviewWindow with fixed label matching capabilities
  const win = new WebviewWindow(PREVIEW_LABEL, {
    url: assetUrl,
    title: `Preview - ${title}`,
    width: 1280,
    height: 840,
    center: true,
    decorations: true,
  })

  // Track the window
  previewWindow = win

  // Listen for window close to clean up tracking
  win.once('tauri://destroyed', () => {
    if (previewWindow === win) {
      previewWindow = null
    }
  })
}

async function hotReloadTauri(html: string, title: string): Promise<void> {
  if (!previewWindow) {
    // No window open, open fresh
    await openTauriPreview(html, title)
    return
  }

  const { writeTextFile } = await import('@tauri-apps/plugin-fs')
  const { convertFileSrc } = await import('@tauri-apps/api/core')
  const { WebviewWindow } = await import('@tauri-apps/api/webviewWindow')

  // Overwrite temp file with new HTML
  if (tempFilePath) {
    await writeTextFile(tempFilePath, html)
  }

  // Close and reopen the window to reload the content
  // (Tauri 2 WebviewWindow has no navigate() or eval() method)
  try {
    await previewWindow.close()
  } catch {
    // Already closed
  }

  const assetUrl = tempFilePath ? convertFileSrc(tempFilePath) : ''
  const win = new WebviewWindow(PREVIEW_LABEL, {
    url: assetUrl,
    title: `Preview - ${title}`,
    width: 1280,
    height: 840,
    center: true,
    decorations: true,
  })

  previewWindow = win
  win.once('tauri://destroyed', () => {
    if (previewWindow === win) {
      previewWindow = null
    }
  })
}

// ---------------------------------------------------------------------------
// Web fallback: window.open with Blob URL
// ---------------------------------------------------------------------------

let webPreviewWindow: Window | null = null

function openWebPreview(html: string): void {
  // Close existing preview if open
  if (webPreviewWindow && !webPreviewWindow.closed) {
    webPreviewWindow.close()
  }

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  webPreviewWindow = window.open(url, 'penboard-preview')
  // Revoke after a short delay to let the window load
  setTimeout(() => URL.revokeObjectURL(url), 5000)
}

function hotReloadWeb(html: string): void {
  if (webPreviewWindow && !webPreviewWindow.closed) {
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    webPreviewWindow.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 5000)
  }
}

// ---------------------------------------------------------------------------
// Composable
// ---------------------------------------------------------------------------

export function usePreview() {
  const isPreviewOpen = ref(false)

  /** Open a preview window for the current page */
  async function openPreview(): Promise<void> {
    const store = getActiveStore()
    const html = generateHTML(store)
    if (!html) return

    const title = getPageName(store)

    if (IS_TAURI) {
      await openTauriPreview(html, title)
    } else {
      openWebPreview(html)
    }
    isPreviewOpen.value = true
  }

  /** Hot reload: regenerate HTML and update preview window */
  const hotReload = useDebounceFn(async () => {
    if (!isPreviewOpen.value) return
    // Check if the window is still open
    if (!IS_TAURI && (!webPreviewWindow || webPreviewWindow.closed)) {
      isPreviewOpen.value = false
      return
    }
    if (IS_TAURI && !previewWindow) {
      isPreviewOpen.value = false
      return
    }

    const store = getActiveStore()
    const html = generateHTML(store)
    if (!html) return

    const title = getPageName(store)

    if (IS_TAURI) {
      await hotReloadTauri(html, title)
    } else {
      hotReloadWeb(html)
    }
  }, 500)

  // Watch for scene changes to trigger hot reload
  const stopWatch = watch(
    () => {
      try {
        return getActiveStore().state.sceneVersion
      } catch {
        return 0
      }
    },
    () => {
      if (isPreviewOpen.value) {
        hotReload()
      }
    }
  )

  // Cleanup on unmount
  onUnmounted(() => {
    stopWatch()
    isPreviewOpen.value = false
  })

  return { openPreview, isPreviewOpen }
}
