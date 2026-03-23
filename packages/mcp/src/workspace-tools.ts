/**
 * Workspace MCP tools for flow/doc filesystem operations.
 *
 * These tools operate on the .penboard/ directory within the project workspace.
 * The workspace path is obtained from the browser via RPC (PenBoardMetadataStore.getWorkspace()).
 */

import { readdir, readFile, writeFile, mkdir, stat } from 'node:fs/promises'
import { join, resolve } from 'node:path'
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

// ---------------------------------------------------------------------------
// Workspace path resolution (cached per session)
// ---------------------------------------------------------------------------

let cachedWorkspacePath: string | null = null

async function getWorkspacePath(sendToBrowser: SendToBrowser): Promise<string> {
  if (cachedWorkspacePath) return cachedWorkspacePath

  const result = (await sendToBrowser({
    command: 'penboard',
    args: { name: 'get_workspace' }
  })) as { result?: string; ok?: boolean; error?: string }

  if (result.ok === false || !result.result) {
    throw new Error(
      'No workspace configured. Open a .pb file with a workspace path first.'
    )
  }

  cachedWorkspacePath = result.result
  return cachedWorkspacePath
}

function penboardDir(workspacePath: string): string {
  return join(workspacePath, '.penboard')
}

function flowsDir(workspacePath: string): string {
  return join(penboardDir(workspacePath), 'flows')
}

function docsDir(workspacePath: string): string {
  return join(penboardDir(workspacePath), 'docs')
}

// ---------------------------------------------------------------------------
// Tool registration
// ---------------------------------------------------------------------------

export function registerWorkspaceTools(
  register: (...args: unknown[]) => void,
  sendToBrowser: SendToBrowser
): void {
  // 1. write_flow
  register(
    'write_flow',
    {
      description:
        'Write or update a mermaid flow file in .penboard/flows/. Content should be markdown with mermaid code blocks and descriptions.',
      inputSchema: z.object({
        name: z.string().describe('Flow name (without .md extension)'),
        content: z.string().describe('Markdown content with mermaid code blocks')
      })
    },
    async (args: { name: string; content: string }) => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const dir = flowsDir(ws)
        await mkdir(dir, { recursive: true })
        const filePath = join(dir, `${args.name}.md`)
        await writeFile(filePath, args.content, 'utf-8')
        return ok({ path: filePath, written: true })
      } catch (e) {
        return fail(e)
      }
    }
  )

  // 2. read_flow
  register(
    'read_flow',
    {
      description: 'Read a mermaid flow file from .penboard/flows/.',
      inputSchema: z.object({
        name: z.string().describe('Flow name (without .md extension)')
      })
    },
    async (args: { name: string }) => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const filePath = join(flowsDir(ws), `${args.name}.md`)
        const content = await readFile(filePath, 'utf-8')
        return ok({ name: args.name, content })
      } catch (e) {
        return fail(e)
      }
    }
  )

  // 3. list_flows
  register(
    'list_flows',
    {
      description: 'List all mermaid flow files in .penboard/flows/.',
      inputSchema: z.object({})
    },
    async () => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const dir = flowsDir(ws)
        let entries: string[]
        try {
          entries = await readdir(dir)
        } catch {
          // Directory doesn't exist yet
          return ok({ flows: [] })
        }
        const flows: { name: string; size: number }[] = []
        for (const entry of entries) {
          if (!entry.endsWith('.md')) continue
          const filePath = join(dir, entry)
          const info = await stat(filePath)
          flows.push({ name: entry.replace(/\.md$/, ''), size: info.size })
        }
        return ok({ flows })
      } catch (e) {
        return fail(e)
      }
    }
  )

  // 4. write_doc
  register(
    'write_doc',
    {
      description:
        'Write or update a context document in .penboard/docs/{category}/. Used for AI-generated project documentation.',
      inputSchema: z.object({
        category: z.string().describe('Document category (subdirectory name)'),
        name: z.string().describe('Document name (without .md extension)'),
        content: z.string().describe('Markdown content')
      })
    },
    async (args: { category: string; name: string; content: string }) => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const dir = join(docsDir(ws), args.category)
        await mkdir(dir, { recursive: true })
        const filePath = join(dir, `${args.name}.md`)
        await writeFile(filePath, args.content, 'utf-8')
        return ok({ path: filePath, written: true })
      } catch (e) {
        return fail(e)
      }
    }
  )

  // 5. read_doc
  register(
    'read_doc',
    {
      description: 'Read a context document from .penboard/docs/{category}/.',
      inputSchema: z.object({
        category: z.string().describe('Document category (subdirectory name)'),
        name: z.string().describe('Document name (without .md extension)')
      })
    },
    async (args: { category: string; name: string }) => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const filePath = join(docsDir(ws), args.category, `${args.name}.md`)
        const content = await readFile(filePath, 'utf-8')
        return ok({ category: args.category, name: args.name, content })
      } catch (e) {
        return fail(e)
      }
    }
  )

  // 6. get_project_context
  register(
    'get_project_context',
    {
      description:
        'Return full project context: all flows, docs, and manifest from .penboard/ workspace.',
      inputSchema: z.object({})
    },
    async () => {
      try {
        const ws = await getWorkspacePath(sendToBrowser)
        const base = penboardDir(ws)

        // Read flows
        const flows: { name: string; content: string }[] = []
        try {
          const flowEntries = await readdir(flowsDir(ws))
          for (const entry of flowEntries) {
            if (!entry.endsWith('.md')) continue
            const content = await readFile(join(flowsDir(ws), entry), 'utf-8')
            flows.push({ name: entry.replace(/\.md$/, ''), content })
          }
        } catch {
          // flows dir doesn't exist
        }

        // Read docs (recursive by category)
        const docs: { category: string; name: string; content: string }[] = []
        try {
          const categories = await readdir(docsDir(ws))
          for (const category of categories) {
            const catDir = join(docsDir(ws), category)
            const catStat = await stat(catDir)
            if (!catStat.isDirectory()) continue
            const docEntries = await readdir(catDir)
            for (const entry of docEntries) {
              if (!entry.endsWith('.md')) continue
              const content = await readFile(join(catDir, entry), 'utf-8')
              docs.push({
                category,
                name: entry.replace(/\.md$/, ''),
                content
              })
            }
          }
        } catch {
          // docs dir doesn't exist
        }

        // Read manifest
        let manifest: unknown = null
        try {
          const manifestPath = join(base, 'manifest.json')
          const raw = await readFile(manifestPath, 'utf-8')
          manifest = JSON.parse(raw)
        } catch {
          // manifest doesn't exist
        }

        return ok({ flows, docs, manifest })
      } catch (e) {
        return fail(e)
      }
    }
  )
}
