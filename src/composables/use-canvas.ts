import { useBreakpoints, useRafFn, useResizeObserver } from '@vueuse/core'
import { onMounted, onUnmounted, type Ref } from 'vue'

import { getCanvasKit, getGpuBackend, SkiaRenderer } from '@penboard/core'
import type { RenderOverlays } from '@penboard/core'
import { getOrCreateMetadataStore } from '@/composables/use-connections'
import type { ScreenConnection } from '@penboard/penboard'

import type { EditorStore } from '@/stores/editor'
import type { CanvasKit } from 'canvaskit-wasm'

interface WebGPUContext {
  device: GPUDevice
  deviceContext: unknown
}

interface CanvasKitWebGPU {
  MakeGPUDeviceContext(device: GPUDevice): unknown
  MakeGPUCanvasContext(ctx: unknown, canvas: HTMLCanvasElement, opts?: unknown): unknown
  MakeGPUCanvasSurface(
    ctx: unknown,
    colorSpace?: unknown,
    width?: number,
    height?: number
  ): ReturnType<CanvasKit['MakeSurface']>
}

function asWebGPU(ck: CanvasKit): CanvasKitWebGPU {
  return ck as unknown as CanvasKitWebGPU
}

async function initWebGPU(ck: CanvasKit): Promise<WebGPUContext | null> {
  if (!('gpu' in navigator)) return null
  const adapter = await navigator.gpu.requestAdapter()
  if (!adapter) return null
  const device = await adapter.requestDevice()
  // oxlint-disable-next-line typescript/no-unnecessary-condition -- WebGPU CanvasKit API may not exist at runtime
  const deviceContext = asWebGPU(ck).MakeGPUDeviceContext?.(device)
  if (!deviceContext) return null
  return { device, deviceContext }
}

export function useCanvas(canvasRef: Ref<HTMLCanvasElement | null>, store: EditorStore) {
  let renderer: SkiaRenderer | null = null
  let ck: CanvasKit | null = null
  let gpuCtx: WebGPUContext | null = null
  let glContext: ReturnType<CanvasKit['MakeGrContext']> | null = null
  let destroyed = false
  let dirty = true
  let lastRenderVersion = -1
  let lastSelectedIds: Set<string> | null = null
  let lastPanX = 0
  let lastPanY = 0
  let lastZoom = 1

  async function init() {
    const canvas = canvasRef.value
    if (!canvas || destroyed) return

    ck = await getCanvasKit()
    // oxlint-disable-next-line typescript/no-unnecessary-condition -- async race: destroyed may change during await
    if (destroyed) return

    if (getGpuBackend() === 'webgpu') {
      gpuCtx = await initWebGPU(ck)
      if (!gpuCtx) {
        console.warn('WebGPU init failed, reload without ?gpu=webgpu to use WebGL')
        return
      }
    }

    await new Promise((r) => requestAnimationFrame(r))
    createSurface(canvas)

    const loader = document.getElementById('loader')
    if (loader) {
      loader.classList.add('fade-out')
      setTimeout(() => loader.remove(), 300)
    }
  }

  function sizeCanvas(canvas: HTMLCanvasElement) {
    const dpr = window.devicePixelRatio || 1
    canvas.width = canvas.clientWidth * dpr
    canvas.height = canvas.clientHeight * dpr
  }

  function makeGLSurface(canvas: HTMLCanvasElement) {
    if (!ck) return null
    if (!glContext) {
      const isTest = new URLSearchParams(window.location.search).has('test')
      const glAttrs = isTest ? { preserveDrawingBuffer: 1 } : undefined
      const handle = ck.GetWebGLContext(canvas, glAttrs)
      if (!handle) return null
      glContext = ck.MakeGrContext(handle)
    }
    if (!glContext) return null
    return ck.MakeOnScreenGLSurface(glContext, canvas.width, canvas.height, ck.ColorSpace.SRGB)
  }

  function createSurface(canvas: HTMLCanvasElement) {
    if (!ck) return

    renderer?.destroy()
    renderer = null
    glContext?.delete()
    glContext = null

    sizeCanvas(canvas)

    let surface
    if (getGpuBackend() === 'webgpu' && gpuCtx) {
      const gpu = asWebGPU(ck)
      const canvasCtx = gpu.MakeGPUCanvasContext(gpuCtx.deviceContext, canvas)
      surface = gpu.MakeGPUCanvasSurface(canvasCtx, ck.ColorSpace.SRGB, canvas.width, canvas.height)
      if (!surface) {
        console.error('Failed to create WebGPU surface')
        return
      }
    } else {
      surface = makeGLSurface(canvas)
      if (!surface) {
        console.error('Failed to create WebGL surface')
        return
      }
    }

    const glCtx = canvas.getContext('webgl2') ?? null
    renderer = new SkiaRenderer(ck, surface, glCtx)
    store.setCanvasKit(ck, renderer)
    void renderer.loadFonts().then(() => renderNow())
    renderNow()
    canvas.dataset.ready = '1'
  }

  const params = new URLSearchParams(window.location.search)
  const noRulersParam = params.has('no-rulers')
  const breakpoints = useBreakpoints({ mobile: 768 })
  const isMobile = breakpoints.smaller('mobile')

  function showRulers() {
    return !noRulersParam && !isMobile.value
  }

  function renderNow() {
    if (!renderer || destroyed) return
    renderer.dpr = window.devicePixelRatio || 1
    renderer.panX = store.state.panX
    renderer.panY = store.state.panY
    renderer.zoom = store.state.zoom
    renderer.viewportWidth = canvasRef.value?.clientWidth ?? 0
    renderer.viewportHeight = canvasRef.value?.clientHeight ?? 0
    renderer.showRulers = showRulers()
    renderer.pageColor = store.state.pageColor
    renderer.pageId = store.state.currentPageId

    const isDraggingOrZooming =
      store.state.panX !== lastPanX ||
      store.state.panY !== lastPanY ||
      store.state.zoom !== lastZoom

    const overlays: RenderOverlays = {
      hoveredNodeId: store.state.hoveredNodeId,
      editingTextId: store.state.editingTextId,
      textEditor: store.textEditor,
      marquee: store.state.marquee,
      snapGuides: store.state.snapGuides,
      rotationPreview: store.state.rotationPreview,
      dropTargetId: store.state.dropTargetId,
      layoutInsertIndicator: store.state.layoutInsertIndicator,
      penState: store.state.penState
        ? {
            ...store.state.penState,
            cursorX: store.state.penCursorX ?? undefined,
            cursorY: store.state.penCursorY ?? undefined
          }
        : null,
      remoteCursors: store.state.remoteCursors.length > 0 ? store.state.remoteCursors : undefined,
      showConnections: store.state.showConnections,
      hoveredConnectionId: store.state.hoveredConnectionId,
      isPanningOrZooming: isDraggingOrZooming
    }

    // Build connection badge data
    const ms = getOrCreateMetadataStore(store)
    const allConns = ms.getConnections()
    if (allConns.length > 0) {
      const badges = new Map<string, number>()
      const pageChildren = store.graph.getChildren(store.state.currentPageId)
      for (const child of pageChildren) {
        const count = allConns.filter((c: ScreenConnection) => c.sourceElementId === child.id).length
        if (count > 0) badges.set(child.id, count)
      }
      if (badges.size > 0) overlays.connectionBadges = badges

      // Build connection arrows when highlight mode active
      if (store.state.showConnections) {
        const currentPageConns = allConns.filter(
          (c: ScreenConnection) => c.sourcePageId === store.state.currentPageId
        )
        const arrows: RenderOverlays['connectionArrows'] = []
        const connectedIds = new Set<string>()
        const flowSet = store.state.highlightedFlow
          ? new Set(store.state.highlightedFlow)
          : null

        for (const conn of currentPageConns) {
          const sourceNode = store.graph.getNode(conn.sourceElementId)
          if (!sourceNode) continue
          connectedIds.add(conn.sourceElementId)

          // Same-page target frame
          let targetNode = conn.targetFrameId
            ? store.graph.getNode(conn.targetFrameId)
            : null

          if (targetNode) {
            connectedIds.add(targetNode.id)
            const sourceAbs = store.graph.getAbsolutePosition(sourceNode.id)
            const targetAbs = store.graph.getAbsolutePosition(targetNode.id)
            arrows.push({
              id: conn.id,
              sourceRect: { x: sourceAbs.x, y: sourceAbs.y, w: sourceNode.width, h: sourceNode.height },
              targetRect: { x: targetAbs.x, y: targetAbs.y, w: targetNode.width, h: targetNode.height },
              isHighlighted: store.state.hoveredConnectionId === conn.id,
              isFlowPath: flowSet ? flowSet.has(conn.id) : false
            })
          } else if (conn.targetPageId !== store.state.currentPageId) {
            // Off-screen indicator for cross-page connections
            // Build indicator based on target page position relative to current viewport
            const targetPage = store.graph.getNode(conn.targetPageId)
            if (targetPage) {
              // Use source element screen position to determine indicator placement
              const sourceAbs = store.graph.getAbsolutePosition(sourceNode.id)
              const sy = sourceAbs.y * store.state.zoom + store.state.panY
              const pageName = targetPage.name || 'Page'

              if (!overlays.offScreenIndicators) overlays.offScreenIndicators = []
              overlays.offScreenIndicators.push({
                pageName,
                direction: 'right',
                position: Math.max(30, Math.min(sy, (canvasRef.value?.clientHeight ?? 600) - 30))
              })
            }
          }
        }

        if (arrows.length > 0) overlays.connectionArrows = arrows
        if (connectedIds.size > 0) overlays.connectedNodeIds = connectedIds
      }
    }

    renderer.render(
      store.graph,
      store.state.selectedIds,
      overlays,
      store.state.sceneVersion
    )
    lastRenderVersion = store.state.renderVersion
    lastSelectedIds = store.state.selectedIds
    lastPanX = store.state.panX
    lastPanY = store.state.panY
    lastZoom = store.state.zoom
  }

  const { pause } = useRafFn(() => {
    if (store.state.loading) return
    const versionChanged = store.state.renderVersion !== lastRenderVersion
    const selectionChanged = store.state.selectedIds !== lastSelectedIds
    if (dirty || versionChanged || selectionChanged) {
      dirty = false
      renderNow()
    }
  })

  onMounted(() => {
    void init()
  })

  onUnmounted(() => {
    destroyed = true
    pause()
    cancelAnimationFrame(resizeRaf)
    renderer?.destroy()
    glContext?.delete()
  })

  let resizeRaf = 0
  useResizeObserver(canvasRef, () => {
    const canvas = canvasRef.value
    if (!canvas || !ck || resizeRaf) return
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = 0
      resizeCanvas(canvas)
    })
  })

  function resizeCanvas(canvas: HTMLCanvasElement) {
    if (!ck || !renderer) {
      createSurface(canvas)
      return
    }

    sizeCanvas(canvas)

    const surface = makeGLSurface(canvas)
    if (!surface) {
      createSurface(canvas)
      return
    }
    renderer.replaceSurface(surface)
    renderNow()
  }

  function hitTestSectionTitle(canvasX: number, canvasY: number) {
    return renderer?.hitTestSectionTitle(store.graph, canvasX, canvasY) ?? null
  }

  function hitTestComponentLabel(canvasX: number, canvasY: number) {
    return renderer?.hitTestComponentLabel(store.graph, canvasX, canvasY) ?? null
  }

  function hitTestFrameTitle(canvasX: number, canvasY: number) {
    return (
      renderer?.hitTestFrameTitle(store.graph, canvasX, canvasY, store.state.selectedIds) ?? null
    )
  }

  return {
    render: () => {
      dirty = true
    },
    hitTestSectionTitle,
    hitTestComponentLabel,
    hitTestFrameTitle
  }
}
