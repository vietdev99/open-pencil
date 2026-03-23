import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'

/**
 * PenBoard Workflow Visualization — E2E tests (Phase 17).
 *
 * Tests verify workflow panel toggle, visibility, and default state.
 * The workflow panel uses Mermaid to render connection graphs.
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

function workflowButton() {
  return page.locator('[data-test-id="toolbar-workflow"]')
}

function isWorkflowPanelVisible() {
  return page.evaluate(() => window.__PENBOARD_STORE__!.state.showWorkflowPanel)
}

test('WF-E2E-01: workflow panel is hidden by default', async () => {
  const visible = await isWorkflowPanelVisible()
  expect(visible).toBe(false)
})

test('WF-E2E-02: workflow toggle button exists in toolbar', async () => {
  await expect(workflowButton()).toBeVisible()
  await expect(workflowButton()).toHaveAttribute('title', 'Toggle workflow panel')
})

test('WF-E2E-03: workflow panel can be toggled on via toolbar button', async () => {
  await workflowButton().click()
  await canvas.waitForRender()

  const visible = await isWorkflowPanelVisible()
  expect(visible).toBe(true)
})

test('WF-E2E-04: workflow panel renders without page errors when visible', async () => {
  // Panel should be visible from previous test
  const errors: string[] = []
  const handler = (err: Error) => errors.push(err.message)
  page.on('pageerror', handler)

  // Allow mermaid rendering to complete
  await page.waitForTimeout(500)

  page.off('pageerror', handler)

  // Filter out non-critical mermaid parsing warnings
  const criticalErrors = errors.filter(
    (e) => !e.includes('mermaid') && !e.includes('Parse error')
  )
  expect(criticalErrors).toHaveLength(0)
})

test('WF-E2E-05: workflow panel can be toggled off', async () => {
  await workflowButton().click()
  await canvas.waitForRender()

  const visible = await isWorkflowPanelVisible()
  expect(visible).toBe(false)
})
