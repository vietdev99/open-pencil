/**
 * Component argument types for reusable component definitions.
 * Allows frames/components to expose configurable properties.
 */

export type ArgumentType = 'text' | 'number' | 'boolean' | 'select' | 'color'

export interface ComponentArgument {
  id: string
  name: string
  type: ArgumentType
  defaultValue: string | number | boolean
  /** For 'select' type: allowed option values */
  options?: string[]
}

export interface ArgumentBinding {
  /** Original child node ID (NOT virtual/remapped ID) */
  targetNodeId: string
  /** Property path to bind to: 'content' | 'fill.0.color' | 'visible' | 'opacity' etc. */
  targetProperty: string
}
