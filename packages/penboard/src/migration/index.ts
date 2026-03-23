/**
 * Migration module for importing v1.1 .pb JSON files into v2.0 format.
 */

export { detectFileFormat, type FileFormat } from './detect-format'
export { importPbJson, type SceneGraphData } from './pb-importer'
export { flattenNodesToMap, type FlatNode, type PenNodeV1 } from './node-mapper'
export { mapDocumentMetadata, mapPages, type PageInfo, type PenDocumentV1 } from './metadata-mapper'
