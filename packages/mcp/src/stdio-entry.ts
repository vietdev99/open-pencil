#!/usr/bin/env node
/**
 * PenBoard MCP Sidecar — Standalone stdio entry point.
 *
 * Runs in DUAL mode:
 *   - stdio: MCP protocol for CLI tool integration (Claude Code, Codex, Gemini CLI)
 *   - HTTP + WebSocket: bridge for browser connection (PenBoard app)
 *
 * Build:
 *   bun build --compile packages/mcp/src/stdio-entry.ts --outfile dist/penboard-mcp --target bun
 *
 * Usage:
 *   penboard-mcp              # default: stdio + HTTP
 *   penboard-mcp --http-only  # legacy HTTP-only mode (same as index.ts)
 */

import { serve } from '@hono/node-server'
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import { z } from 'zod'

import {
  ALL_TOOLS,
  CODEGEN_PROMPT,
  buildComponent,
  createElement,
  resolveToTree
} from '@penboard/core'

import { registerPenBoardTools } from './penboard-tools.js'
import { startServer } from './server.js'
import { registerWorkspaceTools } from './workspace-tools.js'

import type { ParamDef, ParamType } from '@penboard/core'

// ---------------------------------------------------------------------------
// CLI arg parsing
// ---------------------------------------------------------------------------

const args = process.argv.slice(2)
const httpOnly = args.includes('--http-only')

// ---------------------------------------------------------------------------
// Env vars
// ---------------------------------------------------------------------------

const httpPort = parseInt(process.env.PORT ?? '7600', 10)
const wsPort = parseInt(process.env.WS_PORT ?? '7601', 10)
const host = process.env.HOST ?? '127.0.0.1'
const enableEval = process.env.OPENPENCIL_MCP_EVAL === '1'
const authToken = process.env.OPENPENCIL_MCP_AUTH_TOKEN?.trim() || null
const corsOrigin = process.env.OPENPENCIL_MCP_CORS_ORIGIN?.trim() || null

// ---------------------------------------------------------------------------
// 1. Start HTTP + WS bridge (always needed for browser connection)
// ---------------------------------------------------------------------------

const { app, httpPort: resolvedHttpPort, sendToBrowser } = startServer({
  httpPort,
  wsPort,
  enableEval,
  authToken,
  corsOrigin
})

serve({ fetch: app.fetch, port: resolvedHttpPort, hostname: host })

// All logging goes to stderr (stdout is reserved for stdio transport)
console.error(`PenBoard MCP sidecar`)
console.error(`  HTTP:  http://${host}:${resolvedHttpPort}`)
console.error(`  WS:    ws://${host}:${wsPort}`)

// ---------------------------------------------------------------------------
// 2. If --http-only, stop here (behave like index.ts)
// ---------------------------------------------------------------------------

if (httpOnly) {
  console.error(`  Mode:  HTTP only`)
  console.error(`  MCP:   http://${host}:${resolvedHttpPort}/mcp`)
} else {
  // -------------------------------------------------------------------------
  // 3. Start stdio MCP server for CLI tool integration
  // -------------------------------------------------------------------------

  console.error(`  Stdio: active`)

  const mcpServer = new McpServer({ name: 'penboard-mcp', version: '2.0.0' })
  const register = mcpServer.registerTool.bind(mcpServer) as (...a: unknown[]) => void

  // --- Register upstream tools (same as HTTP MCP sessions) ---

  function paramToZod(param: ParamDef): z.ZodType {
    const typeMap: Record<ParamType, () => z.ZodType> = {
      string: () =>
        param.enum
          ? z.enum(param.enum as [string, ...string[]]).describe(param.description)
          : z.string().describe(param.description),
      number: () => {
        let s = z.number()
        if (param.min !== undefined) s = s.min(param.min)
        if (param.max !== undefined) s = s.max(param.max)
        return s.describe(param.description)
      },
      boolean: () => z.boolean().describe(param.description),
      color: () => z.string().describe(param.description),
      'string[]': () => z.array(z.string()).min(1).describe(param.description)
    }

    const schema = typeMap[param.type]()
    return param.required ? schema : schema.optional()
  }

  type MCPContent = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }
  type MCPResult = { content: MCPContent[]; isError?: boolean }

  function ok(data: unknown): MCPResult {
    return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
  }

  function fail(e: unknown): MCPResult {
    const msg = e instanceof Error ? e.message : String(e)
    return { content: [{ type: 'text', text: JSON.stringify({ error: msg }) }], isError: true }
  }

  for (const def of ALL_TOOLS) {
    if (!enableEval && def.name === 'eval') continue
    const shape: Record<string, z.ZodType> = {}
    for (const [key, param] of Object.entries(def.params)) {
      shape[key] = paramToZod(param)
    }
    register(
      def.name,
      { description: def.description, inputSchema: z.object(shape) },
      async (args: Record<string, unknown>) => {
        try {
          const result = await sendToBrowser({ command: 'tool', args: { name: def.name, args } })
          const res = result as { ok?: boolean; result?: unknown; error?: string }
          if (res.ok === false) return fail(new Error(res.error))
          const r = res.result as Record<string, unknown> | undefined
          if (r && 'base64' in r && 'mimeType' in r) {
            return {
              content: [{ type: 'image' as const, data: r.base64 as string, mimeType: r.mimeType as string }]
            }
          }
          return ok(r)
        } catch (e) {
          return fail(e)
        }
      }
    )
  }

  register(
    'get_codegen_prompt',
    {
      description: 'Get design-to-code generation guidelines. Call before generating frontend code.',
      inputSchema: z.object({})
    },
    async () => ok({ prompt: CODEGEN_PROMPT })
  )

  // --- Register PenBoard domain tools ---
  registerPenBoardTools(register, sendToBrowser)

  // --- Register workspace tools ---
  registerWorkspaceTools(register, sendToBrowser)

  // --- Connect stdio transport ---
  const transport = new StdioServerTransport()
  await mcpServer.connect(transport)
}
