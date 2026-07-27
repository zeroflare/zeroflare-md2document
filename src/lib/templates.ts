import type { TemplateDef, TemplateId } from '../types'

function todayRoc(): string {
  const d = new Date()
  const roc = d.getFullYear() - 1911
  return `中華民國${roc}年${d.getMonth() + 1}月${d.getDate()}日`
}

/** 公文字號數字：民國年月日（YYMMDD）＋兩碼編號，例如 115072001 */
function todayDocSerial(seq = 1): string {
  const d = new Date()
  const roc = d.getFullYear() - 1911
  const mm = String(d.getMonth() + 1).padStart(2, '0')
  const dd = String(d.getDate()).padStart(2, '0')
  const nn = String(Math.max(0, Math.min(99, seq))).padStart(2, '0')
  return `${roc}${mm}${dd}${nn}`
}

/** 例如：零曜科技字第115072001號 */
function todayDocNumber(prefix = '零曜科技', seq = 1): string {
  return `${prefix}字第${todayDocSerial(seq)}號`
}

const INTERNAL_ANNOUNCEMENT_SAMPLE = `---
發文機關：零曜科技有限公司
文別：公告
發文日期：${todayRoc()}
發文字號：${todayDocNumber('零曜科技', 1)}
受文者：零曜科技全體員工
署名：執行長 周詳
---

# 主旨

有關核發本年度績效獎勵金乙案。

## 公告事項

一、為鼓勵同仁積極任事、提升整體營運績效，本公司訂於本年度核發績效獎勵金，以表彰表現優異之同仁。

二、獲獎名單及獎勵金額詳如附件，請各單位主管協助轉知所屬同仁，並依人事單位通知時程完成相關作業。特此公告。
`

export const TEMPLATES: TemplateDef[] = [
  {
    id: 'internal-announcement',
    label: '內部公告',
    sampleMarkdown: INTERNAL_ANNOUNCEMENT_SAMPLE,
  },
]

export function getTemplate(id: TemplateId): TemplateDef {
  return TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0]
}

export const DEFAULT_TEMPLATE_ID: TemplateId = 'internal-announcement'
