/**
 * Constants and helpers for component argument system.
 */

import type { ArgumentType } from '../types/component-args'

export interface BindableProperty {
  value: string
  label: string
}

/**
 * Map each argument type to allowed target property options.
 */
export const BINDABLE_PROPERTIES: Record<ArgumentType, BindableProperty[]> = {
  text: [
    { value: 'content', label: 'Text Content' },
    { value: 'name', label: 'Name' },
  ],
  number: [
    { value: 'width', label: 'Width' },
    { value: 'height', label: 'Height' },
    { value: 'opacity', label: 'Opacity' },
    { value: 'fontSize', label: 'Font Size' },
    { value: 'gap', label: 'Gap' },
  ],
  boolean: [
    { value: 'visible', label: 'Visible' },
  ],
  select: [
    { value: 'variant', label: 'Variant' },
  ],
  color: [
    { value: 'fill.0.color', label: 'Fill Color' },
    { value: 'stroke.fill.0.color', label: 'Stroke Color' },
  ],
}

/**
 * Return the typed default value for a given argument type.
 */
export function getDefaultForType(type: ArgumentType): string | number | boolean {
  switch (type) {
    case 'text': return ''
    case 'number': return 0
    case 'boolean': return false
    case 'select': return ''
    case 'color': return '#3b82f6'
  }
}
