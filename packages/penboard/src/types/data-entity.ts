/**
 * Data entity types for storyboard data modeling (Notion-like tables).
 * Used for ERD visualization and data-driven design.
 */

export type DataFieldType =
  | 'text'
  | 'number'
  | 'boolean'
  | 'date'
  | 'select'
  | 'email'
  | 'url'
  | 'phone'
  | 'relation'

export interface DataField {
  id: string
  name: string
  type: DataFieldType
  /** Whether this field is required */
  required?: boolean
  /** Whether this field is a relation to another entity */
  isRelation?: boolean
  /** For 'relation' type: target entity id */
  relationEntityId?: string
  /** Default value for new rows */
  defaultValue?: unknown
}

export interface DataRow {
  id: string
  /** Field id -> value */
  values: Record<string, unknown>
}

export interface DataEntity {
  id: string
  name: string
  fields: DataField[]
  rows: DataRow[]
  /** Number of sample rows to display in data-bound components */
  sampleRowCount?: number
}
