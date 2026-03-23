import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'
import {
  initEditor,
  penboardStore,
  addPage,
  switchPropertiesTab,
  drawFrameAndSelect,
} from './penboard-helpers'

/**
 * Screen connections E2E tests (Phase 12 port).
 *
 * Tests the ConnectionSection in the Design tab:
 * - CONN-E2E-01: ConnectionSection visible when frame selected
 * - CONN-E2E-02: Multiple pages can be created for connections
 * - CONN-E2E-03: ERD and Screen pages coexist in page tabs
 * - CONN-E2E-04: Highlight mode toggle via Shift+H
 */

let page: Page
let canvas: CanvasHelper
const store = () => penboardStore(page)

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ browser }) => {
  ;({ page, canvas } = await initEditor(browser))
})

test.afterAll(async () => {
  await page.close()
})

test('CONN-E2E-01: ConnectionSection visible in Design tab when frame selected', async () => {
  // Make sure we are on the Design tab
  await switchPropertiesTab(page, 'design')

  // Draw a frame and select it
  await drawFrameAndSelect(canvas)

  // ConnectionSection should be visible
  const connectionSection = page.locator(
    '[data-test-id="connection-section"]'
  )
  await expect(connectionSection).toBeVisible()

  // Should have an "Add Connection" button
  const addBtn = page.locator('[data-test-id="connection-add-btn"]')
  await expect(addBtn).toBeVisible()
})

test('CONN-E2E-02: Multiple pages can be created for connections', async () => {
  // Add a second screen page
  await addPage(page, 'screen')
  await canvas.waitForRender()

  // Add a third screen page
  await addPage(page, 'screen')
  await canvas.waitForRender()

  // Verify multiple pages exist
  const pages = await store().getPages()
  expect(pages.length).toBeGreaterThanOrEqual(3)

  // Verify page items in the panel
  const pageItems = page.locator('[data-test-id="pages-item"]')
  const count = await pageItems.count()
  expect(count).toBeGreaterThanOrEqual(3)
})

test('CONN-E2E-03: ERD and Screen pages coexist in page tabs', async () => {
  // Add an ERD page
  await addPage(page, 'erd')
  await canvas.waitForRender()

  // Both ERD and Screen pages should be visible in tabs
  const pageItems = page.locator('[data-test-id="pages-item"]')
  const count = await pageItems.count()
  expect(count).toBeGreaterThanOrEqual(4) // Page 1 + 2 + 3 + ERD

  // ERD page text should be visible
  await expect(page.getByText('ERD', { exact: false })).toBeVisible()
})

test('CONN-E2E-04: Highlight mode toggle via Shift+H', async () => {
  // Switch back to the first screen page
  const pageItems = page.locator('[data-test-id="pages-item"]')
  await pageItems.first().click()
  await canvas.waitForRender()

  // Listen for errors
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))

  // Press Shift+H to toggle highlight mode
  await page.keyboard.press('Shift+H')
  await page.waitForTimeout(300)

  // Press Shift+H again to toggle back
  await page.keyboard.press('Shift+H')
  await page.waitForTimeout(300)

  // No JS errors should have occurred
  expect(errors).toHaveLength(0)

  canvas.assertNoErrors()
})
