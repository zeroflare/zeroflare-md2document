import type { DocumentMeta } from '../types'
import type { PageChunk } from '../lib/paginate'
import './DocumentPages.css'

interface DocumentPagesProps {
  meta: DocumentMeta
  pages: PageChunk[]
}

function BindingMarks() {
  return (
    <div className="ann-binding" aria-hidden>
      <span>裝</span>
      <span>訂</span>
      <span>線</span>
    </div>
  )
}

function AnnouncementHeader({ meta }: { meta: DocumentMeta }) {
  return (
    <header className="ann-header">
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
    </header>
  )
}

export function DocumentPages({ meta, pages }: DocumentPagesProps) {
  const list = pages.length > 0 ? pages : [{ html: '', pageNumber: 1 }]
  const total = list.length

  return (
    <>
      {list.map((page, index) => (
        <article key={page.pageNumber} className="a4-page document-page ann-page">
          <BindingMarks />
          <div className="ann-sheet">
            {index === 0 ? (
              <AnnouncementHeader meta={meta} />
            ) : (
              <div className="ann-continued">
                <span>
                  {meta.agency || '（機關名稱）'}
                  {meta.docType || '公告'}（續）
                </span>
              </div>
            )}
            <div
              className="ann-body"
              dangerouslySetInnerHTML={{
                __html:
                  page.html ||
                  '<p class="ann-placeholder">在左側輸入 Markdown 以產生公告內容。</p>',
              }}
            />
            <footer className="ann-page-footer">
              第{page.pageNumber}頁　共{total}頁
            </footer>
          </div>
        </article>
      ))}
    </>
  )
}
