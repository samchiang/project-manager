import { useState, useCallback } from 'react'
import * as XLSX from 'xlsx'
import dayjs from 'dayjs'
import customParseFormat from 'dayjs/plugin/customParseFormat'
import { calcDuration } from '../utils/wbs'

dayjs.extend(customParseFormat)

// 欄位別名：用於自動偵測 Excel 欄位標題
const FIELD_ALIASES = {
  wbsCode:   ['wbs', 'wbs碼', 'wbs code', 'wbs編號', '編號', '項目編號', '工作編號', 'code'],
  name:      ['任務名稱', '工作項目', '工作名稱', '名稱', '任務', '工作', 'task', 'name', '項目名稱', '工作內容', '活動名稱'],
  startDate: ['開始日期', '開工日期', '起始日期', '開始', '起始', 'start', 'start date', '開始時間', '計劃開始'],
  endDate:   ['結束日期', '完工日期', '截止日期', '結束', '截止', 'end', 'end date', '完成日期', '計劃完成'],
  duration:  ['工期', '工期(天)', '天數', '工作天', '工期天數', '天', 'duration', 'days'],
  assignee:  ['負責人', '承辦人', '人員', '負責', '負責單位', '承辦', 'assignee', 'responsible', 'owner'],
  progress:  ['完成度', '進度', '進度%', '完成%', '完成率', '完成度%', 'progress', '進度百分比'],
}

function autoDetect(headers, field) {
  const aliases = FIELD_ALIASES[field] || []
  return headers.find(h =>
    aliases.some(a => h.toLowerCase().trim() === a.toLowerCase() ||
      h.toLowerCase().trim().includes(a.toLowerCase()))
  ) || ''
}

function parseExcelDate(value) {
  if (!value && value !== 0) return ''
  // Excel serial number
  if (typeof value === 'number') {
    const d = XLSX.SSF.parse_date_code(value)
    if (d) return `${d.y}-${String(d.m).padStart(2, '0')}-${String(d.d).padStart(2, '0')}`
  }
  if (value instanceof Date) return dayjs(value).format('YYYY-MM-DD')
  const s = String(value).trim()
  if (!s) return ''
  // Try multiple formats
  const fmts = ['YYYY/MM/DD', 'YYYY-MM-DD', 'MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY年MM月DD日', 'M/D/YYYY', 'YYYY/M/D']
  for (const f of fmts) {
    const d = dayjs(s, f, true)
    if (d.isValid()) return d.format('YYYY-MM-DD')
  }
  const d = dayjs(s)
  return d.isValid() ? d.format('YYYY-MM-DD') : ''
}

function parseProgress(val) {
  if (val === null || val === undefined || val === '') return 0
  const s = String(val).replace('%', '').trim()
  const n = parseFloat(s)
  if (isNaN(n)) return 0
  return n > 1 ? Math.min(100, Math.round(n)) : Math.min(100, Math.round(n * 100))
}

function colIdx(headers, colName) {
  return headers.indexOf(colName)
}

function getCell(row, headers, colName) {
  const i = colIdx(headers, colName)
  return i >= 0 ? row[i] : undefined
}

function processRow(row, headers, mapping) {
  const g = (field) => getCell(row, headers, mapping[field] || '')
  const startDate = parseExcelDate(g('startDate'))
  const endDate = parseExcelDate(g('endDate'))
  const rawDur = g('duration')
  const dur = rawDur ? parseInt(rawDur) || 0 : calcDuration(startDate, endDate)
  return {
    wbsCode: String(g('wbsCode') ?? '').trim(),
    name: String(g('name') ?? '').trim(),
    startDate,
    endDate,
    duration: dur,
    assignee: String(g('assignee') ?? '').trim(),
    progress: parseProgress(g('progress')),
  }
}

// ─────────────────────────────────────────────
export default function ImportModal({ onClose, onImport, existingCount }) {
  const [step, setStep] = useState('upload')
  const [fileName, setFileName] = useState('')
  const [headers, setHeaders] = useState([])
  const [rawRows, setRawRows] = useState([])
  const [mapping, setMapping] = useState({})
  const [importMode, setImportMode] = useState('append')
  const [error, setError] = useState('')
  const [progress, setProgress] = useState(0)

  const processFile = useCallback((file) => {
    if (!file) return
    setError('')
    setFileName(file.name)
    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const wb = XLSX.read(e.target.result, { type: 'array', cellDates: true })
        const ws = wb.Sheets[wb.SheetNames[0]]
        const data = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' })
        if (data.length < 2) { setError('檔案內容不足，至少需要標題列與一列資料'); return }
        const hdrs = data[0].map(h => String(h).trim())
        const rows = data.slice(1).filter(r => r.some(c => c !== ''))
        setHeaders(hdrs)
        setRawRows(rows)
        const detected = {}
        Object.keys(FIELD_ALIASES).forEach(f => { detected[f] = autoDetect(hdrs, f) })
        setMapping(detected)
        setStep('preview')
      } catch {
        setError('無法讀取檔案，請確認為有效的 Excel / CSV 格式')
      }
    }
    reader.readAsArrayBuffer(file)
  }, [])

  const previewRows = step === 'preview'
    ? rawRows.slice(0, 6)
        .map(r => processRow(r, headers, mapping))
        .filter(r => r.name)
    : []

  const handleConfirm = async () => {
    if (!mapping.name) { setError('請至少指定「任務名稱」欄位'); return }
    setStep('importing')
    setProgress(0)
    const tasks = rawRows
      .map(r => processRow(r, headers, mapping))
      .filter(t => t.name)
    await onImport(tasks, importMode, (p) => setProgress(p))
    onClose()
  }

  const downloadTemplate = () => {
    // ── Sheet 1: WBS 資料（完整範例含 3 層結構） ──
    const wbsRows = [
      ['WBS',   '任務名稱',     '開始日期',    '結束日期',    '工期(天)', '負責人',   '完成度'],
      ['1',     '規劃設計',     '2026/05/01', '2026/06/30',  61,  '陳建築師', 45],
      ['1.1',   '需求訪談',     '2026/05/01', '2026/05/10',  10,  '林工程師', 100],
      ['1.2',   '需求分析',     '2026/05/11', '2026/05/20',  10,  '林工程師', 100],
      ['1.3',   '初步設計',     '2026/05/21', '2026/06/10',  21,  '陳建築師', 60],
      ['1.3.1', '平面配置圖',   '2026/05/21', '2026/05/31',  11,  '陳建築師', 80],
      ['1.3.2', '立面設計圖',   '2026/06/01', '2026/06/10',  10,  '陳建築師', 40],
      ['1.4',   '詳細設計',     '2026/06/11', '2026/06/30',  20,  '陳建築師', 10],
      ['2',     '施工準備',     '2026/07/01', '2026/07/31',  31,  '王採購',   0],
      ['2.1',   '材料採購',     '2026/07/01', '2026/07/15',  15,  '王採購',   0],
      ['2.1.1', '結構材料',     '2026/07/01', '2026/07/08',   8,  '王採購',   0],
      ['2.1.2', '裝修材料',     '2026/07/09', '2026/07/15',   7,  '王採購',   0],
      ['2.2',   '場地整備',     '2026/07/16', '2026/07/31',  16,  '張工頭',   0],
      ['2.3',   '施工許可申請', '2026/07/01', '2026/07/20',  20,  '李行政',   0],
      ['3',     '施工執行',     '2026/08/01', '2026/11/30', 122,  '張工頭',   0],
      ['3.1',   '基礎工程',     '2026/08/01', '2026/08/31',  31,  '張工頭',   0],
      ['3.1.1', '地基開挖',     '2026/08/01', '2026/08/10',  10,  '張工頭',   0],
      ['3.1.2', '鋼筋綁紮',     '2026/08/11', '2026/08/20',  10,  '張工頭',   0],
      ['3.1.3', '混凝土澆置',   '2026/08/21', '2026/08/31',  11,  '張工頭',   0],
      ['3.2',   '主體結構',     '2026/09/01', '2026/10/31',  61,  '張工頭',   0],
      ['3.3',   '裝修工程',     '2026/11/01', '2026/11/30',  30,  '李室內',   0],
      ['4',     '系統安裝',     '2026/12/01', '2026/12/20',  20,  '黃機電',   0],
      ['4.1',   '水電配管',     '2026/12/01', '2026/12/10',  10,  '黃機電',   0],
      ['4.2',   '空調安裝',     '2026/12/11', '2026/12/20',  10,  '黃機電',   0],
      ['5',     '驗收移交',     '2026/12/21', '2026/12/31',  11,  '陳建築師', 0],
      ['5.1',   '竣工檢查',     '2026/12/21', '2026/12/25',   5,  '陳建築師', 0],
      ['5.2',   '文件移交',     '2026/12/26', '2026/12/31',   6,  '林工程師', 0],
    ]
    const ws1 = XLSX.utils.aoa_to_sheet(wbsRows)
    ws1['!cols'] = [
      { wch: 10 }, { wch: 18 }, { wch: 13 }, { wch: 13 },
      { wch: 10 }, { wch: 12 }, { wch: 10 },
    ]

    // ── Sheet 2: 欄位說明 ──
    const infoRows = [
      ['欄位說明', '', ''],
      ['欄位名稱', '格式說明', '範例'],
      ['WBS',       'WBS 層級碼（以小數點分層），可省略', '1 / 1.1 / 1.1.2'],
      ['任務名稱',   '工作項目名稱（必填）',               '基礎工程'],
      ['開始日期',   'YYYY/MM/DD 或 YYYY-MM-DD',           '2026/08/01'],
      ['結束日期',   'YYYY/MM/DD 或 YYYY-MM-DD',           '2026/08/31'],
      ['工期(天)',   '工作天數，可省略（自動計算）',         '31'],
      ['負責人',     '承辦人或單位',                        '張工頭'],
      ['完成度',     '0–100 整數，或百分比格式',             '45 或 45%'],
      ['', '', ''],
      ['注意事項', '', ''],
      ['1. WBS 碼決定父子關係，父層碼須排在子層碼之前', '', ''],
      ['2. 匯入可選「追加」（保留現有）或「取代」（清空後匯入）', '', ''],
      ['3. 欄位名稱支援中英文多種別名（如「承辦人」=「負責人」）', '', ''],
      ['4. 支援最深 5 層 WBS（如 1.2.3.4.5）', '', ''],
    ]
    const ws2 = XLSX.utils.aoa_to_sheet(infoRows)
    ws2['!cols'] = [{ wch: 16 }, { wch: 50 }, { wch: 20 }]

    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws1, 'WBS工作分解')
    XLSX.utils.book_append_sheet(wb, ws2, '欄位說明')
    XLSX.writeFile(wb, 'WBS工作分解_範例.xlsx')
  }

  const FIELDS = [
    { key: 'name',      label: '任務名稱', required: true },
    { key: 'wbsCode',   label: 'WBS 碼' },
    { key: 'startDate', label: '開始日期' },
    { key: 'endDate',   label: '結束日期' },
    { key: 'duration',  label: '工期(天)' },
    { key: 'assignee',  label: '負責人' },
    { key: 'progress',  label: '完成度%' },
  ]

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-green-100 rounded-xl flex items-center justify-center text-xl">📊</div>
            <div>
              <h2 className="font-bold text-gray-800">匯入 Excel / CSV</h2>
              <p className="text-xs text-gray-400">支援 .xlsx .xls .csv</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">✕</button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto p-6">

          {/* ── STEP 1: Upload ── */}
          {step === 'upload' && (
            <div className="space-y-5">
              <DropZone onFile={processFile} />
              {error && <ErrorMsg msg={error} />}
              <div className="bg-blue-50 rounded-xl p-4 text-sm">
                <div className="flex items-center justify-between mb-2">
                  <span className="font-semibold text-blue-800">📋 建議欄位格式</span>
                  <button onClick={downloadTemplate} className="text-xs text-blue-600 hover:text-blue-800 underline font-medium">⬇ 下載範例 .xlsx（26筆/3層）</button>
                </div>
                <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-blue-700">
                  {[['WBS','層級碼（1、1.1、1.1.1）'],['任務名稱','工作項目（必填）'],
                    ['開始日期','格式：2026/05/01'],['結束日期','格式：2026/06/30'],
                    ['負責人','承辦人員'],['完成度','0–100（或百分比）']].map(([k,v])=>(
                    <div key={k} className="flex gap-1.5 items-center">
                      <code className="bg-blue-100 text-blue-800 px-1.5 py-0.5 rounded font-mono">{k}</code>
                      <span className="text-blue-600">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── STEP 2: Preview + Mapping ── */}
          {step === 'preview' && (
            <div className="space-y-5">
              <div className="flex items-center gap-2 text-sm bg-gray-50 rounded-lg px-3 py-2">
                <span className="text-green-600">✓</span>
                <span className="font-medium text-gray-700">{fileName}</span>
                <span className="text-gray-400">·</span>
                <span className="text-gray-500">共 <b>{rawRows.length}</b> 筆資料</span>
                <button onClick={() => setStep('upload')} className="ml-auto text-xs text-blue-500 hover:text-blue-700">重新選擇</button>
              </div>

              {/* Column mapping */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-2">欄位對應</h3>
                <div className="grid grid-cols-2 gap-2">
                  {FIELDS.map(({ key, label, required }) => (
                    <div key={key} className="flex items-center gap-2">
                      <label className="text-xs text-gray-500 w-20 flex-shrink-0 text-right">
                        {label}{required && <span className="text-red-400">*</span>}
                      </label>
                      <select
                        value={mapping[key] || ''}
                        onChange={e => setMapping(m => ({ ...m, [key]: e.target.value }))}
                        className={`flex-1 text-xs border rounded-lg px-2 py-1.5 outline-none transition-colors ${
                          mapping[key] ? 'border-green-400 bg-green-50 text-green-800' : 'border-gray-300 text-gray-600'
                        }`}
                      >
                        <option value="">— 略過 —</option>
                        {headers.map(h => <option key={h} value={h}>{h}</option>)}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Data preview */}
              {previewRows.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">資料預覽</h3>
                  <div className="overflow-auto border border-gray-200 rounded-xl text-xs">
                    <table className="w-full min-w-[580px]">
                      <thead className="bg-gray-50 border-b border-gray-200">
                        <tr>
                          {['WBS','任務名稱','開始日期','結束日期','工期','負責人','完成度'].map(h=>(
                            <th key={h} className="px-3 py-2 text-left text-gray-500 font-medium whitespace-nowrap">{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {previewRows.map((r, i) => (
                          <tr key={i} className="border-b border-gray-100 last:border-0 hover:bg-gray-50">
                            <td className="px-3 py-1.5 font-mono text-gray-400">{r.wbsCode || '—'}</td>
                            <td className="px-3 py-1.5 font-medium text-gray-800">{r.name}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.startDate || '—'}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.endDate || '—'}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.duration || '—'}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.assignee || '—'}</td>
                            <td className="px-3 py-1.5 text-gray-600">{r.progress}%</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {rawRows.length > 6 && (
                    <p className="text-xs text-gray-400 mt-1 text-right">顯示前 6 筆，共 {rawRows.length} 筆</p>
                  )}
                </div>
              )}

              {/* Import mode */}
              {existingCount > 0 && (
                <div>
                  <h3 className="text-sm font-semibold text-gray-700 mb-2">匯入方式</h3>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { val: 'append', icon: '➕', title: '追加', desc: `保留現有 ${existingCount} 個任務，新增於後面` },
                      { val: 'replace', icon: '🔄', title: '取代', desc: `刪除現有 ${existingCount} 個任務後重新匯入`, warn: true },
                    ].map(({ val, icon, title, desc, warn }) => (
                      <label key={val} className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        importMode === val
                          ? warn ? 'border-red-400 bg-red-50' : 'border-blue-400 bg-blue-50'
                          : 'border-gray-200 hover:border-gray-300'
                      }`}>
                        <input type="radio" name="imode" value={val} checked={importMode === val} onChange={() => setImportMode(val)} className="mt-0.5" />
                        <div>
                          <div className="text-sm font-semibold text-gray-700">{icon} {title}</div>
                          <div className={`text-xs mt-0.5 ${warn && importMode === val ? 'text-red-500' : 'text-gray-400'}`}>{desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {error && <ErrorMsg msg={error} />}
            </div>
          )}

          {/* ── STEP 3: Importing ── */}
          {step === 'importing' && (
            <div className="flex flex-col items-center justify-center py-16 gap-4">
              <div className="relative">
                <div className="w-16 h-16 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-sm font-bold text-blue-600">{progress}%</div>
              </div>
              <p className="text-gray-600 font-medium">匯入中，請稍候…</p>
              <p className="text-sm text-gray-400">正在寫入 Firebase</p>
            </div>
          )}
        </div>

        {/* Footer */}
        {step !== 'importing' && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
            {step === 'upload' ? (
              <p className="text-xs text-gray-400">WBS 碼用於自動建立階層結構</p>
            ) : (
              <p className="text-xs text-gray-400">✓ 自動依 WBS 碼建立父子關係</p>
            )}
            <div className="flex gap-2">
              <button onClick={onClose} className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-100 text-sm transition-colors">取消</button>
              {step === 'upload' && (
                <label className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm cursor-pointer transition-colors">
                  選擇檔案
                  <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => processFile(e.target.files?.[0])} />
                </label>
              )}
              {step === 'preview' && (
                <button onClick={handleConfirm} className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm transition-colors flex items-center gap-2 font-medium">
                  確認匯入
                  <span className="bg-blue-500 rounded px-1.5 py-0.5 text-xs">{rawRows.length} 筆</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function DropZone({ onFile }) {
  const [drag, setDrag] = useState(false)
  return (
    <div
      onDragOver={e => { e.preventDefault(); setDrag(true) }}
      onDragLeave={() => setDrag(false)}
      onDrop={e => { e.preventDefault(); setDrag(false); onFile(e.dataTransfer.files?.[0]) }}
      className={`border-2 border-dashed rounded-2xl p-12 text-center cursor-pointer transition-all ${
        drag ? 'border-blue-400 bg-blue-50 scale-[1.01]' : 'border-gray-300 hover:border-blue-300 hover:bg-gray-50'
      }`}
    >
      <div className="text-5xl mb-3 select-none">📂</div>
      <p className="text-base font-semibold text-gray-700 mb-1">拖曳 Excel 檔案至此</p>
      <p className="text-sm text-gray-400 mb-5">或</p>
      <label className="px-5 py-2.5 bg-blue-600 text-white rounded-xl cursor-pointer hover:bg-blue-700 text-sm font-medium transition-colors shadow-sm">
        瀏覽並選擇檔案
        <input type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => onFile(e.target.files?.[0])} />
      </label>
      <p className="text-xs text-gray-400 mt-4">支援 .xlsx .xls .csv 格式</p>
    </div>
  )
}

function ErrorMsg({ msg }) {
  return (
    <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-xl">
      <span className="flex-shrink-0 mt-0.5">⚠️</span>
      <span>{msg}</span>
    </div>
  )
}
