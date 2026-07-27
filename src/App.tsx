import { useCallback, useEffect, useState } from 'react'
import type { TemplateId } from './types'
import { exportWord } from './lib/exportWord'
import { parseDocument } from './lib/markdown'
import { loadDraft, saveDraft } from './lib/draftStorage'
import {
  DEFAULT_TEMPLATE_ID,
  getTemplate,
} from './lib/templates'
import { EditorPanel } from './components/EditorPanel'
import { PreviewPanel } from './components/PreviewPanel'
import './App.css'

function exportBaseName(markdown: string): string {
  const { meta } = parseDocument(markdown)
  const base = (meta.docNumber || '公文')
    .replace(/\s+/g, '')
    .replace(/[\\/:*?"<>|]/g, '')
  return base || '公文'
}

function getInitialState(): { templateId: TemplateId; markdown: string } {
  const draft = loadDraft()
  if (draft) {
    return { templateId: draft.templateId, markdown: draft.markdown }
  }
  const t = getTemplate(DEFAULT_TEMPLATE_ID)
  return { templateId: t.id, markdown: t.sampleMarkdown }
}

export default function App() {
  const initial = getInitialState()
  const [templateId, setTemplateId] = useState<TemplateId>(initial.templateId)
  const [markdown, setMarkdown] = useState(initial.markdown)

  useEffect(() => {
    const id = window.setTimeout(() => {
      saveDraft(templateId, markdown)
    }, 250)
    return () => window.clearTimeout(id)
  }, [templateId, markdown])

  const handleTemplateChange = useCallback((id: TemplateId) => {
    const t = getTemplate(id)
    setTemplateId(id)
    setMarkdown(t.sampleMarkdown)
  }, [])

  const handleExportPdf = useCallback(() => {
    const prevTitle = document.title
    document.title = exportBaseName(markdown)
    window.print()
    window.setTimeout(() => {
      document.title = prevTitle
    }, 500)
  }, [markdown])

  const handleExportWord = useCallback(async () => {
    await exportWord(markdown)
  }, [markdown])

  const handleResetSample = useCallback(() => {
    setMarkdown(getTemplate(templateId).sampleMarkdown)
  }, [templateId])

  return (
    <div className="app-shell">
      <EditorPanel
        templateId={templateId}
        markdown={markdown}
        onTemplateChange={handleTemplateChange}
        onMarkdownChange={setMarkdown}
      />
      <PreviewPanel
        markdown={markdown}
        onExportPdf={handleExportPdf}
        onExportWord={handleExportWord}
        onResetSample={handleResetSample}
      />
    </div>
  )
}
