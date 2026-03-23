/**
 * Maps v1.1 document-level metadata to v2.0 PenBoardDocumentMetadata.
 *
 * Handles: connections, dataEntities, workspace, pages, variables, themes.
 */

import type { PenBoardDocumentMetadata } from '../types/metadata'

/**
 * Loose type for a v1.1 PenDocument (input).
 */
export interface PenDocumentV1 {
  version: string
  name?: string
  themes?: Record<string, string[]>
  variables?: Record<string, any>
  pages?: PenPageV1[]
  connections?: any[]
  dataEntities?: any[]
  workspace?: string
  children: any[]
}

export interface PenPageV1 {
  id: string
  name: string
  type?: string
  context?: string
  children: any[]
}

/**
 * Page info extracted from v1.1 document.
 */
export interface PageInfo {
  id: string
  name: string
  type?: string
  context?: string
}

/**
 * Map document-level metadata from v1.1 to v2.0 format.
 */
export function mapDocumentMetadata(doc: PenDocumentV1): PenBoardDocumentMetadata {
  return {
    connections: doc.connections ?? [],
    dataEntities: doc.dataEntities ?? [],
    workspace: doc.workspace,
  }
}

/**
 * Extract page information from a v1.1 document.
 *
 * If the document has explicit pages[], extracts id/name/type/context from each.
 * Otherwise creates a single default page from root children.
 */
export function mapPages(doc: PenDocumentV1): PageInfo[] {
  if (doc.pages && doc.pages.length > 0) {
    return doc.pages.map((p) => ({
      id: p.id,
      name: p.name,
      type: p.type,
      context: p.context,
    }))
  }

  // Single-page fallback: create a default page from root children
  return [{ id: 'default-page', name: doc.name ?? 'Page 1' }]
}
