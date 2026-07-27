import type { TemplateId } from '../types'
import { TEMPLATES } from '../lib/templates'
import './EditorPanel.css'

interface EditorPanelProps {
  templateId: TemplateId
  markdown: string
  onTemplateChange: (id: TemplateId) => void
  onMarkdownChange: (value: string) => void
}

export function EditorPanel({
  templateId,
  markdown,
  onTemplateChange,
  onMarkdownChange,
}: EditorPanelProps) {
  return (
    <aside className="editor-panel no-print">
      <header className="editor-brand">
        <img
          className="editor-brand-mark"
          src={`${import.meta.env.BASE_URL}logo.svg`}
          alt=""
          width={36}
          height={36}
        />
        <div>
          <h1 className="editor-brand-name">Zeroflare Markdown 轉公文</h1>
        </div>
      </header>

      <section className="editor-section">
        <label className="editor-field">
          <span>範本</span>
          <select
            className="editor-select"
            value={templateId}
            onChange={(e) => onTemplateChange(e.target.value as TemplateId)}
          >
            {TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section className="editor-section editor-section-grow">
        <label className="editor-field editor-field-grow">
          <span>Markdown</span>
          <textarea
            className="editor-markdown"
            value={markdown}
            onChange={(e) => onMarkdownChange(e.target.value)}
            spellCheck={false}
            placeholder={
              '---\n發文機關：…\n文別：公告\n發文日期：…\n---\n\n# 主旨\n\n…\n\n## 公告事項\n\n一、…'
            }
          />
        </label>
      </section>
    </aside>
  )
}
