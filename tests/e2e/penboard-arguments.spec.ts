import { expect, test, type Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'
import {
  initEditor,
  penboardStore,
  addPage,
  switchPropertiesTab,
} from './penboard-helpers'

/**
 * Component arguments E2E tests (Phase 15 port).
 *
 * Tests ArgumentDefinitionSection and ArgumentValuesSection:
 * - ARG-E2E-01: Can create a Component page type
 * - ARG-E2E-02: ArgumentDefinitionSection visible on COMPONENT nodes
 * - ARG-E2E-03: ArgumentValuesSection visible on INSTANCE nodes
 * - ARG-E2E-04: Component page uses puzzle icon in page tabs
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

test('ARG-E2E-01: Can create a Component page type', async () => {
  await addPage(page, 'component')
  await canvas.waitForRender()

  // Verify component page was created
  const pages = await store().getPages()
  const compPage = pages.find((p: { name: string }) =>
    p.name.toLowerCase().includes('component')
  )
  expect(compPage).toBeTruthy()

  // Component page tab should be visible
  await expect(
    page.locator('[data-test-id="pages-item"]').filter({ hasText: /component/i })
  ).toBeVisible()
})

test('ARG-E2E-02: ArgumentDefinitionSection visible on COMPONENT nodes', async () => {
  // Navigate to the component page
  const compTab = page
    .locator('[data-test-id="pages-item"]')
    .filter({ hasText: /component/i })
  await compTab.click()
  await canvas.waitForRender()

  // Make sure we are on Design tab
  await switchPropertiesTab(page, 'design')

  // Draw a rectangle and create a component from it (Meta+Alt+K)
  await canvas.drawRect(100, 100, 120, 80)
  await canvas.waitForRender()
  await page.keyboard.press('Meta+Alt+k')
  await canvas.waitForRender()

  // Verify the selected node is now a COMPONENT
  const header = page.locator('[data-test-id="design-node-header"]')
  await expect(header).toContainText('COMPONENT')

  // ArgumentDefinitionSection should be visible
  const argDefSection = page.locator(
    '[data-test-id="argument-definition-section"]'
  )
  await expect(argDefSection).toBeVisible()

  // Should show "No arguments defined" initially
  await expect(argDefSection).toContainText('No arguments defined')
})

test('ARG-E2E-03: ArgumentValuesSection visible on INSTANCE nodes', async () => {
  // Get the component ID from the current selection
  const selectedIds = await store().getSelectedIds()
  expect(selectedIds).toHaveLength(1)
  const componentId = selectedIds[0]

  // Create an instance from the component via store
  await page.evaluate((compId) => {
    const store = window.__PENBOARD_STORE__!
    store.createInstanceFromComponent(compId, 300, 100)
  }, componentId)
  await canvas.waitForRender()

  // The new instance should be selected automatically
  const header = page.locator('[data-test-id="design-node-header"]')
  await expect(header).toContainText('INSTANCE')

  // ArgumentValuesSection should be visible
  const argValSection = page.locator(
    '[data-test-id="argument-values-section"]'
  )
  await expect(argValSection).toBeVisible()
})

test('ARG-E2E-04: Component page uses puzzle icon in page tabs', async () => {
  // The component page tab should contain a puzzle icon
  // In PagesPanel, component pages get icon-lucide-puzzle which renders as an SVG
  const compTab = page
    .locator('[data-test-id="pages-item"]')
    .filter({ hasText: /component/i })
  await expect(compTab).toBeVisible()

  // Check for the puzzle icon SVG inside the tab button
  // icon-lucide-puzzle renders as an SVG element
  const puzzleIcon = compTab.locator('svg')
  await expect(puzzleIcon).toBeVisible()

  canvas.assertNoErrors()
})
