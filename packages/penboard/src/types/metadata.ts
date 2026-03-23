import type { ScreenConnection } from './connection'
import type { DataEntity } from './data-entity'
import type { DataBinding } from './data-binding'
import type { ComponentArgument, ArgumentBinding } from './component-args'

/**
 * Document-level metadata for PenBoard extensions.
 * Stored in penboard.json sidecar within the ZIP archive.
 */
export interface PenBoardDocumentMetadata {
  connections: ScreenConnection[]
  dataEntities: DataEntity[]
  workspace?: string
  /** Page type mapping: pageId -> 'screen' | 'erd' */
  pageTypes?: Record<string, string>
}

/**
 * Per-node extension fields for PenBoard.
 * Stored in SceneNode.pluginData via the PENBOARD_PLUGIN_ID namespace.
 */
export interface PenBoardNodeExtensions {
  /** AI-readable context annotation */
  context?: string
  /** Data entity binding */
  dataBinding?: DataBinding
  /** Component argument definitions (on component/frame nodes) */
  arguments?: ComponentArgument[]
  /** Argument bindings: argId -> binding targets (on component/frame nodes) */
  argumentBindings?: Record<string, ArgumentBinding[]>
  /** Argument values: argId -> value (on instance/ref nodes) */
  argumentValues?: Record<string, string | number | boolean>
}
