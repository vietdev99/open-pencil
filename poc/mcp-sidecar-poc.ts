/**
 * MCP Sidecar PoC - Hello World
 *
 * Quick spike to verify `bun build --compile` works for MCP servers.
 * This is NOT production code. The real MCP sidecar is built in Phase 18.
 *
 * Usage:
 *   bun build --compile poc/mcp-sidecar-poc.ts --outfile poc/penboard-mcp
 *   echo '{"jsonrpc":"2.0","method":"initialize","params":{"protocolVersion":"2024-11-05","capabilities":{},"clientInfo":{"name":"test","version":"1.0"}},"id":1}' | ./poc/penboard-mcp
 */

import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from '@modelcontextprotocol/sdk/types.js'

const server = new Server(
  { name: 'penboard-mcp', version: '2.0.0' },
  { capabilities: { tools: {} } }
)

server.setRequestHandler(ListToolsRequestSchema, async () => ({
  tools: [
    {
      name: 'hello',
      description: 'PenBoard MCP sidecar PoC - hello world tool',
      inputSchema: { type: 'object' as const, properties: {} },
    },
  ],
}))

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  if (request.params.name === 'hello') {
    return {
      content: [
        { type: 'text' as const, text: 'Hello from PenBoard MCP sidecar!' },
      ],
    }
  }
  throw new Error(`Unknown tool: ${request.params.name}`)
})

const transport = new StdioServerTransport()
await server.connect(transport)
