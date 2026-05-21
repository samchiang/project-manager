import { useState } from 'react'
import dayjs from 'dayjs'
import { buildPrintHTML } from '../utils/printTemplate'

const PAPERS = [
  { id: 'a4',     label: 'A4',     sub: '210 × 297 mm', w: 210, h: 297 },
  { id: 'a3',     label: 'A3',     sub: '297 × 420 mm', w: 297, h: 420 },
  { id: 'letter', label: 'Letter', sub: '216 × 279 mm', w: 216, h: 279 },
  { id: 'legal',  label: 'Legal',  sub: '216 × 356 mm', w: 216, h: 356 },
]

const SECTIONS = [
  { id: 'wbs',      icon: '📋', label: 'WBS 工作分解表' },
  { id: 'gantt',    icon: '📊', label: '甘特圖' },
  { id: 'schedule', icon: '📅', label: '工作時程摘要' },
]

export default function PrintModal({ tasks, project, onClose }) {
  const [paperId, setPaperId]     = useState('a4')
  const [orient, setOrient]       = useState('landscape')
  const [secs, setSecs]           = useState({ wbs: true, gantt: true, schedule: true })
  const [showHeader, setHeader]   = useState(true)
  const [showPageNo, setPageNo]   = useState(true)
  const [printing, setPrinting]   = useState(false)

  const paper = PAPERS.find(p => p.id === paperId)
  const pw = orient === 'portrait' ? paper.w : paper.h
  const ph = orient === 'portrait' ? paper.h : paper.w
  const prevW = orient === 'portrait' ? paper.w : paper.h
  const prevH = orient === 'portrait' ? paper.h : paper.w

  const enabledCount = Object.values(secs).filter(Boolean).length

  const handlePrint = async () => {
    if (!enabledCount) return
    setPrinting(true)
    try {
      const html = buildPrintHTML({ tasks, project, paperW: pw, paperH: ph, sections: secs, showHeader, showPageNo })
      const win = window.open('', '_blank', `width=1000,height=750,left=100,top=80`)
      if (!win) { alert('請允許彈出視窗後再試一次'); return }
      win.document.write(html)
      win.document.close()
      win.focus()
      // Give fonts / SVG time to render before print dialog
      setTimeout(() => win.print(), 700)
    } finally {
      setPrinting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4"
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] flex flex-col">

        {/* ── Header ── */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-indigo-100 rounded-xl flex items-center justify-center text-xl select-none">🖨</div>
            <div>
              <h2 className="font-bold text-gray-800">列印 / 匯出 PDF</h2>
              <p className="text-xs text-gray-400">選擇紙張與內容後，列印對話框可另存 PDF</p>
            </div>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors">✕</button>
        </div>

        {/* ── Body ── */}
        <div className="flex-1 overflow-auto p-6">
          <div className="grid grid-cols-5 gap-6">

            {/* ─ Left settings (3 cols) ─ */}
            <div className="col-span-3 space-y-5">

              {/* Paper size */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">紙張尺寸</p>
                <div className="grid grid-cols-2 gap-2">
                  {PAPERS.map(p => (
                    <label
                      key={p.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                        paperId === p.id ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <input type="radio" name="paper" value={p.id} checked={paperId === p.id} onChange={() => setPaperId(p.id)} className="accent-indigo-600" />
                      <div>
                        <div className="text-sm font-semibold text-gray-700">{p.label}</div>
                        <div className="text-xs text-gray-400">{p.sub}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Orientation */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">列印方向</p>
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { val: 'portrait',  label: '直印', desc: '適合 WBS 表格' },
                    { val: 'landscape', label: '橫印', desc: '適合甘特圖（建議）' },
                  ].map(o => (
                    <label
                      key={o.val}
                      className={`flex items-start gap-3 px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                        orient === o.val ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <input type="radio" name="orient" value={o.val} checked={orient === o.val} onChange={() => setOrient(o.val)} className="accent-indigo-600 mt-0.5" />
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className={`inline-block border-2 border-gray-400 rounded-sm ${o.val === 'landscape' ? 'w-5 h-3.5' : 'w-3.5 h-5'}`} />
                          <span className="text-sm font-semibold text-gray-700">{o.label}</span>
                        </div>
                        <div className="text-xs text-gray-400 mt-0.5">{o.desc}</div>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              {/* Sections */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">列印內容</p>
                <div className="space-y-2">
                  {SECTIONS.map(s => (
                    <label
                      key={s.id}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 cursor-pointer transition-all ${
                        secs[s.id] ? 'border-indigo-500 bg-indigo-50' : 'border-gray-200 hover:border-gray-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={secs[s.id]}
                        onChange={() => setSecs(v => ({ ...v, [s.id]: !v[s.id] }))}
                        className="accent-indigo-600 w-4 h-4"
                      />
                      <span className="text-lg select-none">{s.icon}</span>
                      <span className="text-sm text-gray-700 font-medium">{s.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Options */}
              <div>
                <p className="text-sm font-semibold text-gray-700 mb-2">頁面選項</p>
                <div className="space-y-2">
                  {[
                    [showHeader, setHeader, '顯示頁首（專案名稱、日期、統計）'],
                    [showPageNo, setPageNo, '顯示頁碼（第 N 頁 / 共 N 頁）'],
                  ].map(([val, setter, label], i) => (
                    <label key={i} className="flex items-center gap-2.5 cursor-pointer">
                      <input type="checkbox" checked={val} onChange={() => setter(!val)} className="accent-indigo-600 w-4 h-4" />
                      <span className="text-sm text-gray-600">{label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* ─ Right: Preview (2 cols) ─ */}
            <div className="col-span-2">
              <p className="text-sm font-semibold text-gray-700 mb-2">預覽</p>

              {/* Paper preview thumbnail */}
              <div className="bg-gray-100 rounded-xl p-3 flex items-center justify-center" style={{ minHeight: 200 }}>
                <div
                  className="bg-white shadow-lg rounded relative overflow-hidden border border-gray-200"
                  style={{ width: '100%', maxWidth: 170, aspectRatio: `${prevW} / ${prevH}` }}
                >
                  {showHeader && (
                    <div className="bg-indigo-900 text-white px-1.5 py-1">
                      <div style={{ fontSize: '5.5px', fontWeight: 700 }}>{project?.name || '專案名稱'}</div>
                      <div style={{ fontSize: '4px', opacity: 0.75 }}>{dayjs().format('YYYY/MM/DD')}</div>
                    </div>
                  )}
                  <div className="p-1.5 space-y-1.5">
                    {secs.wbs && <PreviewBlock color="#DBEAFE" rows={4} label="WBS" />}
                    {secs.gantt && <PreviewGantt />}
                    {secs.schedule && <PreviewBlock color="#D1FAE5" rows={3} label="時程" />}
                  </div>
                  {showPageNo && (
                    <div className="absolute bottom-0 left-0 right-0 text-center pb-0.5" style={{ fontSize: '3.5px', color: '#9CA3AF' }}>
                      第 1 頁 / 共 1 頁
                    </div>
                  )}
                </div>
              </div>

              <p className="text-xs text-center text-gray-400 mt-2">
                {paper.label} · {orient === 'landscape' ? '橫印' : '直印'}
                <br />{pw} × {ph} mm
              </p>

              {/* Summary */}
              <div className="mt-3 bg-gray-50 rounded-xl p-3 space-y-1.5 text-xs">
                <Row label="任務數量" value={`${tasks.length} 個`} />
                <Row label="列印區塊" value={`${enabledCount} / 3 個`} />
                <Row
                  label="輸出方式"
                  value={<span className="text-indigo-600 font-medium">系統印表機 / PDF</span>}
                />
              </div>

              {tasks.length === 0 && (
                <p className="mt-3 text-xs text-amber-600 bg-amber-50 rounded-lg p-2 text-center">
                  ⚠ 目前尚無任務資料
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50 rounded-b-2xl">
          <p className="text-xs text-gray-400">
            💡 列印對話框中選「<strong>另存為 PDF</strong>」即可匯出 PDF 檔案
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 text-gray-600 border border-gray-300 rounded-lg hover:bg-gray-100 text-sm transition-colors">
              取消
            </button>
            <button
              onClick={handlePrint}
              disabled={printing || !enabledCount}
              className="px-5 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm font-medium transition-colors flex items-center gap-2 shadow-sm"
            >
              {printing
                ? <><span className="animate-spin">⟳</span> 準備中…</>
                : <>🖨 列印 / 另存 PDF</>
              }
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── Tiny preview sub-components ── */
function PreviewBlock({ color, rows, label }) {
  return (
    <div className="rounded border border-gray-200 overflow-hidden" style={{ padding: '3px' }}>
      <div style={{ fontSize: '4px', fontWeight: 700, color: '#374151', marginBottom: '2px' }}>{label}</div>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-0.5 mb-0.5" style={{ paddingLeft: i > 0 && i < 3 ? 4 : 0 }}>
          <div className="rounded-sm flex-shrink-0" style={{ width: 10, height: 2.5, background: color }} />
          <div className="rounded-sm flex-1" style={{ height: 2.5, background: '#F3F4F6' }} />
        </div>
      ))}
    </div>
  )
}

function PreviewGantt() {
  const COLORS = ['#3B82F6','#10B981','#F59E0B','#8B5CF6','#3B82F6']
  return (
    <div className="rounded border border-gray-200 overflow-hidden" style={{ padding: '3px' }}>
      <div style={{ fontSize: '4px', fontWeight: 700, color: '#374151', marginBottom: '2px' }}>甘特圖</div>
      {COLORS.map((c, i) => (
        <div key={i} className="flex items-center gap-0.5 mb-0.5">
          <div className="flex-shrink-0 rounded-sm" style={{ width: 12, height: 2.5, background: '#E5E7EB' }} />
          <div className="flex-1 relative" style={{ height: 2.5 }}>
            <div
              className="absolute rounded-sm"
              style={{ left: `${i * 8}%`, width: `${25 + i * 6}%`, height: '100%', background: c, opacity: 0.8 }}
            />
          </div>
        </div>
      ))}
    </div>
  )
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-gray-600">
      <span>{label}</span>
      <span className="font-medium text-gray-800">{value}</span>
    </div>
  )
}
