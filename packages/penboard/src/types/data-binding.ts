/**
 * Data binding types for connecting design nodes to data entities.
 * Maps entity fields to visual slots on bound nodes.
 */

export interface FieldMapping {
  /** ID of the DataField to bind to this slot */
  fieldId: string
  /** Key identifying the visual slot (e.g. 'col-0', 'col-1', 'title') */
  slotKey: string
}

export interface DataBinding {
  /** ID of the DataEntity this node is bound to */
  entityId: string
  /** Maps entity fields to visual slots on the node */
  fieldMappings: FieldMapping[]
}
