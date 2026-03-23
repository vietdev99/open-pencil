/**
 * Workflow export utilities.
 *
 * Clipboard (Mermaid text), SVG download, and PNG rasterize + download.
 *
 * Ported from v1.1 src/services/workflow/workflow-export.ts.
 * Pure browser API functions -- no framework dependencies.
 */

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

// ---------------------------------------------------------------------------
// Export functions
// ---------------------------------------------------------------------------

/**
 * Copy Mermaid diagram text to the clipboard.
 */
export async function exportMermaid(mermaidText: string): Promise<void> {
  await navigator.clipboard.writeText(mermaidText)
}

/**
 * Export an SVG element as a downloadable .svg file.
 */
export function exportSVG(svgElement: SVGElement, filename = 'workflow.svg'): void {
  const serializer = new XMLSerializer()
  const svgString = serializer.serializeToString(svgElement)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  downloadBlob(blob, filename)
}

/**
 * Rasterize an SVG element to PNG and download.
 *
 * @param svgElement - The SVG element to export
 * @param filename - Download filename (default: 'workflow.png')
 * @param scale - Resolution multiplier (default: 2 for retina)
 */
export async function exportPNG(
  svgElement: SVGElement,
  filename = 'workflow.png',
  scale = 2
): Promise<void> {
  const serializer = new XMLSerializer()
  const svgString = serializer.serializeToString(svgElement)
  const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(svgBlob)

  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const canvas = document.createElement('canvas')
      canvas.width = img.width * scale
      canvas.height = img.height * scale

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        URL.revokeObjectURL(url)
        reject(new Error('Could not get canvas 2D context'))
        return
      }

      ctx.scale(scale, scale)
      ctx.drawImage(img, 0, 0)
      URL.revokeObjectURL(url)

      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Canvas toBlob returned null'))
          return
        }
        downloadBlob(blob, filename)
        resolve()
      }, 'image/png')
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('Failed to load SVG image'))
    }
    img.src = url
  })
}
