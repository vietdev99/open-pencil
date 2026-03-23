#!/usr/bin/env bun
/**
 * Build script for PenBoard MCP sidecar binary.
 *
 * Produces a standalone `penboard-mcp` binary via `bun build --compile`.
 * The binary includes the Bun runtime and all dependencies, running
 * in dual stdio + HTTP mode by default.
 *
 * Usage:
 *   bun run scripts/build-mcp.ts
 *   bun run build:sidecar
 *
 * Output:
 *   dist/penboard-mcp (Linux/macOS)
 *   dist/penboard-mcp.exe (Windows)
 */

import { $ } from 'bun'
import { mkdir } from 'node:fs/promises'
import { resolve } from 'node:path'

const ROOT = resolve(import.meta.dir, '..')
const ENTRY = resolve(ROOT, 'packages/mcp/src/stdio-entry.ts')
const OUT_DIR = resolve(ROOT, 'dist')
const OUT_FILE = resolve(OUT_DIR, 'penboard-mcp')

console.log('Building PenBoard MCP sidecar binary...')
console.log(`  Entry: ${ENTRY}`)
console.log(`  Output: ${OUT_FILE}`)

// Ensure output directory exists
await mkdir(OUT_DIR, { recursive: true })

// Build standalone binary
await $`bun build ${ENTRY} --compile --outfile ${OUT_FILE} --target bun`

console.log('Build complete.')
console.log(`  Binary: ${OUT_FILE}`)
