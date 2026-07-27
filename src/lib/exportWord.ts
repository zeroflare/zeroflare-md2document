import {
  AlignmentType,
  Document,
  Footer,
  Packer,
  PageNumber,
  Paragraph,
  TextRun,
  convertInchesToTwip,
} from 'docx'
import type { Tokens } from 'marked'
import { marked } from 'marked'
import { parseDocument } from './markdown'

const FONT = '標楷體'
const BLACK = '000000'

function textRun(
  text: string,
  opts: { bold?: boolean; size?: number; color?: string } = {},
): TextRun {
  return new TextRun({
    text,
    bold: opts.bold,
    size: opts.size ?? 28,
    font: FONT,
    color: opts.color ?? BLACK,
  })
}

function inlineRuns(tokens: Tokens.Generic[] | undefined, bold = false): TextRun[] {
  if (!tokens?.length) return [textRun('')]
  const out: TextRun[] = []
  for (const token of tokens) {
    switch (token.type) {
      case 'text':
        out.push(textRun((token as Tokens.Text).text, { bold }))
        break
      case 'strong':
        out.push(...inlineRuns((token as Tokens.Strong).tokens, true))
        break
      case 'em':
        out.push(textRun((token as Tokens.Em).text, { bold }))
        break
      case 'codespan':
        out.push(
          new TextRun({
            text: (token as Tokens.Codespan).text,
            bold,
            size: 22,
            font: 'Courier New',
            color: BLACK,
          }),
        )
        break
      case 'link':
        out.push(...inlineRuns((token as Tokens.Link).tokens, bold))
        break
      default: {
        const maybe = token as { text?: string }
        if (typeof maybe.text === 'string') out.push(textRun(maybe.text, { bold }))
        break
      }
    }
  }
  return out.length ? out : [textRun('')]
}

function listItemRuns(item: Tokens.ListItem): TextRun[] {
  const runs: TextRun[] = []
  for (const child of item.tokens) {
    if (child.type === 'paragraph') {
      runs.push(...inlineRuns((child as Tokens.Paragraph).tokens))
    } else if (child.type === 'text') {
      const t = child as Tokens.Text
      runs.push(...(t.tokens ? inlineRuns(t.tokens) : [textRun(t.text)]))
    }
  }
  return runs.length ? runs : [textRun(item.text)]
}

function sectionBlock(label: string, markdown: string): Paragraph[] {
  const trimmed = markdown.trim()
  if (!trimmed) {
    return [
      new Paragraph({
        spacing: { after: 120, line: 400 },
        children: [textRun(label)],
      }),
    ]
  }

  const tokens = marked.lexer(trimmed)
  const out: Paragraph[] = []
  let usedLabel = false

  for (const token of tokens) {
    if (token.type === 'paragraph') {
      const t = token as Tokens.Paragraph
      out.push(
        new Paragraph({
          spacing: { after: 100, line: 400 },
          children: usedLabel
            ? inlineRuns(t.tokens)
            : [textRun(label), ...inlineRuns(t.tokens)],
        }),
      )
      usedLabel = true
    } else if (token.type === 'list') {
      if (!usedLabel) {
        out.push(
          new Paragraph({
            spacing: { after: 80, line: 400 },
            children: [textRun(label)],
          }),
        )
        usedLabel = true
      }
      const t = token as Tokens.List
      t.items.forEach((item, index) => {
        out.push(
          new Paragraph({
            spacing: { after: 80, line: 400 },
            indent: { left: convertInchesToTwip(0.85) },
            children: [
              textRun(t.ordered ? `${index + 1}. ` : ''),
              ...listItemRuns(item),
            ],
          }),
        )
      })
    }
  }

  if (!usedLabel) {
    out.push(
      new Paragraph({
        spacing: { after: 120, line: 400 },
        children: [textRun(label)],
      }),
    )
  }
  return out
}

function extractRawSections(markdown: string): {
  subject: string
  body: string
} {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  let i = 0
  while (i < lines.length && !lines[i].trim()) i += 1

  if (lines[i]?.trim() === '---') {
    i += 1
    while (i < lines.length && lines[i].trim() !== '---') i += 1
    if (lines[i]?.trim() === '---') i += 1
  } else {
    while (i < lines.length) {
      const trimmed = lines[i].trim()
      if (!trimmed) {
        i += 1
        continue
      }
      if (/^#{1,3}\s+/.test(trimmed)) break
      if (/^([^：:\n]{1,24})[：:]/.test(trimmed)) {
        i += 1
        continue
      }
      break
    }
  }

  const rest = lines.slice(i)
  const aliases: Record<string, 'subject' | 'body'> = {
    主旨: 'subject',
    公告事項: 'body',
    說明: 'body',
  }
  const buckets = { subject: [] as string[], body: [] as string[] }
  let current: 'subject' | 'body' | null = null
  let found = false

  for (const line of rest) {
    const match = /^(#{1,3})\s+(.+)$/.exec(line)
    if (match) {
      const name = match[2]
        .replace(/#+\s*$/, '')
        .replace(/[：:]\s*$/, '')
        .trim()
      const key = aliases[name]
      if (key) {
        found = true
        current = key
        continue
      }
    }
    if (current) buckets[current].push(line)
  }

  if (!found) {
    return { subject: '', body: rest.join('\n').trim() }
  }
  return {
    subject: buckets.subject.join('\n').trim(),
    body: buckets.body.join('\n').trim(),
  }
}

function safeFileName(docNumber: string): string {
  const base = (docNumber || '公文')
    .replace(/\s+/g, '')
    .replace(/[\\/:*?"<>|]/g, '')
  return `${base || '公文'}.docx`
}

/* Word「一般」邊界：上下左右各 1 吋（2.54cm） */
const pageMargin = {
  top: convertInchesToTwip(1),
  bottom: convertInchesToTwip(1),
  left: convertInchesToTwip(1),
  right: convertInchesToTwip(1),
}

export async function exportWord(markdown: string): Promise<void> {
  const doc = parseDocument(markdown)
  const { meta } = doc
  const raw = extractRawSections(markdown)

  const children: Paragraph[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 80, after: 280, line: 360 },
      children: [
        textRun(`${meta.agency || '（機關名稱）'}`, { bold: true, size: 36 }),
        textRun(`　${meta.docType || '公告'}`, { bold: true, size: 36 }),
      ],
    }),
    new Paragraph({
      spacing: { after: 40, line: 400 },
      children: [textRun(`發文日期：${meta.date || ''}`, { size: 24 })],
    }),
    new Paragraph({
      spacing: { after: 160, line: 400 },
      children: [textRun(`發文字號：${meta.docNumber || ''}`, { size: 24 })],
    }),
  ]

  children.push(
    new Paragraph({
      spacing: { after: 120, line: 400 },
      children: [textRun(`受文者：${meta.recipient || ''}`, { size: 28 })],
    }),
    ...sectionBlock('主旨：', raw.subject),
    ...sectionBlock('公告事項：', raw.body),
  )

  children.push(
    new Paragraph({ spacing: { before: 400 }, children: [] }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 200, line: 400 },
      children: (() => {
        const raw = (meta.signer || '').trim().replace(/\s+/g, ' ')
        const known =
          /^(執行長|總經理|董事長|總裁|經理|負責人)\s*(.+)$/u.exec(raw)
        if (known) {
          return [
            textRun(known[1], { bold: true, size: 56, color: '1A3A8A' }),
            textRun('　', { bold: true, size: 56, color: '1A3A8A' }),
            textRun(known[2].trim(), { bold: true, size: 76, color: '1A3A8A' }),
          ]
        }
        const bits = raw.split(' ')
        if (bits.length > 1) {
          return [
            textRun(bits[0], { bold: true, size: 56, color: '1A3A8A' }),
            textRun('　', { bold: true, size: 56, color: '1A3A8A' }),
            textRun(bits.slice(1).join(' '), {
              bold: true,
              size: 76,
              color: '1A3A8A',
            }),
          ]
        }
        return [textRun(raw, { bold: true, size: 76, color: '1A3A8A' })]
      })(),
    }),
  )

  const wordDoc = new Document({
    styles: {
      default: {
        document: {
          run: { font: FONT, size: 28, color: BLACK },
          paragraph: { spacing: { line: 400 } },
        },
      },
    },
    sections: [
      {
        properties: { page: { margin: pageMargin } },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                children: [
                  textRun('第', { size: 22 }),
                  new TextRun({
                    children: [PageNumber.CURRENT],
                    font: FONT,
                    size: 22,
                    color: BLACK,
                  }),
                  textRun('頁　共', { size: 22 }),
                  new TextRun({
                    children: [PageNumber.TOTAL_PAGES],
                    font: FONT,
                    size: 22,
                    color: BLACK,
                  }),
                  textRun('頁', { size: 22 }),
                ],
              }),
            ],
          }),
        },
        children,
      },
    ],
  })

  const blob = await Packer.toBlob(wordDoc)
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = safeFileName(meta.docNumber)
  a.click()
  URL.revokeObjectURL(url)
}
