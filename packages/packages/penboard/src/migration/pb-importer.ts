/**
 * Main .pb JSON importer.
 *
 * Parses a v1.1 .pb JSON file and converts it into a v2.0 SceneGraphData-like
 * structure with flat node Map, document metadata, variables, themes, and pages.
 */

import type { PenBoardDocumentMetadata } from '../types/metadata'
import { flattenNodesToMap, type FlatNode } from './node-mapper'
import {
  mapDocumentMetadata,
  mapPages,
  type PenDocumentV1,
  type PageInfo,
} from './metadata-mapper'

/**
 * The output of a .pb JSON import.
 *
 * Mirrors the SceneGraph data structure with PenBoard extensions:
 * - nodes: flat Map of all nodes with parentId references
 * - metadata: document-level PenBoard data (connections, entities, workspace)
 * - variables: design variable definitions
 * - themes: theme axis definitions
 * - pages: page info (id, name, type, context)
 */
export interface SceneGraphData {
  nodes: Map<string, FlatNode>
  metadata: PenBoardDocumentMetadata
  variables: Record<string, any>
  themes: Record<string, string[]>
  pages: PageInfo[]
}

/**
 * Import a v1.1 .pb JSON file and convert it to v2.0 SceneGraphData.
 *
 * The importer:
 * 1. Parses the JSON string into a PenDocument v1.1 structure
 * 2. Extracts page information (multi-page or single-page fallback)
 * 3. Flattens nested PenNode[] trees into a flat Map<id, FlatNode>
 * 4. Maps document-level metadata (connections, entities, workspace)
 * 5. Preserves variables and themes as-is
 *
 * All per-node extension data (context, dataBinding, arguments, argumentValues)
 * is preserved on the flat nodes for later migration into SceneNode.pluginData.
 *
 * @param jsonString - Raw JSON string from a .pb file
 * @returns SceneGraphData with all data preserved
 */
export function importPbJson(jsonString: string): SceneGraphData {
  const doc = JSON.parse(jsonString) as PenDocumentV1
  const pages = mapPages(doc)
  const nodes = new Map<string, FlatNode>()

  // Flatten nodes from explicit pages
  if (doc.pages && doc.pages.length > 0) {
    for (const page of doc.pages) {
      flattenNodesToMap(page.children, page.id, nodes)
    }
  }

  // Also flatten root-level children (single-page fallback or legacy format)
  if (doc.children && doc.children.length > 0) {
    const defaultPageId = pages[0]?.id ?? 'default-page'
    flattenNodesToMap(doc.children, defaultPageId, nodes)
  }

  return {
    nodes,
    metadata: mapDocumentMetadata(doc),
    variables: doc.variables ?? {},
    themes: doc.themes ?? {},
    pages,
  }
}
