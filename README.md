# 專案管理系統

> React + Firebase Firestore 全端專案管理 APP，支援 WBS 工作分解、甘特圖動態顯示、工作時程、Excel 匯入與 PDF 列印。

## 功能特色

### 📋 WBS 工作分解表
- 可無限層級的階層式任務管理（WBS 碼自動產生）
- 點擊儲存格即可行內編輯（任務名稱、日期、負責人、完成度）
- 操作按鈕：**子+**（新增子任務）、**同+**（新增同層）、→ 縮排、← 取消縮排、↑↓ 排序、刪除

### 📊 甘特圖
- 左側固定任務清單 + 右側可橫向捲動時間軸
- 今日紅線、週末灰底、依等級色彩分層（4 色）
- 進度填滿顯示、縮放控制（12–80 px/天）

### 📅 工作時程
- 統計卡片（總任務 / 進行中 / 已完成 / 整體進度%）
- 負責人色碼圖例、依月份分組
- 狀態標籤（進行中 / 已完成 / 逾期 / 未開始）

### 📊 Excel 匯入
- 支援 `.xlsx` `.xls` `.csv`，拖曳或選擇上傳
- 自動偵測欄位（支援 14+ 種中英文別名）
- 依 WBS 碼（1、1.1、1.1.1）自動建立父子關係
- 追加 / 取代兩種匯入模式，含進度圈顯示
- 一鍵下載範例 .xlsx（含欄位說明工作表）

### 🖨 列印 / 匯出 PDF
- 紙張：A4、A3、Letter、Legal
- 方向：直印 / 橫印
- 內容：可個別勾選 WBS 表格 / 甘特圖 / 工作時程
- 甘特圖以 SVG 向量圖輸出，自動縮放至紙張寬度
- 透過瀏覽器列印對話框「另存為 PDF」即可匯出

### ☁️ Firebase 即時同步
- 使用 Firestore 即時監聽，所有變更立即同步
- 支援多個獨立專案管理

---

## 技術架構

| 技術 | 說明 |
|------|------|
| React 19 + Vite | 前端框架 |
| Tailwind CSS v4 | 樣式 |
| Firebase Firestore | 即時資料庫 |
| SheetJS (xlsx) | Excel 解析與產生 |
| Day.js | 日期處理 |

## 快速開始

```bash
# 安裝依賴
npm install

# 啟動開發伺服器
npm run dev
```

開啟 `http://localhost:5173`

## Firebase 設定

`src/firebase.js` 已預設連結到 Firebase 專案，如需更換請修改 `firebaseConfig`：

```js
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  ...
}
```

## 目錄結構

```
src/
├── components/
│   ├── GanttChart.jsx      # 甘特圖
│   ├── ImportModal.jsx     # Excel 匯入
│   ├── PrintModal.jsx      # 列印設定
│   ├── ProjectSidebar.jsx  # 專案列表側欄
│   ├── Schedule.jsx        # 工作時程
│   └── WBSTable.jsx        # WBS 工作分解表
├── hooks/
│   └── useFirestore.js     # Firebase CRUD hooks
├── utils/
│   ├── printTemplate.js    # 列印 HTML 產生器
│   └── wbs.js              # WBS 樹狀結構工具
├── firebase.js             # Firebase 設定
└── App.jsx                 # 主應用
```

## Excel 匯入格式

| 欄位 | 格式 | 說明 |
|------|------|------|
| WBS | `1` / `1.1` / `1.1.2` | 層級碼（可省略） |
| 任務名稱 | 文字 | 必填 |
| 開始日期 | `2026/05/01` | 支援多種格式 |
| 結束日期 | `2026/06/30` | 支援多種格式 |
| 工期(天) | 整數 | 可省略，自動計算 |
| 負責人 | 文字 | |
| 完成度 | `45` 或 `45%` | 0–100 |
