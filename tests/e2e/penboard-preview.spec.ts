import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'

/**
 * PenBoard Interactive Preview — E2E tests (Phase 16).
 *
 * Tests verify the browser-side preview button existence and interaction.
 * Full Tauri WebviewWindow preview is out of scope for Playwright browser tests.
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

function previewButton() {
  return page.locator('[data-test-id="tabbar-preview"]')
}

test('PREV-E2E-01: preview button exists in tab bar', async () => {
  await expect(previewButton()).toBeVisible()
  await expect(previewButton()).toHaveAttribute('title', 'Preview (interactive HTML)')
})

test('PREV-E2E-02: preview button is clickable without errors', async () => {
  const errors: string[] = []
  const handler = (err: Error) => errors.push(err.message)
  page.on('pageerror', handler)

  await previewButton().click()
  // Allow any async effects to settle
  await page.waitForTimeout(500)

  page.off('pageerror', handler)

  // Filter out Tauri-specific errors (WebviewWindow not available in browser mode)
  const relevantErrors = errors.filter(
    (e) => !e.includes('__TAURI__') && !e.includes('WebviewWindow') && !e.includes('not a function')
  )
  expect(relevantErrors).toHaveLength(0)
})

test('PREV-E2E-03: preview button has play icon', async () => {
  // The button should contain an SVG icon (lucide play icon)
  const svg = previewButton().locator('svg')
  await expect(svg).toBeVisible()
})
