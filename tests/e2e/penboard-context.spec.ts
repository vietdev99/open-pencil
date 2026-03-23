import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'
import {
  initEditor,
  penboardStore,
  switchPropertiesTab,
  drawRectAndSelect,
} from './penboard-helpers'

/**
 * Context annotations E2E tests (Phase 11 port).
 *
 * Tests the Context tab in the properties panel:
 * - CTX-E2E-01: Context tab visible in properties panel
 * - CTX-E2E-02: Context tab shows page-level context when no selection
 * - CTX-E2E-03: Context tab shows node textarea when element is selected
 */

let page: Page
let canvas: CanvasHelper

test.describe.configure({ mode: 'serial' })

test.beforeAll(async ({ browser }) => {
  ;({ page, canvas } = await initEditor(browser))
})

test.afterAll(async () => {
  await page.close()
})

test('CTX-E2E-01: Context tab is visible in properties panel', async () => {
  const contextTab = page.locator('[data-test-id="properties-tab-context"]')
  await expect(contextTab).toBeVisible()
})

test('CTX-E2E-02: Context tab shows page-level textarea when no selection', async () => {
  // Ensure nothing is selected by clicking empty canvas area
  await canvas.click(50, 50)
  await canvas.waitForRender()

  // Switch to context tab
  await switchPropertiesTab(page, 'context')

  // Should show context-tab container
  const contextContainer = page.locator('[data-test-id="context-tab"]')
  await expect(contextContainer).toBeVisible()

  // Should show page-level textarea (no selection)
  const pageTextarea = page.locator('[data-test-id="context-page-textarea"]')
  await expect(pageTextarea).toBeVisible()
})

test('CTX-E2E-03: Context tab shows node textarea when element is selected', async () => {
  // Ensure we are on the context tab
  await switchPropertiesTab(page, 'context')

  // Draw a rect and select it
  await drawRectAndSelect(canvas)

  // Wait for the properties panel to update
  await page.waitForTimeout(200)

  // Should show node-level textarea (single selection)
  const nodeTextarea = page.locator('[data-test-id="context-node-textarea"]')
  await expect(nodeTextarea).toBeVisible()
})

test('CTX-E2E-04: Context textarea is editable', async () => {
  const nodeTextarea = page.locator('[data-test-id="context-node-textarea"]')
  await expect(nodeTextarea).toBeVisible()

  // Type some context text
  await nodeTextarea.fill('This is a button for navigation')
  const value = await nodeTextarea.inputValue()
  expect(value).toBe('This is a button for navigation')

  canvas.assertNoErrors()
})
