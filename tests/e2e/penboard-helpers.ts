import type { Page } from '@playwright/test'

import { CanvasHelper } from '../helpers/canvas'

/** Initialize a fresh editor page with canvas ready */
export async function initEditor(browser: { newPage(): Promise<Page> }) {
  const page = await browser.newPage()
  await page.goto('/')
  const canvas = new CanvasHelper(page)
  await canvas.waitForInit()
  return { page, canvas }
}

/** Access PenBoard store in browser context */
export function penboardStore(page: Page) {
  return {
    getPages: () =>
      page.evaluate(() =>
        window.__PENBOARD_STORE__!.graph
          .getPages()
          .map((p: any) => ({ id: p.id, name: p.name }))
      ),
    getSelectedIds: () =>
      page.evaluate(() => [...window.__PENBOARD_STORE__!.state.selectedIds]),
    getCurrentPageId: () =>
      page.evaluate(() => window.__PENBOARD_STORE__!.state.currentPageId),
    getChildCount: () =>
      page.evaluate(() => {
        const s = window.__PENBOARD_STORE__!
        return s.graph.getChildren(s.state.currentPageId).length
      }),
    getPageChildren: () =>
      page.evaluate(() => {
        const s = window.__PENBOARD_STORE__!
        return s.graph
          .getChildren(s.state.currentPageId)
          .map((n: any) => ({
            id: n.id,
            type: n.type,
            name: n.name,
            componentId: n.componentId,
          }))
      }),
    select: (ids: string[]) =>
      page.evaluate((nodeIds) => {
        window.__PENBOARD_STORE__!.select(nodeIds)
      }, ids),
  }
}

/** Click the add page (+) button and select type from dropdown */
export async function addPage(
  page: Page,
  type: 'screen' | 'erd' | 'component'
) {
  await page.locator('[data-test-id="pages-add"]').click()
  // Wait for dropdown to appear
  await page.waitForTimeout(100)
  if (type === 'screen') {
    await page.getByText('Screen', { exact: true }).click()
  } else if (type === 'erd') {
    await page.getByText('ERD', { exact: true }).click()
  } else {
    await page.locator('[data-test-id="pages-add-component"]').click()
  }
}

/** Switch to a property panel tab by data-test-id */
export async function switchPropertiesTab(
  page: Page,
  tab: 'design' | 'context' | 'code' | 'ai'
) {
  await page.locator(`[data-test-id="properties-tab-${tab}"]`).click()
}

/** Draw a frame on canvas and select it */
export async function drawFrameAndSelect(canvas: CanvasHelper) {
  await canvas.pressKey('f')
  await canvas.drag(200, 200, 400, 350)
  await canvas.waitForRender()
  // Switch back to select tool and click the frame center
  await canvas.pressKey('v')
  await canvas.click(300, 275)
  await canvas.waitForRender()
}

/** Draw a rectangle on canvas and select it */
export async function drawRectAndSelect(canvas: CanvasHelper) {
  await canvas.drawRect(200, 200, 100, 80)
  await canvas.pressKey('v')
  await canvas.click(250, 240)
  await canvas.waitForRender()
}
