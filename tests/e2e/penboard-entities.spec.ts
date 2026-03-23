import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'
import {
  initEditor,
  penboardStore,
  addPage,
  switchPropertiesTab,
} from './penboard-helpers'

/**
 * Data entities + ERD E2E tests (Phase 13 port).
 *
 * Tests data entity panel and ERD page creation:
 * - ENT-E2E-01: Data entities section visible in Design tab (empty state)
 * - ENT-E2E-02: Can add an ERD page
 * - ENT-E2E-03: ERD page renders without errors
 * - ENT-E2E-04: Switching between screen and ERD pages is stable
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

test('ENT-E2E-01: Data entities section visible in Design tab (empty state)', async () => {
  // Make sure we are on Design tab with no selection
  await switchPropertiesTab(page, 'design')
  await canvas.click(50, 50) // click empty area to deselect
  await canvas.waitForRender()

  // The data entities section should be visible in the empty state panel
  const dataSection = page.locator('[data-test-id="data-entities-section"]')
  await expect(dataSection).toBeVisible()

  // The "open data entities" button should exist
  const openBtn = page.locator(
    '[data-test-id="data-entities-section-open"]'
  )
  await expect(openBtn).toBeVisible()
})

test('ENT-E2E-02: Can add an ERD page', async () => {
  await addPage(page, 'erd')
  await canvas.waitForRender()

  // Verify ERD page was created
  const pages = await store().getPages()
  const erdPage = pages.find(
    (p: { name: string }) => p.name === 'ERD'
  )
  expect(erdPage).toBeTruthy()

  // ERD tab should be visible in page list
  await expect(page.getByText('ERD', { exact: false })).toBeVisible()
})

test('ENT-E2E-03: ERD page renders without errors', async () => {
  // Listen for errors
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))

  // Click on the ERD page tab to switch to it
  const erdTab = page.locator('[data-test-id="pages-item"]').filter({
    hasText: 'ERD',
  })
  await erdTab.click()
  await canvas.waitForRender()

  // Wait a moment for rendering
  await page.waitForTimeout(500)

  // Editor should still be functional (canvas present)
  await expect(page.locator('canvas')).toBeVisible()

  // No JS errors
  expect(errors).toHaveLength(0)
})

test('ENT-E2E-04: Switching between screen and ERD pages is stable', async () => {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))

  // Add a screen page if only ERD exists
  const pages = await store().getPages()
  if (pages.length < 2) {
    await addPage(page, 'screen')
    await canvas.waitForRender()
  }

  // Switch to first page (screen)
  const pageItems = page.locator('[data-test-id="pages-item"]')
  await pageItems.first().click()
  await canvas.waitForRender()
  await page.waitForTimeout(200)

  // Switch to ERD page
  const erdTab = pageItems.filter({ hasText: 'ERD' })
  await erdTab.click()
  await canvas.waitForRender()
  await page.waitForTimeout(200)

  // Switch back to first page
  await pageItems.first().click()
  await canvas.waitForRender()
  await page.waitForTimeout(200)

  // No JS errors through all switches
  expect(errors).toHaveLength(0)

  canvas.assertNoErrors()
})
