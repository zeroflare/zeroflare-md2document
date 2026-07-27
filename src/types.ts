/** 從 Markdown header 解析出的公文欄位 */
export interface DocumentMeta {
  /** 發文機關／公司 */
  agency: string
  /** 文別：函、令、公告… */
  docType: string
  date: string
  docNumber: string
  recipient: string
  signer: string
}

export type TemplateId = 'internal-announcement'

export interface TemplateDef {
  id: TemplateId
  label: string
  sampleMarkdown: string
}

export interface ParsedDocument {
  meta: DocumentMeta
  subjectHtml: string
  bodyHtml: string
}
