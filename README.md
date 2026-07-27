# Zeroflare Markdown 轉公文

將 Markdown 即時轉換為 A4 公文預覽。選擇範本後，於單一 Markdown 編輯區撰寫即可。

## 功能

- 範本下拉選單（目前：內部公告）
- 左右分欄：左側 Markdown，右側 A4 預覽
- 「匯出 PDF」／「匯出 Word」下載

## 內部公告 Markdown 格式

表頭欄位寫在 `---` header 內（對應先前的表單欄位），本文再用標題區分：

```markdown
---
發文機關：零曜科技有限公司
文別：公告
發文日期：中華民國115年7月20日
發文字號：零曜科技字第115072001號
受文者：零曜科技全體員工
署名：執行長 周詳
---

# 主旨

……

## 公告事項

一、……

二、……
```

發文字號格式為「零曜科技字第＋民國年月日＋兩碼編號＋號」，例如 `零曜科技字第115072001號`（115 年 07 月 20 日第 01 號）。

## 開始使用

```bash
npm install
npm run dev
```

## 建置

```bash
npm run build
npm run preview
```

## 線上版（GitHub Pages）

https://zeroflare.github.io/zeroflare-md2document/

倉庫設定：Settings → Pages → Source 選 **GitHub Actions**。
