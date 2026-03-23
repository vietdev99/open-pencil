/**
 * File format detection for PenBoard files.
 * Distinguishes between v1.1 JSON (.pb) files and v2.0 Kiwi binary files.
 */

export type FileFormat = 'pb-json-v1' | 'openpencil-kiwi' | 'unknown'

/**
 * Detect the file format of a PenBoard file by inspecting the first bytes.
 *
 * - JSON files (v1.1 .pb) start with optional whitespace followed by '{'
 * - Kiwi binary files (v2.0 OpenPencil) start with non-JSON binary bytes
 * - Empty buffers return 'unknown'
 */
export function detectFileFormat(buffer: ArrayBuffer): FileFormat {
  if (buffer.byteLength === 0) return 'unknown'

  const bytes = new Uint8Array(buffer.slice(0, 16))

  // Scan past optional whitespace (space, tab, newline, carriage return)
  for (let i = 0; i < Math.min(bytes.length, 8); i++) {
    const byte = bytes[i]
    // Skip whitespace characters: space (0x20), tab (0x09), LF (0x0A), CR (0x0D)
    if (byte === 0x20 || byte === 0x09 || byte === 0x0A || byte === 0x0D) continue
    // '{' = 0x7B indicates JSON
    return byte === 0x7B ? 'pb-json-v1' : 'openpencil-kiwi'
  }

  return 'unknown'
}
