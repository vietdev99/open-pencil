/**
 * PenBoard-specific MCP tool definitions.
 *
 * Registers 7 tools for managing PenBoard storyboard data:
 * entities, connections, data bindings, context annotations,
 * preview generation, and workflow export.
 *
 * Each tool sends an RPC to the browser with:
 *   { command: 'penboard', args: { name: toolName, ...params } }
 */

import { z } from 'zod'

type SendToBrowser = (body: Record<string, unknown>) => Promise<unknown>
type MCPContent = { type: 'text'; text: string }
type MCPResult = { content: MCPContent[]; isError?: boolean }

function ok(data: unknown): MCPResult {
  return { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] }
}

function fail(e: unknown): MCPResult {
  const msg = e instanceof Error ? e.message : String(e)
  return { content: [{ type: 'text', text: JSON.stringify({ error: msg }) }], isError: true }
}

async function callPenBoard(
  sendToBrowser: SendToBrowser,
  name: string,
  params: Record<string, unknown>
): Promise<MCPResult> {
  try {
    const result = (await sendToBrowser({
      command: 'penboard',
      args: { name, ...params }
    })) as { ok?: boolean; result?: unknown; error?: string }
    if (result.ok === false) return fail(new Error(result.error))
    return ok(result.result)
  } catch (e) {
    return fail(e)
  }
}

// ---------------------------------------------------------------------------
// Tool registration
// ---------------------------------------------------------------------------

export function registerPenBoardTools(
  register: (...args: unknown[]) => void,
  sendToBrowser: SendToBrowser
): void {
  // 1. manage_entities
  register(
    'manage_entities',
    {
      description:
        'Manage data entities (tables) in the PenBoard storyboard. Use action param to add/update/remove entities, fields, and rows.',
      inputSchema: z.object({
        action: z
          .enum([
            'add_entity',
            'update_entity',
            'remove_entity',
            'add_field',
            'update_field',
            'remove_field',
            'add_row',
            'update_row',
            'remove_row',
            'list_entities',
            'get_entity'
          ])
          .describe('Action to perform'),
        id: z.string().optional().describe('Entity ID (for update/remove/get)'),
        entityId: z.string().optional().describe('Parent entity ID (for field/row operations)'),
        name: z.string().optional().describe('Entity or field name'),
        fieldId: z.string().optional().describe('Field ID (for update_field/remove_field)'),
        field: z
          .string()
          .optional()
          .describe('Field definition as JSON string (for add_field)'),
        changes: z
          .string()
          .optional()
          .describe('Changes as JSON string (for update_entity/update_field)'),
        rowId: z.string().optional().describe('Row ID (for update_row/remove_row)'),
        value: z.string().optional().describe('Cell value (for update_row)'),
        values: z.string().optional().describe('Row values as JSON string (for add_row)')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'manage_entities', args)
    }
  )

  // 2. manage_connections
  register(
    'manage_connections',
    {
      description: 'Manage screen-to-screen navigation connections.',
      inputSchema: z.object({
        action: z
          .enum([
            'add_connection',
            'update_connection',
            'remove_connection',
            'list_connections'
          ])
          .describe('Action to perform'),
        id: z.string().optional().describe('Connection ID (for update/remove)'),
        sourceElementId: z
          .string()
          .optional()
          .describe('Source element ID (button/link that triggers navigation)'),
        sourcePageId: z.string().optional().describe('Source page ID'),
        targetPageId: z.string().optional().describe('Target page ID'),
        targetFrameId: z
          .string()
          .optional()
          .describe('Target frame ID within destination page'),
        label: z.string().optional().describe('Connection label'),
        triggerEvent: z
          .enum(['click', 'hover', 'submit'])
          .optional()
          .describe('User interaction trigger'),
        transitionType: z
          .enum(['push', 'modal', 'replace'])
          .optional()
          .describe('How the target page is displayed'),
        pageId: z
          .string()
          .optional()
          .describe('Filter connections by page ID (for list_connections)')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'manage_connections', args)
    }
  )

  // 3. manage_data_binding
  register(
    'manage_data_binding',
    {
      description:
        'Bind data entities to UI components for sample data rendering.',
      inputSchema: z.object({
        action: z
          .enum(['set_binding', 'remove_binding', 'list_bindings'])
          .describe('Action to perform'),
        nodeId: z.string().optional().describe('Target node ID (for set/remove)'),
        entityId: z
          .string()
          .optional()
          .describe('Data entity ID to bind (for set_binding)'),
        fieldMappings: z
          .string()
          .optional()
          .describe(
            'Field mappings as JSON string: [{ fieldId, slotKey }] (for set_binding)'
          ),
        pageId: z
          .string()
          .optional()
          .describe('Page ID to scan for bindings (for list_bindings)')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'manage_data_binding', args)
    }
  )

  // 4. set_context
  register(
    'set_context',
    {
      description:
        'Set AI-readable context annotation on a design node.',
      inputSchema: z.object({
        nodeId: z.string().describe('Target node ID'),
        context: z.string().describe('Context annotation text')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'set_context', args)
    }
  )

  // 5. get_context
  register(
    'get_context',
    {
      description: 'Read AI context annotation from a design node.',
      inputSchema: z.object({
        nodeId: z.string().describe('Target node ID')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'get_context', args)
    }
  )

  // 6. generate_preview
  register(
    'generate_preview',
    {
      description:
        'Generate interactive HTML preview for a screen page.',
      inputSchema: z.object({
        pageId: z.string().describe('Page ID to generate preview for'),
        frameId: z
          .string()
          .optional()
          .describe('Optional specific frame to focus on')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'generate_preview', args)
    }
  )

  // 7. export_workflow
  register(
    'export_workflow',
    {
      description:
        'Export workflow diagram showing screen flows and data relationships.',
      inputSchema: z.object({
        format: z
          .enum(['mermaid', 'svg'])
          .describe('Output format: mermaid text or SVG string'),
        focusPageId: z
          .string()
          .optional()
          .describe('Focus on a specific page and its neighbors')
      })
    },
    async (args: Record<string, unknown>) => {
      return callPenBoard(sendToBrowser, 'export_workflow', args)
    }
  )
}
