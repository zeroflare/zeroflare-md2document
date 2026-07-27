/** Fallback content area height ≈ framed A4 body at 96dpi */
export const CONTENT_HEIGHT_PX = 880

/** Leave room so last block never sits under the page edge */
export const PAGE_BOTTOM_SAFETY_PX = 24

export interface PageChunk {
  html: string
  pageNumber: number
}

function elementBlockHeight(el: HTMLElement): number {
  const style = window.getComputedStyle(el)
  const marginTop = parseFloat(style.marginTop) || 0
  const marginBottom = parseFloat(style.marginBottom) || 0
  const box = Math.max(el.offsetHeight, el.scrollHeight)
  return box + marginTop + marginBottom
}

/**
 * Pack top-level blocks onto pages by measured height.
 */
function splitIntoPages(
  children: HTMLElement[],
  contentHeightPx: number,
): HTMLElement[][] {
  if (children.length === 0) return [[]]

  const pages: HTMLElement[][] = [[]]
  let page = pages[0]
  let used = 0

  for (const child of children) {
    const height = elementBlockHeight(child)
    const empty = page.length === 0

    if (!empty && used + height > contentHeightPx) {
      pages.push([child])
      page = pages[pages.length - 1]
      used = height
    } else {
      page.push(child)
      used += height
    }
  }

  return pages.filter((p, i) => p.length > 0 || i === 0)
}

/**
 * Split rendered HTML into page-sized chunks by measuring element heights.
 */
export function paginateHtml(
  container: HTMLElement,
  contentHeightPx: number,
): PageChunk[] {
  const children = Array.from(container.children) as HTMLElement[]
  const pages = splitIntoPages(children, contentHeightPx)

  return pages.map((nodes, i) => ({
    html: nodes.map((n) => n.outerHTML).join(''),
    pageNumber: i + 1,
  }))
}
