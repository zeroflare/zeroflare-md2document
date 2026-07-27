import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { DocumentMeta } from '../types'
import {
  buildAnnouncementBodyHtml,
  parseDocument,
} from '../lib/markdown'
import {
  CONTENT_HEIGHT_PX,
  PAGE_BOTTOM_SAFETY_PX,
  type PageChunk,
} from '../lib/paginate'
import { DocumentPages } from './DocumentPages'
import './PreviewPanel.css'

interface PreviewPanelProps {
  markdown: string
  onExportPdf: () => void
  onExportWord: () => void
  onResetSample: () => void
}

const ZOOM_MIN = 0.4
const ZOOM_MAX = 2
const ZOOM_STEP = 0.1

interface ZoomAnchor {
  contentX: number
  contentY: number
  mouseX: number
  mouseY: number
}

/** Height-based pagination — splits by measured blocks, not by ## headings. */
function paginateByHeight(
  container: HTMLElement,
  firstPageHeight: number,
  otherPageHeight: number,
): PageChunk[] {
  const children = Array.from(container.children) as HTMLElement[]
  if (children.length === 0) return [{ html: '', pageNumber: 1 }]

  const pages: HTMLElement[][] = [[]]
  let page = pages[0]
  let used = 0
  let limit = firstPageHeight

  function blockHeight(el: HTMLElement): number {
    const style = window.getComputedStyle(el)
    const marginTop = parseFloat(style.marginTop) || 0
    const marginBottom = parseFloat(style.marginBottom) || 0
    const box = Math.max(el.offsetHeight, el.scrollHeight)
    return box + marginTop + marginBottom
  }

  for (const child of children) {
    const height = blockHeight(child)
    const empty = page.length === 0

    if (!empty && used + height > limit) {
      pages.push([child])
      page = pages[pages.length - 1]
      used = height
      limit = otherPageHeight
    } else {
      page.push(child)
      used += height
    }
  }

  return pages
    .filter((p, i) => p.length > 0 || i === 0)
    .map((nodes, i) => ({
      html: nodes.map((n) => n.outerHTML).join(''),
      pageNumber: i + 1,
    }))
}

const EMPTY_META: DocumentMeta = {
  agency: '',
  docType: '公告',
  date: '',
  docNumber: '',
  recipient: '',
  signer: '',
}

export function PreviewPanel({
  markdown,
  onExportPdf,
  onExportWord,
  onResetSample,
}: PreviewPanelProps) {
  const measureRef = useRef<HTMLDivElement>(null)
  const headerMeasureRef = useRef<HTMLDivElement>(null)
  const stackRef = useRef<HTMLDivElement>(null)
  const scrollRef = useRef<HTMLDivElement>(null)
  const scaleWrapRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<PageChunk[]>([{ html: '', pageNumber: 1 }])
  const [meta, setMeta] = useState<DocumentMeta>(EMPTY_META)
  const [html, setHtml] = useState('')
  const [fitScale, setFitScale] = useState(1)
  const [zoom, setZoom] = useState(1)
  const [stackSize, setStackSize] = useState({ width: 0, height: 0 })

  const scale = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, fitScale * zoom))
  const scaleRef = useRef(scale)
  const zoomRef = useRef(zoom)
  const fitScaleRef = useRef(fitScale)
  const zoomAnchorRef = useRef<ZoomAnchor | null>(null)

  scaleRef.current = scale
  zoomRef.current = zoom
  fitScaleRef.current = fitScale

  useEffect(() => {
    const doc = parseDocument(markdown)
    setMeta(doc.meta)
    setHtml(buildAnnouncementBodyHtml(doc))
  }, [markdown])

  useLayoutEffect(() => {
    const el = measureRef.current
    if (!el) return

    el.innerHTML = html || '<p></p>'

    const sampleSheet = stackRef.current?.querySelector('.ann-sheet') as
      | HTMLElement
      | null
    const headerEl = headerMeasureRef.current

    const sheetHeight = sampleSheet?.clientHeight || CONTENT_HEIGHT_PX
    const headerHeight = headerEl?.offsetHeight || 120
    const continuedHeight = 40
    const footerHeight = 36

    const firstPageHeight = Math.max(
      160,
      sheetHeight - headerHeight - footerHeight - PAGE_BOTTOM_SAFETY_PX,
    )
    const otherPageHeight = Math.max(
      200,
      sheetHeight - continuedHeight - footerHeight - PAGE_BOTTOM_SAFETY_PX,
    )

    const nextPages = paginateByHeight(el, firstPageHeight, otherPageHeight)
    setPages(nextPages.length ? nextPages : [{ html: '', pageNumber: 1 }])
  }, [html, meta])

  useLayoutEffect(() => {
    const stack = stackRef.current
    if (!stack) return

    function syncSize() {
      if (!stack) return
      setStackSize({
        width: stack.offsetWidth,
        height: stack.offsetHeight,
      })
    }

    syncSize()
    const ro = new ResizeObserver(syncSize)
    ro.observe(stack)
    return () => ro.disconnect()
  }, [pages, meta])

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return

    function updateFit() {
      if (!container) return
      const padX = 40
      const padY = 40
      const availableW = container.clientWidth - padX
      const availableH = container.clientHeight - padY
      const pageWidth = 210 * (96 / 25.4)
      const pageHeight = 297 * (96 / 25.4)
      const byHeight = availableH / pageHeight
      const byWidth = availableW / pageWidth
      const next = Math.min(1, byHeight, byWidth)
      setFitScale(Number.isFinite(next) && next > 0 ? next : 1)
    }

    updateFit()
    const ro = new ResizeObserver(updateFit)
    ro.observe(container)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const anchor = zoomAnchorRef.current
    const container = scrollRef.current
    const wrap = scaleWrapRef.current
    if (!anchor || !container || !wrap) return
    zoomAnchorRef.current = null

    const containerRect = container.getBoundingClientRect()
    const wrapRect = wrap.getBoundingClientRect()
    const pointX =
      wrapRect.left - containerRect.left + anchor.contentX * scaleRef.current
    const pointY =
      wrapRect.top - containerRect.top + anchor.contentY * scaleRef.current

    container.scrollLeft += pointX - anchor.mouseX
    container.scrollTop += pointY - anchor.mouseY
  }, [scale])

  const zoomIn = useCallback(() => {
    setZoom((z) =>
      Math.min(ZOOM_MAX / Math.max(fitScale, 0.01), +(z + ZOOM_STEP).toFixed(2)),
    )
  }, [fitScale])

  const zoomOut = useCallback(() => {
    setZoom((z) =>
      Math.max(ZOOM_MIN / Math.max(fitScale, 0.01), +(z - ZOOM_STEP).toFixed(2)),
    )
  }, [fitScale])

  const zoomReset = useCallback(() => {
    setZoom(1)
  }, [])

  useEffect(() => {
    const container = scrollRef.current
    if (!container) return

    function onWheel(event: WheelEvent) {
      if (!(event.ctrlKey || event.metaKey)) return
      event.preventDefault()

      const scroller = scrollRef.current
      const wrap = scaleWrapRef.current
      if (!scroller || !wrap) return

      const oldScale = scaleRef.current
      const fit = fitScaleRef.current
      const minZ = ZOOM_MIN / Math.max(fit, 0.01)
      const maxZ = ZOOM_MAX / Math.max(fit, 0.01)

      const direction = event.deltaY > 0 ? -1 : 1
      const intensity = Math.min(
        0.18,
        Math.max(0.04, Math.abs(event.deltaY) / 400),
      )
      const nextZoom = Math.min(
        maxZ,
        Math.max(minZ, +(zoomRef.current + direction * intensity).toFixed(3)),
      )
      if (Math.abs(nextZoom - zoomRef.current) < 0.0005) return

      const containerRect = scroller.getBoundingClientRect()
      const wrapRect = wrap.getBoundingClientRect()
      zoomAnchorRef.current = {
        contentX: (event.clientX - wrapRect.left) / oldScale,
        contentY: (event.clientY - wrapRect.top) / oldScale,
        mouseX: event.clientX - containerRect.left,
        mouseY: event.clientY - containerRect.top,
      }

      setZoom(nextZoom)
    }

    container.addEventListener('wheel', onWheel, { passive: false })
    return () => container.removeEventListener('wheel', onWheel)
  }, [])

  const zoomPercent = Math.round(scale * 100)

  return (
    <div className="preview-panel">
      <div className="preview-toolbar no-print">
        <div className="preview-toolbar-left">
          <div className="preview-zoom" title="也可 Ctrl / ⌘ + 滾輪縮放">
            <button
              type="button"
              className="preview-zoom-btn"
              onClick={zoomOut}
              disabled={scale <= ZOOM_MIN + 0.001}
              aria-label="縮小"
            >
              −
            </button>
            <button
              type="button"
              className="preview-zoom-pct"
              onClick={zoomReset}
              title="重設為適合整頁"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              className="preview-zoom-btn"
              onClick={zoomIn}
              disabled={scale >= ZOOM_MAX - 0.001}
              aria-label="放大"
            >
              +
            </button>
          </div>
        </div>
        <div className="preview-export-actions">
          <button type="button" className="btn-export" onClick={onResetSample}>
            恢復範例
          </button>
          <button type="button" className="btn-export" onClick={onExportWord}>
            匯出 Word
          </button>
          <button type="button" className="btn-export" onClick={onExportPdf}>
            匯出 PDF
          </button>
        </div>
      </div>

      <div className="preview-scroll" ref={scrollRef}>
        <div
          className="preview-scale-wrap"
          ref={scaleWrapRef}
          style={{
            width: stackSize.width ? stackSize.width * scale : undefined,
            height: stackSize.height ? stackSize.height * scale : undefined,
          }}
        >
          <div
            className="preview-stack"
            style={{
              transform: `scale(${scale})`,
              transformOrigin: 'top left',
            }}
            ref={stackRef}
          >
            <DocumentPages meta={meta} pages={pages} />
          </div>
        </div>
      </div>

      <div className="measure-host ann-measure" aria-hidden ref={measureRef} />
      <div className="header-measure-host" aria-hidden ref={headerMeasureRef}>
        <div className="ann-header">
          <div className="ann-title-block">
            <h1 className="ann-agency">{meta.agency || '（機關名稱）'}</h1>
            <span className="ann-doctype">{meta.docType || '公告'}</span>
          </div>
          <div className="ann-meta-lines">
            <div className="ann-meta-line">
              <span className="ann-meta-label">發文日期：</span>
              <span>{meta.date || ''}</span>
            </div>
            <div className="ann-meta-line">
              <span className="ann-meta-label">發文字號：</span>
              <span>{meta.docNumber || ''}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
