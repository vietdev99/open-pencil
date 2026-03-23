import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'

/**
 * PenBoard MCP Tools — E2E tests (Phase 18).
 *
 * Tests verify browser-side MCP integration points.
 * Full MCP server tests require the sidecar binary which is
 * out of scope for Playwright browser tests.
 */

let page: Page
let canvas: CanvasHelper

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage()
  await page.goto('/')
  canvas = new CanvasHelper(page)
  await canvas.waitForInit()
})

test.afterAll(async () => {
  await page.close()
})

test('MCP-E2E-01: app identifies as PenBoard', async () => {
  const title = await page.title()
  // Title should contain meaningful identifier (PenBoard, editor, or demo)
  expect(title.toLowerCase()).toMatch(/penboard|editor|demo|design/)
})

test('MCP-E2E-02: PenBoard store is accessible in browser context', async () => {
  const hasStore = await page.evaluate(() => {
    return typeof window.__PENBOARD_STORE__ !== 'undefined' && window.__PENBOARD_STORE__ !== null
  })
  expect(hasStore).toBe(true)
})

test('MCP-E2E-03: PenBoard automation transport handler exists', async () => {
  const hasTransport = await page.evaluate(() => {
    return typeof window.__PENBOARD_SET_TRANSPORT__ === 'function'
  })
  expect(hasTransport).toBe(true)
})

test('MCP-E2E-04: PenBoard store exposes graph and state', async () => {
  const storeShape = await page.evaluate(() => {
    const store = window.__PENBOARD_STORE__!
    return {
      hasGraph: typeof store.graph !== 'undefined',
      hasState: typeof store.state !== 'undefined',
      hasCurrentPageId: typeof store.state?.currentPageId === 'string',
      hasSelectedIds: store.state?.selectedIds instanceof Set
    }
  })
  expect(storeShape.hasGraph).toBe(true)
  expect(storeShape.hasState).toBe(true)
  expect(storeShape.hasCurrentPageId).toBe(true)
  expect(storeShape.hasSelectedIds).toBe(true)
})
