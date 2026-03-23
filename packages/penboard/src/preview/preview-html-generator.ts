/**
 * Preview HTML generation engine.
 *
 * Transforms SceneGraph data into self-contained, interactive HTML documents
 * with resolved data bindings, semantic tags, CSS variables, and strict CSP.
 *
 * This is the core rendering engine for the interactive preview feature.
 * Operates on ResolvedNode (flattened v1.1-compatible shape) produced by
 * preview-data-resolver.ts.
 */

import type { SceneGraph, SceneNode, Variable, VariableValue, Color, Fill, Stroke, Effect } from '@penboard/core'
import type { PenBoardDocumentMetadata } from '../types/metadata'
import type { ScreenConnection } from '../types/connection'
import type { DataEntity } from '../types/data-entity'
import { resolvePageForPreview } from './preview-data-resolver'
import type { ResolvedNode, ResolvedFill, ResolvedStroke, ResolvedEffect } from './preview-data-resolver'
import { getSemanticTag } from './preview-semantic-tags'
import { generateNavigationJS, generateNavigationCSS } from './preview-navigation'
import { generateToolbarHTML, generateToolbarCSS, generateToolbarJS } from './preview-toolbar'
import { getNodeData } from '../plugin-data'
import { resolveDataBinding } from '../binding/resolve-data-binding'

// ---------------------------------------------------------------------------
// Icon font detection helpers
// ---------------------------------------------------------------------------

const ICON_FONT_FAMILIES = new Set([
  'material symbols outlined', 'material symbols rounded', 'material symbols sharp',
  'material icons', 'material icons outlined', 'material icons round', 'material icons sharp',
  'material design icons', 'materialdesignicons',
  'phosphor', 'phosphor-bold', 'phosphor-fill', 'phosphor-light', 'phosphor-thin',
  'fontawesome', 'font awesome', 'font awesome 5 free', 'font awesome 6 free',
  'fa solid', 'fa regular', 'fa brands',
  'remixicon', 'remix icon', 'ri',
  'tabler-icons', 'tabler icons',
  'ionicons', 'ion-icons',
  'bootstrap-icons', 'bootstrap icons',
  'heroicons', 'feather icons',
  'iconpark', 'icon park',
  'codicon', 'codicons',
  'fluent system icons', 'fluenticons',
])

function isIconFontFamilyName(fontFamily: string): boolean {
  if (!fontFamily) return false
  const normalized = fontFamily.split(',')[0].trim().replace(/['"]/g, '').toLowerCase()
  return ICON_FONT_FAMILIES.has(normalized)
}

function isAllUnicodePUA(content: string): boolean {
  if (!content) return false
  for (let i = 0; i < content.length; i++) {
    const code = content.charCodeAt(i)
    if (code < 0xE000 || (code > 0xF8FF && code < 0xF0000)) return false
  }
  return true
}

// ---------------------------------------------------------------------------
// CSS helper functions
// ---------------------------------------------------------------------------

let classCounter = 0

function resetClassCounter(): void {
  classCounter = 0
}

function nextClassName(prefix: string): string {
  classCounter++
  return `pv-${prefix}-${classCounter}`
}

function indent(depth: number): string {
  return '  '.repeat(depth)
}

function escapeHTML(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function fillToCSS(fills: ResolvedFill[] | undefined): Record<string, string> {
  if (!fills || fills.length === 0) return {}
  const fill = fills[0]
  if (fill.type === 'solid' && fill.color) {
    return { background: fill.color }
  }
  if (fill.type === 'linear_gradient') {
    if (!fill.stops?.length) return {}
    const angle = fill.angle ?? 180
    const stops = fill.stops
      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
      .join(', ')
    return { background: `linear-gradient(${angle}deg, ${stops})` }
  }
  if (fill.type === 'radial_gradient') {
    if (!fill.stops?.length) return {}
    const stops = fill.stops
      .map((s) => `${s.color} ${Math.round(s.offset * 100)}%`)
      .join(', ')
    return { background: `radial-gradient(circle, ${stops})` }
  }
  return {}
}

function strokeToCSS(stroke: ResolvedStroke | undefined): Record<string, string> {
  if (!stroke) return {}
  const css: Record<string, string> = {}
  css['border-width'] = `${stroke.thickness}px`
  css['border-style'] = 'solid'
  if (stroke.fill && stroke.fill.length > 0) {
    const sf = stroke.fill[0]
    if (sf.type === 'solid' && sf.color) {
      css['border-color'] = sf.color
    }
  }
  return css
}

function effectsToCSS(effects: ResolvedEffect[] | undefined): Record<string, string> {
  if (!effects || effects.length === 0) return {}
  const shadows: string[] = []
  for (const effect of effects) {
    if (effect.type === 'shadow') {
      const insetStr = effect.inner ? 'inset ' : ''
      shadows.push(
        `${insetStr}${effect.offsetX}px ${effect.offsetY}px ${effect.blur}px ${effect.spread}px ${effect.color}`,
      )
    }
  }
  if (shadows.length > 0) {
    return { 'box-shadow': shadows.join(', ') }
  }
  return {}
}

function cornerRadiusToCSS(
  cr: number | [number, number, number, number] | undefined,
): Record<string, string> {
  if (cr === undefined) return {}
  if (typeof cr === 'number') {
    return cr === 0 ? {} : { 'border-radius': `${cr}px` }
  }
  return {
    'border-radius': `${cr[0]}px ${cr[1]}px ${cr[2]}px ${cr[3]}px`,
  }
}

function layoutToCSS(node: ResolvedNode): Record<string, string> {
  const css: Record<string, string> = {}
  if (node.layout === 'vertical') {
    css.display = 'flex'
    css['flex-direction'] = 'column'
  } else if (node.layout === 'horizontal') {
    css.display = 'flex'
    css['flex-direction'] = 'row'
  }
  if (node.gap !== undefined && node.gap > 0) {
    css.gap = `${node.gap}px`
  }
  if (node.padding !== undefined) {
    if (typeof node.padding === 'number') {
      css.padding = `${node.padding}px`
    } else if (Array.isArray(node.padding)) {
      css.padding = node.padding.map((p) => `${p}px`).join(' ')
    }
  }
  if (node.justifyContent) {
    const map: Record<string, string> = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      space_between: 'space-between',
      space_around: 'space-around',
    }
    css['justify-content'] = map[node.justifyContent] ?? node.justifyContent
  }
  if (node.alignItems) {
    const map: Record<string, string> = {
      start: 'flex-start',
      center: 'center',
      end: 'flex-end',
      stretch: 'stretch',
      baseline: 'baseline',
    }
    css['align-items'] = map[node.alignItems] ?? node.alignItems
  }
  if (node.clipContent) {
    css.overflow = 'hidden'
  }
  return css
}

// ---------------------------------------------------------------------------
// CSS rule management
// ---------------------------------------------------------------------------

interface CSSRule {
  className: string
  properties: Record<string, string>
}

function cssRulesToString(rules: CSSRule[]): string {
  return rules
    .map((r) => {
      const props = Object.entries(r.properties)
        .map(([k, v]) => `  ${k}: ${v};`)
        .join('\n')
      return `.${r.className} {\n${props}\n}`
    })
    .join('\n\n')
}

// ---------------------------------------------------------------------------
// Connection attribute builder
// ---------------------------------------------------------------------------

function buildConnectionAttrs(
  nodeId: string,
  connections: ScreenConnection[],
): string {
  const nodeConns = connections.filter((c) => c.sourceElementId === nodeId)
  if (nodeConns.length === 0) return ''

  const attrs: string[] = []
  for (const conn of nodeConns) {
    if (conn.triggerEvent === 'click') {
      attrs.push(`data-nav-click="${conn.sourceElementId}"`)
    } else if (conn.triggerEvent === 'hover') {
      attrs.push(`data-nav-hover="${conn.sourceElementId}"`)
    } else if (conn.triggerEvent === 'submit') {
      attrs.push(`data-nav-submit="${conn.sourceElementId}"`)
    }
  }
  attrs.push('tabindex="0"')
  return ' ' + attrs.join(' ')
}

// ---------------------------------------------------------------------------
// Helper: extract first text content from children
// ---------------------------------------------------------------------------

function getFirstTextContent(node: ResolvedNode): string {
  if (node.children) {
    for (const child of node.children) {
      if (child.type === 'text' && child.text) {
        return child.text
      }
    }
  }
  return ''
}

// ---------------------------------------------------------------------------
// Node HTML generation
// ---------------------------------------------------------------------------

function generateNodeHTML(
  node: ResolvedNode,
  depth: number,
  rules: CSSRule[],
  connections: ScreenConnection[],
  parentLayout?: 'vertical' | 'horizontal' | 'none',
): string {
  const pad = indent(depth)

  // Skip hidden nodes
  if (node.visible === false) return ''

  const css: Record<string, string> = {}
  const inFlexParent = parentLayout === 'vertical' || parentLayout === 'horizontal'

  // Position: skip absolute positioning for children inside flex containers
  if (node.x !== undefined || node.y !== undefined) {
    if (!inFlexParent) {
      css.position = 'absolute'
      if (node.x !== undefined) css.left = `${node.x}px`
      if (node.y !== undefined) css.top = `${node.y}px`
    }
  }

  // Opacity
  if (node.opacity !== undefined && node.opacity !== 1) {
    css.opacity = String(node.opacity)
  }

  // Rotation
  if (node.rotation) {
    css.transform = `rotate(${node.rotation}deg)`
  }

  // Build connection attributes
  const connAttrs = buildConnectionAttrs(node.id, connections)
  const nodeIdAttr = `id="node-${node.id}"`

  switch (node.type) {
    case 'frame':
    case 'rectangle':
    case 'group': {
      // Handle sizing
      if (node.width === 'fill_container') {
        if (inFlexParent && parentLayout === 'horizontal') {
          css.flex = '1'
        } else {
          css.width = '100%'
        }
      } else if (node.width === 'fit_content') {
        css.width = 'auto'
      } else if (typeof node.width === 'number') {
        css.width = `${node.width}px`
      }
      if (node.height === 'fill_container') {
        if (inFlexParent && parentLayout === 'vertical') {
          css.flex = '1'
        } else {
          css.height = '100%'
        }
      } else if (node.height === 'fit_content') {
        css.height = 'auto'
      } else if (typeof node.height === 'number') {
        css.height = `${node.height}px`
      }

      Object.assign(css, fillToCSS(node.fill))
      Object.assign(css, strokeToCSS(node.stroke))
      Object.assign(css, cornerRadiusToCSS(node.cornerRadius))
      Object.assign(css, effectsToCSS(node.effects))
      Object.assign(css, layoutToCSS(node))

      // Determine this node's layout for children positioning
      const nodeLayout: 'vertical' | 'horizontal' | 'none' = node.layout ?? 'none'

      // Ensure frame/group acts as positioning context for absolute children
      const children = node.children ?? []
      if (children.length > 0 && !css.position && nodeLayout === 'none') {
        css.position = 'relative'
      }

      // Handle table role with proper HTML table structure
      if (node.role === 'table') {
        return generateTableHTMLNode(node, pad, nodeIdAttr, rules, connections)
      }

      // Map resolved type to NodeType for semantic tag lookup
      const tag = getSemanticTag(node.role, 'FRAME')
      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? node.type,
      )
      rules.push({ className, properties: css })

      // Handle special interactive roles
      if (node.role === 'input' || node.role === 'form-input') {
        const placeholder = getFirstTextContent(node)
        return `${pad}<input ${nodeIdAttr} class="${className}" type="text" placeholder="${escapeHTML(placeholder)}"${connAttrs} />`
      }
      if (node.role === 'textarea') {
        const placeholder = getFirstTextContent(node)
        return `${pad}<textarea ${nodeIdAttr} class="${className}" placeholder="${escapeHTML(placeholder)}"${connAttrs}></textarea>`
      }
      if (node.role === 'checkbox') {
        return `${pad}<input ${nodeIdAttr} class="${className}" type="checkbox"${connAttrs} />`
      }
      if (node.role === 'radio') {
        return `${pad}<input ${nodeIdAttr} class="${className}" type="radio"${connAttrs} />`
      }
      if (node.role === 'dropdown' || node.role === 'select') {
        return generateSelectHTML(node, pad, nodeIdAttr, className, connAttrs)
      }

      if (children.length === 0) {
        return `${pad}<${tag} ${nodeIdAttr} class="${className}"${connAttrs}></${tag}>`
      }
      const childrenHTML = children
        .map((c) => generateNodeHTML(c, depth + 1, rules, connections, nodeLayout))
        .join('\n')
      return `${pad}<${tag} ${nodeIdAttr} class="${className}"${connAttrs}>\n${childrenHTML}\n${pad}</${tag}>`
    }

    case 'ellipse': {
      if (typeof node.width === 'number') css.width = `${node.width}px`
      if (typeof node.height === 'number') css.height = `${node.height}px`
      css['border-radius'] = '50%'
      Object.assign(css, fillToCSS(node.fill))
      Object.assign(css, strokeToCSS(node.stroke))
      Object.assign(css, effectsToCSS(node.effects))
      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? 'ellipse',
      )
      rules.push({ className, properties: css })
      return `${pad}<div ${nodeIdAttr} class="${className}"${connAttrs}></div>`
    }

    case 'text': {
      // Detect icon font text nodes -> render as empty placeholder
      const textFontFamily = node.fontFamily ?? ''
      const isIconFont = textFontFamily && isIconFontFamilyName(textFontFamily)
      const textContent = node.text ?? ''
      const isPUA = textContent && isAllUnicodePUA(textContent)

      if (isIconFont || isPUA) {
        // Render as empty placeholder div (no icon resolution in v2.0)
        css.width = `${typeof node.width === 'number' ? node.width : 24}px`
        css.height = `${typeof node.height === 'number' ? node.height : 24}px`
        css.background = '#e5e7eb'
        css['border-radius'] = '3px'
        const className = nextClassName('icon-placeholder')
        rules.push({ className, properties: css })
        return `${pad}<div ${nodeIdAttr} class="${className}"${connAttrs}></div>`
      }

      if (node.width === 'fill_container') {
        css.width = '100%'
      } else if (typeof node.width === 'number') {
        css.width = `${node.width}px`
      }
      if (typeof node.height === 'number') css.height = `${node.height}px`
      if (node.fill) {
        const fill = node.fill[0]
        if (fill?.type === 'solid' && fill.color) css.color = fill.color
      }
      if (node.fontSize) css['font-size'] = `${node.fontSize}px`
      if (node.fontWeight) css['font-weight'] = String(node.fontWeight)
      if (node.italic) css['font-style'] = 'italic'
      if (node.textAlign) css['text-align'] = node.textAlign
      if (node.fontFamily)
        css['font-family'] = `'${node.fontFamily}', sans-serif`
      if (node.lineHeight) css['line-height'] = String(node.lineHeight)
      if (node.letterSpacing)
        css['letter-spacing'] = `${node.letterSpacing}px`
      if (node.textDecoration === 'underline') css['text-decoration'] = 'underline'
      if (node.textDecoration === 'strikethrough') css['text-decoration'] = 'line-through'
      Object.assign(css, effectsToCSS(node.effects))

      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? 'text',
      )
      rules.push({ className, properties: css })

      const tag = getSemanticTag(node.role, 'TEXT', node.fontSize)
      const text = escapeHTML(textContent)
      return `${pad}<${tag} ${nodeIdAttr} class="${className}"${connAttrs}>${text}</${tag}>`
    }

    case 'line': {
      css['border-top-width'] = `${node.stroke?.thickness ?? 1}px`
      css['border-top-style'] = 'solid'
      if (node.stroke?.fill?.[0]?.type === 'solid' && node.stroke.fill[0].color) {
        css['border-top-color'] = node.stroke.fill[0].color
      }
      if (typeof node.width === 'number') css.width = `${node.width}px`
      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? 'line',
      )
      rules.push({ className, properties: css })
      return `${pad}<hr ${nodeIdAttr} class="${className}"${connAttrs} />`
    }

    case 'polygon':
    case 'path': {
      if (typeof node.width === 'number') css.width = `${node.width}px`
      if (typeof node.height === 'number') css.height = `${node.height}px`
      Object.assign(css, fillToCSS(node.fill))
      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? node.type,
      )
      rules.push({ className, properties: css })
      return `${pad}<div ${nodeIdAttr} class="${className}"${connAttrs}></div>`
    }

    case 'image': {
      if (typeof node.width === 'number') css.width = `${node.width}px`
      if (typeof node.height === 'number') css.height = `${node.height}px`
      css['object-fit'] = 'cover'
      Object.assign(css, cornerRadiusToCSS(node.cornerRadius))
      Object.assign(css, effectsToCSS(node.effects))
      const className = nextClassName(
        node.name?.replace(/\s+/g, '-').toLowerCase() ?? 'image',
      )
      rules.push({ className, properties: css })
      const src = node.src || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="100" height="100"%3E%3Crect fill="%23e5e7eb" width="100" height="100"/%3E%3C/svg%3E'
      return `${pad}<img ${nodeIdAttr} class="${className}" src="${src}" alt="${escapeHTML(node.name ?? 'image')}"${connAttrs} />`
    }

    default:
      return `${pad}<!-- Unknown node type: ${node.type} -->`
  }
}

// ---------------------------------------------------------------------------
// Helper: generate <table> from table role
// ---------------------------------------------------------------------------

function generateTableHTMLNode(
  node: ResolvedNode,
  pad: string,
  nodeIdAttr: string,
  rules: CSSRule[],
  _connections: ScreenConnection[],
): string {
  const children = node.children ?? []
  if (children.length === 0) return `${pad}<table ${nodeIdAttr}></table>`

  const tableCss: Record<string, string> = {
    'border-collapse': 'collapse',
    'width': '100%',
  }
  if (typeof node.width === 'number') tableCss.width = `${node.width}px`
  if (node.x !== undefined || node.y !== undefined) {
    tableCss.position = 'absolute'
    if (node.x !== undefined) tableCss.left = `${node.x}px`
    if (node.y !== undefined) tableCss.top = `${node.y}px`
  }
  Object.assign(tableCss, strokeToCSS(node.stroke))
  Object.assign(tableCss, cornerRadiusToCSS(node.cornerRadius))
  Object.assign(tableCss, fillToCSS(node.fill))

  const tableClassName = nextClassName('table')
  rules.push({ className: tableClassName, properties: tableCss })

  // Cell style
  const cellClassName = nextClassName('table-cell')
  rules.push({
    className: cellClassName,
    properties: {
      padding: '8px 12px',
      'border-bottom': '1px solid #e5e7eb',
      'text-align': 'left',
      'font-size': '14px',
    },
  })
  const thClassName = nextClassName('table-th')
  rules.push({
    className: thClassName,
    properties: {
      padding: '8px 12px',
      'border-bottom': '2px solid #d1d5db',
      'text-align': 'left',
      'font-size': '14px',
      'font-weight': '600',
    },
  })

  // Categorize children
  let headerRow: ResolvedNode | undefined
  const dataRows: ResolvedNode[] = []

  for (const child of children) {
    if (child.role === 'table-row') {
      dataRows.push(child)
    } else if (
      !headerRow &&
      child.type === 'frame' &&
      child.children?.some((gc) => gc.type === 'text')
    ) {
      headerRow = child
    }
  }

  const lines: string[] = []
  lines.push(`${pad}<table ${nodeIdAttr} class="${tableClassName}">`)

  // Thead
  if (headerRow) {
    lines.push(`${pad}  <thead>`)
    lines.push(`${pad}    <tr>`)
    for (const cell of headerRow.children ?? []) {
      if (cell.type === 'text') {
        const text = escapeHTML(cell.text ?? '')
        lines.push(`${pad}      <th class="${thClassName}">${text}</th>`)
      }
    }
    lines.push(`${pad}    </tr>`)
    lines.push(`${pad}  </thead>`)
  }

  // Tbody
  if (dataRows.length > 0) {
    lines.push(`${pad}  <tbody>`)
    for (const row of dataRows) {
      lines.push(`${pad}    <tr>`)
      for (const cell of row.children ?? []) {
        if (cell.type === 'text') {
          const text = escapeHTML(cell.text ?? '')
          lines.push(`${pad}      <td class="${cellClassName}">${text}</td>`)
        } else if (cell.children) {
          const innerText = cell.children
            .filter((c) => c.type === 'text')
            .map((c) => escapeHTML(c.text ?? ''))
            .join(' ')
          lines.push(`${pad}      <td class="${cellClassName}">${innerText}</td>`)
        }
      }
      lines.push(`${pad}    </tr>`)
    }
    lines.push(`${pad}  </tbody>`)
  }

  lines.push(`${pad}</table>`)
  return lines.join('\n')
}

// ---------------------------------------------------------------------------
// Helper: generate <select> from dropdown/select role
// ---------------------------------------------------------------------------

function generateSelectHTML(
  node: ResolvedNode,
  pad: string,
  nodeIdAttr: string,
  className: string,
  connAttrs: string,
): string {
  const children = node.children ?? []
  const options = children
    .filter((c) => c.type === 'text')
    .map((c) => {
      const text = escapeHTML(c.text ?? '')
      return `${pad}  <option>${text}</option>`
    })

  if (options.length === 0) {
    return `${pad}<select ${nodeIdAttr} class="${className}"${connAttrs}></select>`
  }

  return `${pad}<select ${nodeIdAttr} class="${className}"${connAttrs}>\n${options.join('\n')}\n${pad}</select>`
}

// ---------------------------------------------------------------------------
// CSS Variables generation
// ---------------------------------------------------------------------------

function generateCSSVariables(graph: SceneGraph): string {
  const lines: string[] = []
  for (const variable of graph.variables.values()) {
    const collection = graph.variableCollections.get(variable.collectionId)
    if (!collection) continue

    const activeModeId = graph.activeMode.get(collection.id) ?? collection.defaultModeId
    let value = variable.valuesByMode[activeModeId]
    if (value === undefined) value = variable.valuesByMode[collection.defaultModeId]

    // Resolve alias
    if (value && typeof value === 'object' && 'aliasId' in value) {
      const aliasVar = graph.variables.get((value as { aliasId: string }).aliasId)
      if (aliasVar) {
        const aliasCollection = graph.variableCollections.get(aliasVar.collectionId)
        if (aliasCollection) {
          const aliasModeId = graph.activeMode.get(aliasCollection.id) ?? aliasCollection.defaultModeId
          value = aliasVar.valuesByMode[aliasModeId] ?? aliasVar.valuesByMode[aliasCollection.defaultModeId]
        }
      }
    }

    if (value === undefined) continue

    const cssName = variableNameToCSS(variable.name)

    if (variable.type === 'COLOR' && typeof value === 'object' && 'r' in value) {
      const c = value as Color
      const r = Math.round(c.r * 255)
      const g = Math.round(c.g * 255)
      const b = Math.round(c.b * 255)
      lines.push(`  ${cssName}: rgba(${r}, ${g}, ${b}, ${c.a ?? 1});`)
    } else if (variable.type === 'FLOAT' && typeof value === 'number') {
      lines.push(`  ${cssName}: ${value};`)
    } else if (variable.type === 'STRING' && typeof value === 'string') {
      lines.push(`  ${cssName}: "${value}";`)
    } else if (variable.type === 'BOOLEAN' && typeof value === 'boolean') {
      lines.push(`  ${cssName}: ${value ? 1 : 0};`)
    }
  }

  if (lines.length === 0) return ''
  return `:root {\n${lines.join('\n')}\n}`
}

function variableNameToCSS(name: string): string {
  return '--' + name.replace(/[/\s]+/g, '-').replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase()
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate HTML + CSS for a page's resolved nodes.
 *
 * @param pageChildren - The resolved ResolvedNode array for the page
 * @param connections - Screen connections for navigation attributes
 * @returns Object with html (page body content) and css (style rules)
 */
export function generatePageHTML(
  pageChildren: ResolvedNode[],
  connections: ScreenConnection[],
): { html: string; css: string } {
  resetClassCounter()
  const rules: CSSRule[] = []

  const childrenHTML = pageChildren
    .map((n) => generateNodeHTML(n, 2, rules, connections))
    .join('\n')

  const html = `    <div class="page-root">\n${childrenHTML}\n    </div>`
  const css = cssRulesToString(rules)

  return { html, css }
}

/**
 * Generate a complete self-contained HTML document for preview.
 *
 * Produces a multi-page document with:
 * - All screen pages rendered as page-container divs (initial page active)
 * - Navigation JS with hash routing and transition animations
 * - Toolbar with back, breadcrumb, hotspots, refresh, download
 * - CSS variables, generated styles, transition CSS, toolbar CSS
 * - Strict CSP meta tag
 *
 * @param graph - The SceneGraph to render
 * @param pageId - Target page ID (null for first screen page)
 * @param frameId - Optional target frame ID within the page
 * @param metadata - Document-level metadata with connections, entities, pageTypes
 * @returns Complete HTML document string
 */
export function generatePreviewHTML(
  graph: SceneGraph,
  pageId: string | null,
  frameId: string | null,
  metadata: PenBoardDocumentMetadata,
): string {
  const connections = metadata.connections ?? []

  // Determine the initial target page
  const initialPage = findTargetPage(graph, pageId, metadata)
  const pageName = initialPage?.name ?? 'Preview'
  const initialPageId = initialPage?.id ?? 'default'

  // Gather all screen pages for multi-page rendering
  const screenPages = getScreenPages(graph, metadata)

  // Build page containers and collect all CSS
  const allCSS: string[] = []
  const pageContainers: string[] = []
  const pageList: { id: string; name: string }[] = []
  let effectiveInitialPageId = initialPageId

  for (const sp of screenPages) {
    const isInitialPage = sp.id === initialPageId

    // Get page children, excluding COMPONENT/COMPONENT_SET definitions
    const pageChildren = graph.getChildren(sp.id).filter(
      (c) => c.type !== 'COMPONENT' && c.type !== 'COMPONENT_SET' && c.visible,
    )

    // Split root frames into individual views for per-frame preview
    const rootFrames = pageChildren.filter((c) => c.type === 'FRAME' || c.type === 'SECTION')

    if (rootFrames.length > 0) {
      // Each root frame becomes its own navigable view
      for (let fi = 0; fi < rootFrames.length; fi++) {
        const frame = rootFrames[fi]
        const isFirstFrame = fi === 0

        const containerId = isFirstFrame ? sp.id : `${sp.id}__frame-${frame.id}`

        let isInitial = false
        if (isInitialPage) {
          if (frameId && frame.id === frameId) {
            isInitial = true
            effectiveInitialPageId = containerId
          } else if (!frameId && isFirstFrame) {
            isInitial = true
          }
        }

        // Create a temporary page just for this frame
        const pageConnections = connections.filter((c) => c.sourcePageId === sp.id)
        const textOverrides = collectDataBindingOverridesForPage(graph, sp.id, metadata.dataEntities ?? [])

        // Flatten frame to resolved node (strip canvas position)
        const resolvedFrame = flattenSingleFrame(graph, frame, metadata.dataEntities ?? [], textOverrides)
        if (!resolvedFrame) continue

        const { html: pageHTML, css: generatedCSS } = generatePageHTML([resolvedFrame], pageConnections)

        if (generatedCSS) allCSS.push(generatedCSS)

        const activeClass = isInitial ? ' active' : ''
        pageContainers.push(
          `  <div id="page-${escapeHTML(containerId)}" class="page-container${activeClass}">\n${pageHTML}\n  </div>`,
        )

        const frameName = frame.name || `View ${fi + 1}`
        pageList.push({ id: containerId, name: frameName, group: sp.name } as any)
      }
    } else {
      // No root frames -- render all children as-is
      const { nodes: resolvedNodes, connections: pageConns } = resolvePageForPreview(graph, sp.id, metadata)
      const { html: pageHTML, css: generatedCSS } = generatePageHTML(resolvedNodes, pageConns)

      if (generatedCSS) allCSS.push(generatedCSS)

      const activeClass = isInitialPage ? ' active' : ''
      pageContainers.push(
        `  <div id="page-${escapeHTML(sp.id)}" class="page-container${activeClass}">\n${pageHTML}\n  </div>`,
      )

      pageList.push({ id: sp.id, name: sp.name })
    }
  }

  // If no screen pages found, render as default page
  if (screenPages.length === 0) {
    const pages = graph.getPages()
    if (pages.length > 0) {
      const firstPage = pages[0]
      const { nodes: resolvedNodes, connections: pageConns } = resolvePageForPreview(graph, firstPage.id, metadata)
      const { html: pageHTML, css: generatedCSS } = generatePageHTML(resolvedNodes, pageConns)

      if (generatedCSS) allCSS.push(generatedCSS)
      pageContainers.push(
        `  <div id="page-default" class="page-container active">\n${pageHTML}\n  </div>`,
      )
      pageList.push({ id: 'default', name: 'Preview' })
    }
  }

  // Generate CSS variables from document
  const cssVariables = generateCSSVariables(graph)

  // Generate navigation and toolbar assets
  const navCSS = generateNavigationCSS()
  const toolbarCSS = generateToolbarCSS()
  const toolbarHTML = generateToolbarHTML(pageName, pageList, effectiveInitialPageId)
  const toolbarJS = generateToolbarJS()
  const navJS = generateNavigationJS(connections, pageList, effectiveInitialPageId)

  // Build complete HTML document
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:;" />
  <title>Preview - ${escapeHTML(pageName)}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { overflow: auto; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .page-root { position: relative; }
    ${toolbarCSS}
    ${navCSS}
    ${cssVariables}
    ${allCSS.join('\n    ')}
  </style>
</head>
<body>
  ${toolbarHTML}
${pageContainers.join('\n')}
  <script>
    ${toolbarJS}
    ${navJS}
  </script>
</body>
</html>`
}

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function getScreenPages(
  graph: SceneGraph,
  metadata: PenBoardDocumentMetadata,
): { id: string; name: string }[] {
  const pages = graph.getPages()
  const pageTypes = metadata.pageTypes ?? {}

  return pages.filter((p) => {
    const type = pageTypes[p.id]
    if (type === 'erd' || type === 'component') return false
    // Filter out pages where ALL children are COMPONENT/COMPONENT_SET
    const children = graph.getChildren(p.id)
    const previewable = children.filter(
      (c) => c.type !== 'COMPONENT' && c.type !== 'COMPONENT_SET' && c.visible,
    )
    return previewable.length > 0
  })
}

function findTargetPage(
  graph: SceneGraph,
  pageId: string | null,
  metadata: PenBoardDocumentMetadata,
): { id: string; name: string } | undefined {
  const pages = graph.getPages()
  if (pages.length === 0) return undefined

  if (pageId) {
    return pages.find((p) => p.id === pageId)
  }

  // Default: first screen page
  const screenPages = getScreenPages(graph, metadata)
  return screenPages[0] ?? pages[0]
}

/**
 * Flatten a single frame for per-frame preview.
 * Strips canvas-level x/y positioning.
 */
function flattenSingleFrame(
  graph: SceneGraph,
  frame: SceneNode,
  entities: DataEntity[],
  textOverrides: Map<string, string>,
): ResolvedNode | null {
  const nodeData = getNodeData(frame)

  // Build children
  const children = graph.getChildren(frame.id)
  const resolvedChildren = children
    .map((child) => flattenNodeRecursive(graph, child, entities, textOverrides))
    .filter((n): n is ResolvedNode => n !== null)

  return {
    id: frame.id,
    type: 'frame',
    name: frame.name,
    // Strip x/y for root frame centering
    width: frame.width || undefined,
    height: frame.height || undefined,
    visible: frame.visible,
    opacity: frame.opacity,
    fill: mapFillsHelper(frame.fills),
    stroke: mapStrokeHelper(frame.strokes),
    effects: mapEffectsHelper(frame.effects),
    cornerRadius: mapCornerRadiusHelper(frame),
    layout: mapLayoutModeHelper(frame.layoutMode),
    gap: frame.itemSpacing || undefined,
    padding: mapPaddingHelper(frame),
    justifyContent: mapJustifyContentHelper(frame.primaryAxisAlign),
    alignItems: mapAlignItemsHelper(frame.counterAxisAlign),
    clipContent: frame.clipsContent || undefined,
    children: resolvedChildren,
    role: nodeData.context || undefined,
  }
}

// Re-export mapping functions for flattenSingleFrame (avoid import circular)
// These duplicate the logic in preview-data-resolver but are needed for the
// per-frame path that doesn't go through resolvePageForPreview

function colorToHex(color: Color): string {
  const r = Math.round(color.r * 255)
  const g = Math.round(color.g * 255)
  const b = Math.round(color.b * 255)
  if (color.a !== undefined && color.a < 1) {
    return `rgba(${r}, ${g}, ${b}, ${color.a.toFixed(2)})`
  }
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`
}

function mapFillsHelper(fills: Fill[]): ResolvedFill[] | undefined {
  if (!fills || fills.length === 0) return undefined
  const visible = fills.filter((f) => f.visible !== false)
  if (visible.length === 0) return undefined
  return visible.map((fill) => {
    if (fill.type === 'SOLID') return { type: 'solid' as const, color: colorToHex(fill.color) }
    if (fill.type === 'GRADIENT_LINEAR') {
      const stops = (fill.gradientStops ?? []).map((s) => ({ color: colorToHex(s.color), offset: s.position }))
      return { type: 'linear_gradient' as const, angle: 180, stops }
    }
    if (fill.type === 'GRADIENT_RADIAL') {
      const stops = (fill.gradientStops ?? []).map((s) => ({ color: colorToHex(s.color), offset: s.position }))
      return { type: 'radial_gradient' as const, stops }
    }
    return { type: 'solid' as const, color: '#cccccc' }
  })
}

function mapStrokeHelper(strokes: Stroke[]): ResolvedStroke | undefined {
  if (!strokes || strokes.length === 0) return undefined
  const visible = strokes.filter((s) => s.visible !== false)
  if (visible.length === 0) return undefined
  const stroke = visible[0]
  return { thickness: stroke.weight, fill: [{ type: 'solid', color: colorToHex(stroke.color) }] }
}

function mapEffectsHelper(effects: Effect[]): ResolvedEffect[] | undefined {
  if (!effects || effects.length === 0) return undefined
  const visible = effects.filter((e) => e.visible !== false)
  if (visible.length === 0) return undefined
  const mapped: ResolvedEffect[] = []
  for (const e of visible) {
    if (e.type === 'DROP_SHADOW' || e.type === 'INNER_SHADOW') {
      mapped.push({ type: 'shadow', offsetX: e.offset.x, offsetY: e.offset.y, blur: e.radius, spread: e.spread, color: colorToHex(e.color), inner: e.type === 'INNER_SHADOW' })
    }
  }
  return mapped.length > 0 ? mapped : undefined
}

function mapCornerRadiusHelper(node: SceneNode): number | [number, number, number, number] | undefined {
  if (node.independentCorners) {
    const corners: [number, number, number, number] = [node.topLeftRadius, node.topRightRadius, node.bottomRightRadius, node.bottomLeftRadius]
    if (corners.every((c) => c === 0)) return undefined
    return corners
  }
  return node.cornerRadius || undefined
}

function mapLayoutModeHelper(mode: string): 'vertical' | 'horizontal' | 'none' {
  if (mode === 'VERTICAL') return 'vertical'
  if (mode === 'HORIZONTAL') return 'horizontal'
  return 'none'
}

function mapPaddingHelper(node: SceneNode): number | [number, number, number, number] | undefined {
  const { paddingTop, paddingRight, paddingBottom, paddingLeft } = node
  if (paddingTop === 0 && paddingRight === 0 && paddingBottom === 0 && paddingLeft === 0) return undefined
  if (paddingTop === paddingRight && paddingRight === paddingBottom && paddingBottom === paddingLeft) return paddingTop
  return [paddingTop, paddingRight, paddingBottom, paddingLeft]
}

function mapJustifyContentHelper(align: string): string | undefined {
  const map: Record<string, string> = { MIN: 'start', CENTER: 'center', MAX: 'end', SPACE_BETWEEN: 'space_between' }
  return map[align]
}

function mapAlignItemsHelper(align: string): string | undefined {
  const map: Record<string, string> = { MIN: 'start', CENTER: 'center', MAX: 'end', STRETCH: 'stretch', BASELINE: 'baseline' }
  return map[align]
}

function flattenNodeRecursive(
  graph: SceneGraph,
  node: SceneNode,
  entities: DataEntity[],
  textOverrides: Map<string, string>,
): ResolvedNode | null {
  if (!node.visible) return null

  const nodeData = getNodeData(node)
  const type = node.type === 'TEXT' ? 'text'
    : node.type === 'ELLIPSE' ? 'ellipse'
    : node.type === 'LINE' || node.type === 'CONNECTOR' ? 'line'
    : node.type === 'VECTOR' ? 'path'
    : node.type === 'STAR' || node.type === 'POLYGON' ? 'polygon'
    : 'frame'

  const resolved: ResolvedNode = {
    id: node.id,
    type,
    name: node.name,
    x: node.x || undefined,
    y: node.y || undefined,
    width: node.width || undefined,
    height: node.height || undefined,
    visible: node.visible,
    opacity: node.opacity,
    rotation: node.rotation || undefined,
    fill: mapFillsHelper(node.fills),
    stroke: mapStrokeHelper(node.strokes),
    effects: mapEffectsHelper(node.effects),
    cornerRadius: mapCornerRadiusHelper(node),
    role: nodeData.context || undefined,
  }

  if (node.type === 'TEXT') {
    const override = textOverrides.get(node.id)
    resolved.text = override ?? node.text
    resolved.fontSize = node.fontSize
    resolved.fontFamily = node.fontFamily || undefined
    resolved.fontWeight = node.fontWeight || undefined
    resolved.italic = node.italic || undefined
    resolved.textAlign = node.textAlignHorizontal?.toLowerCase()
    resolved.lineHeight = node.lineHeight
    resolved.letterSpacing = node.letterSpacing || undefined
    resolved.textDecoration = node.textDecoration !== 'NONE' ? node.textDecoration?.toLowerCase() : undefined
  }

  // Container children
  const containerTypes = new Set(['FRAME', 'GROUP', 'SECTION', 'COMPONENT', 'COMPONENT_SET', 'INSTANCE'])
  if (containerTypes.has(node.type)) {
    resolved.layout = mapLayoutModeHelper(node.layoutMode)
    resolved.gap = node.itemSpacing || undefined
    resolved.padding = mapPaddingHelper(node)
    resolved.justifyContent = mapJustifyContentHelper(node.primaryAxisAlign)
    resolved.alignItems = mapAlignItemsHelper(node.counterAxisAlign)
    resolved.clipContent = node.clipsContent || undefined

    const children = graph.getChildren(node.id)
    resolved.children = children
      .map((c) => flattenNodeRecursive(graph, c, entities, textOverrides))
      .filter((n): n is ResolvedNode => n !== null)
  }

  // Image detection
  if (node.fills.some((f) => f.type === 'IMAGE' && f.imageHash)) {
    const imageHash = node.fills.find((f) => f.type === 'IMAGE')?.imageHash
    if (imageHash) {
      const imageData = graph.images.get(imageHash)
      if (imageData) {
        resolved.src = `data:image/png;base64,${uint8ArrayToBase64(imageData)}`
      } else {
        resolved.src = ''
      }
      resolved.type = 'image'
    }
  }

  return resolved
}

function collectDataBindingOverridesForPage(
  graph: SceneGraph,
  pageId: string,
  entities: DataEntity[],
): Map<string, string> {
  const overrides = new Map<string, string>()
  function walk(nodeId: string): void {
    const node = graph.getNode(nodeId)
    if (!node) return
    const data = getNodeData(node)
    if (data.dataBinding) {
      const bindingOverrides = resolveDataBinding(graph, nodeId, entities)
      for (const [id, text] of bindingOverrides) {
        overrides.set(id, text)
      }
    }
    for (const childId of node.childIds) {
      walk(childId)
    }
  }
  walk(pageId)
  return overrides
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = ''
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}
