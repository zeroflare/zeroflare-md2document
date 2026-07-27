import type { TemplateId } from '../types'

const STORAGE_KEY = 'zeroflare-md2document-draft'

export interface DraftData {
  templateId: TemplateId
  markdown: string
  savedAt: string
}

export function loadDraft(): DraftData | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const data = JSON.parse(raw) as Partial<DraftData>
    if (typeof data.markdown !== 'string') return null
    const templateId =
      data.templateId === 'internal-announcement'
        ? data.templateId
        : 'internal-announcement'
    return {
      templateId,
      markdown: data.markdown,
      savedAt: typeof data.savedAt === 'string' ? data.savedAt : '',
    }
  } catch {
    return null
  }
}

export function saveDraft(templateId: TemplateId, markdown: string): DraftData {
  const data: DraftData = {
    templateId,
    markdown,
    savedAt: new Date().toISOString(),
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
  return data
}
