import { marked } from 'marked'
import type { DocumentMeta, ParsedDocument } from '../types'

marked.setOptions({
  gfm: true,
  breaks: false,
})

const META_KEYS: Record<string, keyof DocumentMeta> = {
  機關: 'agency',
  發文機關: 'agency',
  公司: 'agency',
  文別: 'docType',
  發文日期: 'date',
  發文字號: 'docNumber',
  受文者: 'recipient',
  署名: 'signer',
  簽署: 'signer',
}

const SECTION_ALIASES: Record<string, 'subject' | 'body'> = {
  主旨: 'subject',
  公告事項: 'body',
  說明: 'body',
}

function emptyMeta(): DocumentMeta {
  return {
    agency: '',
    docType: '公告',
    date: '',
    docNumber: '',
    recipient: '',
    signer: '',
  }
}

function normalizeHeading(text: string): string {
  return text.replace(/#+\s*$/, '').replace(/[：:]\s*$/, '').trim()
}

function renderFragment(markdown: string): string {
  const trimmed = markdown.trim()
  if (!trimmed) return ''
  return marked.parse(trimmed) as string
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function applyMetaLine(meta: DocumentMeta, line: string): boolean {
  const trimmed = line.trim()
  if (!trimmed || trimmed === '---') return trimmed === '---'

  const kv = /^([^：:\n]{1,24})[：:](.*)$/.exec(trimmed)
  if (!kv) return false
  const field = META_KEYS[kv[1].trim()]
  if (!field) return false
  meta[field] = kv[2].trim()
  return true
}

/**
 * Split markdown into header (frontmatter / leading 欄位：值) and body.
 */
function splitHeaderBody(markdown: string): { headerLines: string[]; bodyLines: string[] } {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let i = 0

  // Skip leading blank lines
  while (i < lines.length && !lines[i].trim()) i += 1

  // YAML-style --- … ---
  if (lines[i]?.trim() === '---') {
    i += 1
    const headerLines: string[] = []
    while (i < lines.length && lines[i].trim() !== '---') {
      headerLines.push(lines[i])
      i += 1
    }
    if (lines[i]?.trim() === '---') i += 1
    while (i < lines.length && !lines[i].trim()) i += 1
    return { headerLines, bodyLines: lines.slice(i) }
  }

  // Loose leading 欄位：值 until first heading / unknown line
  const headerLines: string[] = []
  while (i < lines.length) {
    const trimmed = lines[i].trim()
    if (!trimmed) {
      i += 1
      continue
    }
    if (/^#{1,3}\s+/.test(trimmed)) break
    const kv = /^([^：:\n]{1,24})[：:](.*)$/.exec(trimmed)
    if (kv && META_KEYS[kv[1].trim()]) {
      headerLines.push(lines[i])
      i += 1
      continue
    }
    break
  }
  return { headerLines, bodyLines: lines.slice(i) }
}

/**
 * Parse markdown header fields, then `# 主旨` / `## 公告事項`.
 */
export function parseDocument(markdown: string): ParsedDocument {
  const meta = emptyMeta()
  const { headerLines, bodyLines } = splitHeaderBody(markdown)

  for (const line of headerLines) {
    applyMetaLine(meta, line)
  }

  const buckets: Record<'subject' | 'body', string[]> = {
    subject: [],
    body: [],
  }
  let current: 'subject' | 'body' | null = null
  let foundSection = false
  const preamble: string[] = []

  for (const line of bodyLines) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line)
    if (match) {
      const name = normalizeHeading(match[2])
      const key = SECTION_ALIASES[name]
      if (key) {
        foundSection = true
        current = key
        continue
      }
    }
    if (current) buckets[current].push(line)
    else preamble.push(line)
  }

  if (!foundSection) {
    return {
      meta,
      subjectHtml: '',
      bodyHtml: renderFragment(bodyLines.join('\n')),
    }
  }

  if (preamble.some((l) => l.trim()) && !buckets.body.some((l) => l.trim())) {
    buckets.body = [...preamble, ...buckets.body]
  }

  return {
    meta,
    subjectHtml: renderFragment(buckets.subject.join('\n')),
    bodyHtml: renderFragment(buckets.body.join('\n')),
  }
}

/** Build body HTML as flat top-level blocks for height-based pagination. */
export function buildAnnouncementBodyHtml(doc: ParsedDocument): string {
  const { meta, subjectHtml, bodyHtml } = doc
  const parts: string[] = []

  parts.push(
    `<div class="ann-inline" data-doc-block="recipient">` +
      `<span class="ann-label">受文者：</span>` +
      `<span class="ann-value">${escapeHtml(meta.recipient || '')}</span>` +
      `</div>`,
  )

  parts.push(
    `<div class="ann-inline ann-subject" data-doc-block="subject">` +
      `<span class="ann-label">主旨：</span>` +
      `<span class="ann-value ann-prose">${subjectHtml || '<p></p>'}</span>` +
      `</div>`,
  )

  parts.push(`<div class="ann-label-line" data-doc-block="body-label">公告事項：</div>`)

  // Flatten body paragraphs so long content can flow across pages
  // without moving the whole ## section at once.
  const bodyBlocks = flattenProseBlocks(bodyHtml)
  if (bodyBlocks.length) {
    parts.push(...bodyBlocks)
  } else {
    parts.push(`<div class="ann-prose-block"><p></p></div>`)
  }

  if (meta.signer.trim()) {
    const { title, name } = splitSigner(meta.signer)
    parts.push(
      `<div class="ann-signer" data-doc-block="signer">` +
        (title
          ? `<span class="ann-signer-title">${escapeHtml(title)}</span>`
          : '') +
        `<span class="ann-signer-name">${escapeHtml(name)}</span>` +
        `</div>`,
    )
  }

  return parts.join('\n')
}

/** Turn marked HTML into separate top-level blocks for pagination. */
function flattenProseBlocks(html: string): string[] {
  const trimmed = html.trim()
  if (!trimmed) return []

  if (typeof document === 'undefined') {
    return [`<div class="ann-prose-block ann-prose">${trimmed}</div>`]
  }

  const wrap = document.createElement('div')
  wrap.innerHTML = trimmed
  const blocks: string[] = []

  for (const child of Array.from(wrap.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent?.trim()
      if (text) {
        blocks.push(
          `<div class="ann-prose-block ann-prose"><p>${escapeHtml(text)}</p></div>`,
        )
      }
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const el = child as HTMLElement
    blocks.push(`<div class="ann-prose-block ann-prose">${el.outerHTML}</div>`)
  }

  return blocks
}

/** 拆分職銜與人名；間距改由 CSS 控制，避免空白字元跳動 */
function splitSigner(signer: string): { title: string; name: string } {
  const trimmed = signer.trim().replace(/\s+/g, ' ')
  const known =
    /^(執行長|總經理|董事長|總裁|經理|負責人)\s*(.+)$/u.exec(trimmed)
  if (known) {
    return { title: known[1], name: known[2].trim() }
  }
  const bits = trimmed.split(' ')
  if (bits.length > 1) {
    return { title: bits[0], name: bits.slice(1).join(' ') }
  }
  return { title: '', name: trimmed }
}
