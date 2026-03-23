/**
 * Screen connection between pages in a PenBoard storyboard.
 * Represents user navigation flows (click, hover, submit).
 */
export interface ScreenConnection {
  id: string
  /** ID of the element (button, link, etc.) that triggers the navigation */
  sourceElementId: string
  /** ID of the page containing the source element */
  sourcePageId: string
  /** ID of the destination page */
  targetPageId: string
  /** Optional specific frame within the target page to scroll to */
  targetFrameId?: string
  /** Optional label describing the connection */
  label?: string
  /** User interaction that triggers this connection */
  triggerEvent: 'click' | 'hover' | 'submit'
  /** How the target page is displayed */
  transitionType: 'push' | 'modal' | 'replace'
}
