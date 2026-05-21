import dayjs from 'dayjs'
import { getOrderedTasks, getProjectDateRange } from './wbs'

export function buildPrintHTML({ tasks, project, paperW, paperH, sections, showHeader, showPageNo }) {
  const ordered = getOrderedTasks(tasks)
  const range = tasks.filter(t => t.startDate && t.endDate).length > 0
    ? getProjectDateRange(tasks) : null

  const wbsHTML    = sections.wbs      ? genWBS(ordered)                       : ''
  const ganttHTML  = sections.gantt && range ? genGantt(ordered, range, paperW) : ''
  const schedHTML  = sections.schedule ? genSchedule(ordered, tasks)            : ''

  return `<!DOCTYPE html>
<html lang="zh-TW">
<head>
<meta charset="UTF-8">
<title>${esc(project?.name || '專案')} — 工作分解結構</title>
<style>
@page {
  size: ${paperW}mm ${paperH}mm;
  margin: 12mm 14mm 14mm 14mm;
  ${showPageNo ? `
  @bottom-right { content: "第 " counter(page) " 頁 / 共 " counter(pages) " 頁"; font-size: 9pt; color: #9CA3AF; }
  ` : ''}
}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:"Noto Sans TC","Microsoft JhengHei","PingFang TC",sans-serif;font-size:9.5pt;color:#1F2937;line-height:1.4}

.ph{display:flex;justify-content:space-between;align-items:flex-end;padding-bottom:8px;border-bottom:2.5px solid #1E3A5F;margin-bottom:14px}
.ph-left h1{font-size:15pt;font-weight:700;color:#1E3A5F;letter-spacing:.5px}
.ph-left p{font-size:8pt;color:#6B7280;margin-top:2px}
.ph-right{font-size:8pt;color:#6B7280;text-align:right;line-height:1.6}

.sec-title{font-size:11pt;font-weight:700;color:#1E3A5F;border-bottom:1.5px solid #BFDBFE;padding-bottom:4px;margin-bottom:10px}
.section{margin-bottom:18px;page-break-inside:avoid}
.break-before{page-break-before:always;padding-top:4mm}

/* WBS table */
.wbs-tbl{width:100%;border-collapse:collapse;font-size:8.5pt}
.wbs-tbl th{background:#1E3A5F;color:white;padding:5px 7px;text-align:left;font-weight:600;white-space:nowrap;font-size:8pt}
.wbs-tbl td{padding:4px 7px;border-bottom:1px solid #E5E7EB;vertical-align:middle}
.wbs-tbl tr:nth-child(even) td{background:#F8FAFC}
.lv1 td{background:#EFF6FF !important;font-weight:700}
.lv2 td{background:#F0FDF4 !important}
.pb{display:inline-block;background:#E5E7EB;border-radius:3px;height:7px;width:55px;vertical-align:middle;overflow:hidden}
.pf{height:7px;border-radius:3px}

/* Schedule */
.stat-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:14px}
.stat-card{border-radius:8px;padding:8px 10px;text-align:center}
.stat-card .v{font-size:16pt;font-weight:700;line-height:1}
.stat-card .l{font-size:7.5pt;margin-top:3px}
.sched-row{display:grid;grid-template-columns:50px 1fr 160px 80px 70px;gap:0;border-bottom:1px solid #F3F4F6;padding:3px 0;font-size:8pt}
.sched-hdr .sched-row{font-weight:600;border-bottom:1.5px solid #E5E7EB;font-size:7.5pt;color:#6B7280}
.month-title{font-size:9.5pt;font-weight:700;color:#1E3A5F;padding:5px 0 3px;margin-top:8px;border-bottom:1px solid #DBEAFE}
</style>
</head>
<body>

${showHeader ? `
<div class="ph">
  <div class="ph-left">
    <h1>${esc(project?.name || '專案管理')}</h1>
    <p>工作分解結構報表</p>
  </div>
  <div class="ph-right">
    <div>任務數量：<strong>${tasks.length}</strong> 個</div>
    <div>整體進度：<strong>${tasks.length > 0 ? Math.round(tasks.reduce((s,t)=>s+(t.progress||0),0)/tasks.length) : 0}%</strong></div>
    <div>列印日期：${dayjs().format('YYYY/MM/DD')}</div>
  </div>
</div>
` : ''}

${wbsHTML}
${ganttHTML}
${schedHTML}

</body>
</html>`
}

// ── WBS TABLE ────────────────────────────────────────────────────────────────
function genWBS(ordered) {
  const rows = ordered.map(t => {
    const p = t.progress || 0
    const lvlCls = t.level <= 2 ? `lv${t.level}` : ''
    const indent = (t.level - 1) * 14
    const dur = t.startDate && t.endDate
      ? dayjs(t.endDate).diff(dayjs(t.startDate), 'day') + 1 : '—'
    const barColor = p >= 100 ? '#059669' : '#3B82F6'
    return `<tr class="${lvlCls}">
      <td style="font-family:monospace;color:#9CA3AF;font-size:7.5pt">${esc(t.wbsCode)}</td>
      <td style="padding-left:${indent + 7}px">${t.level > 1 ? '<span style="color:#CBD5E1">└&nbsp;</span>' : ''}${esc(t.name)}</td>
      <td style="white-space:nowrap">${t.startDate || '—'}</td>
      <td style="white-space:nowrap">${t.endDate || '—'}</td>
      <td style="text-align:center">${dur}</td>
      <td>${esc(t.assignee || '—')}</td>
      <td style="white-space:nowrap">
        <span class="pb"><span class="pf" style="width:${p}%;background:${barColor}"></span></span>
        <span style="margin-left:4px;color:#6B7280">${p}%</span>
      </td>
    </tr>`
  }).join('')

  return `<div class="section">
  <div class="sec-title">📋 WBS 工作分解表</div>
  <table class="wbs-tbl">
    <thead><tr>
      <th style="width:56px">WBS</th>
      <th>任務名稱</th>
      <th style="width:78px">開始日期</th>
      <th style="width:78px">結束日期</th>
      <th style="width:56px;text-align:center">工期(天)</th>
      <th style="width:78px">負責人</th>
      <th style="width:80px">完成度</th>
    </tr></thead>
    <tbody>${rows}</tbody>
  </table>
</div>`
}

// ── GANTT (SVG) ───────────────────────────────────────────────────────────────
function genGantt(ordered, range, paperW) {
  const startDay = dayjs(range.start).startOf('month')
  const endDay   = dayjs(range.end).endOf('month')

  const days = []
  let cur = startDay
  while (!cur.isAfter(endDay)) { days.push(cur); cur = cur.add(1, 'day') }

  const LEFT_MM  = 58           // left panel width in mm
  const AVAIL_MM = paperW - 28 - LEFT_MM   // 28mm = total h-margins
  const PX_PER_DAY = Math.max(2.5, (AVAIL_MM * 3.78) / days.length)
  const LEFT_PX  = LEFT_MM * 3.78
  const ROW_H    = 16
  const HDR_H    = 34
  const TOTAL_W  = LEFT_PX + days.length * PX_PER_DAY
  const TOTAL_H  = HDR_H + ordered.length * ROW_H
  const COLORS   = ['','#2563EB','#059669','#D97706','#7C3AED','#DC2626']

  // months
  const months = []
  let pm = null
  days.forEach((d, i) => {
    const m = d.format('YYYY-MM')
    if (m !== pm) { months.push({ label: d.format('YYYY/MM'), idx: i, cnt: 0 }); pm = m }
    months[months.length - 1].cnt++
  })

  const todayOff = dayjs().diff(startDay, 'day')

  let s = `<svg width="${TOTAL_W}" height="${TOTAL_H}" xmlns="http://www.w3.org/2000/svg"
    style="font-family:'Noto Sans TC','Microsoft JhengHei',sans-serif;display:block;max-width:100%"
    viewBox="0 0 ${TOTAL_W} ${TOTAL_H}">`

  // left panel bg
  s += `<rect width="${LEFT_PX}" height="${TOTAL_H}" fill="#F8FAFC"/>`
  // header bg
  s += `<rect x="${LEFT_PX}" y="0" width="${days.length * PX_PER_DAY}" height="${HDR_H}" fill="#F1F5F9"/>`

  // month row
  months.forEach(m => {
    const x = LEFT_PX + m.idx * PX_PER_DAY
    const w = m.cnt * PX_PER_DAY
    s += `<rect x="${x}" y="0" width="${w}" height="17" fill="#1E3A5F" stroke="white" stroke-width=".4"/>`
    s += `<text x="${x + w/2}" y="12" text-anchor="middle" font-size="7.5" font-weight="bold" fill="white">${m.label}</text>`
  })

  // day row
  days.forEach((d, i) => {
    const x = LEFT_PX + i * PX_PER_DAY
    const isWE = d.day() === 0 || d.day() === 6
    const isTod = d.isSame(dayjs(), 'day')
    s += `<rect x="${x}" y="17" width="${PX_PER_DAY}" height="17" fill="${isTod ? '#FEE2E2' : isWE ? '#E2E8F0' : 'white'}" stroke="#E2E8F0" stroke-width=".3"/>`
    if (PX_PER_DAY >= 12) {
      s += `<text x="${x + PX_PER_DAY/2}" y="29" text-anchor="middle" font-size="6.5" fill="${isTod ? '#DC2626' : isWE ? '#94A3B8' : '#9CA3AF'}">${d.date()}</text>`
    } else if (d.date() === 1) {
      s += `<text x="${x + PX_PER_DAY/2}" y="29" text-anchor="middle" font-size="6" fill="#9CA3AF">${d.date()}</text>`
    }
  })

  // task rows
  ordered.forEach((task, ri) => {
    const y = HDR_H + ri * ROW_H
    const even = ri % 2 === 0
    const color = COLORS[Math.min(task.level, COLORS.length - 1)]

    // left cell
    s += `<rect x="0" y="${y}" width="${LEFT_PX}" height="${ROW_H}" fill="${even ? 'white' : '#F8FAFC'}" stroke="#E2E8F0" stroke-width=".3"/>`
    const tx = (task.level - 1) * 8 + 5
    s += `<text font-size="${task.level === 1 ? '7.5' : '7'}" font-weight="${task.level === 1 ? 'bold' : 'normal'}" fill="#374151" y="${y + ROW_H/2 + 2.5}">`
    s += `<tspan x="${tx}" fill="#94A3B8" font-family="monospace">${esc(task.wbsCode)}</tspan>`
    s += `<tspan dx="5">${esc(task.name.length > 14 ? task.name.slice(0,14)+'…' : task.name)}</tspan>`
    s += `</text>`

    // timeline cell
    s += `<rect x="${LEFT_PX}" y="${y}" width="${days.length * PX_PER_DAY}" height="${ROW_H}" fill="${even ? 'white' : '#F8FAFC'}" stroke="#E2E8F0" stroke-width=".3"/>`

    // weekend shading
    days.forEach((d, i) => {
      if (d.day() === 0 || d.day() === 6) {
        s += `<rect x="${LEFT_PX + i * PX_PER_DAY}" y="${y}" width="${PX_PER_DAY}" height="${ROW_H}" fill="rgba(226,232,240,.5)"/>`
      }
    })

    // bar
    if (task.startDate && task.endDate) {
      const bs = dayjs(task.startDate).diff(startDay, 'day')
      const be = dayjs(task.endDate).diff(startDay, 'day')
      const bx = LEFT_PX + bs * PX_PER_DAY
      const bw = Math.max(PX_PER_DAY, (be - bs + 1) * PX_PER_DAY)
      const by = y + 3
      const bh = ROW_H - 6
      const pct = task.progress || 0
      s += `<rect x="${bx}" y="${by}" width="${bw}" height="${bh}" rx="2" fill="${color}" opacity=".88"/>`
      if (pct > 0) s += `<rect x="${bx}" y="${by}" width="${bw * pct / 100}" height="${bh}" rx="2" fill="rgba(0,0,0,.22)"/>`
      if (bw > 28) {
        const label = esc(task.name.slice(0, Math.max(3, Math.floor(bw / 6))))
        s += `<text x="${bx + bw/2}" y="${by + bh/2 + 2.5}" text-anchor="middle" font-size="6.5" fill="white" font-weight="500">${label}</text>`
      }
    }
  })

  // today line
  if (todayOff >= 0 && todayOff <= days.length) {
    const tx = LEFT_PX + todayOff * PX_PER_DAY
    s += `<line x1="${tx}" y1="0" x2="${tx}" y2="${TOTAL_H}" stroke="#EF4444" stroke-width="1.2" stroke-dasharray="3,2" opacity=".6"/>`
  }

  s += `</svg>`

  return `<div class="section break-before">
  <div class="sec-title">📊 甘特圖</div>
  <div style="overflow:hidden;width:100%">${s}</div>
</div>`
}

// ── SCHEDULE SUMMARY ──────────────────────────────────────────────────────────
function genSchedule(ordered, tasks) {
  const total  = tasks.length
  const done   = tasks.filter(t => (t.progress||0) >= 100).length
  const active = tasks.filter(t => { const p=t.progress||0; return p>0&&p<100 }).length
  const late   = tasks.filter(t => t.endDate && dayjs().isAfter(dayjs(t.endDate)) && (t.progress||0)<100).length
  const avg    = total > 0 ? Math.round(tasks.reduce((s,t)=>s+(t.progress||0),0)/total) : 0

  const stats = `<div class="stat-grid">
    ${[
      ['總任務數', total,    '#EFF6FF','#1D4ED8','#DBEAFE'],
      ['進行中',   active,   '#ECFDF5','#065F46','#A7F3D0'],
      ['已完成',   `${done}/${total}`, '#F0FDF4','#15803D','#BBF7D0'],
      ['整體進度', `${avg}%`, late>0?'#FFF1F2':'#F5F3FF', late>0?'#BE123C':'#6D28D9', late>0?'#FECDD3':'#DDD6FE'],
    ].map(([l,v,bg,fg,border]) => `
      <div class="stat-card" style="background:${bg};border:1.5px solid ${border}">
        <div class="v" style="color:${fg}">${v}</div>
        <div class="l" style="color:${fg}">${l}${l==='整體進度'&&late>0?`<br><span style="font-size:6.5pt">⚠ ${late}項逾期</span>`:''}
        </div>
      </div>`).join('')}
  </div>`

  // assignee legend
  const assignees = [...new Set(tasks.map(t=>t.assignee).filter(Boolean))]
  const COLS = ['#2563EB','#059669','#D97706','#7C3AED','#DC2626','#0891B2']
  const aColors = Object.fromEntries(assignees.map((a,i)=>[a,COLS[i%COLS.length]]))

  const legend = assignees.length > 0
    ? `<div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:12px">
        ${assignees.map(a=>`<span style="background:${aColors[a]}22;color:${aColors[a]};border:1px solid ${aColors[a]}44;border-radius:999px;padding:2px 8px;font-size:7.5pt">${esc(a)}</span>`).join('')}
       </div>` : ''

  // tasks by month
  const byMonth = {}
  ordered.filter(t=>t.startDate).forEach(t => {
    const m = t.startDate.slice(0,7)
    ;(byMonth[m] = byMonth[m]||[]).push(t)
  })

  const monthsHTML = Object.entries(byMonth).sort().map(([m, mts]) => {
    const header = `<div class="month-title">${dayjs(m).format('YYYY 年 MM 月')} <span style="font-weight:400;color:#94A3B8;font-size:8pt">（${mts.length} 個任務）</span></div>`
    const hdr = `<div class="sched-hdr"><div class="sched-row"><span>WBS</span><span>任務名稱</span><span>日期區間</span><span>負責人</span><span style="text-align:right">狀態</span></div></div>`
    const rows = mts.map(t => {
      const p = t.progress||0
      const isLate = t.endDate && dayjs().isAfter(dayjs(t.endDate)) && p < 100
      const isDone = p >= 100
      const stColor = isDone ? '#059669' : isLate ? '#DC2626' : p>0 ? '#2563EB' : '#9CA3AF'
      const stLabel = isDone ? '✓ 完成' : isLate ? '⚠ 逾期' : p>0 ? '進行中' : '未開始'
      const aColor = aColors[t.assignee] || '#6B7280'
      return `<div class="sched-row" style="font-weight:${t.level===1?'700':'400'}">
        <span style="color:#94A3B8;font-family:monospace">${esc(t.wbsCode)}</span>
        <span style="padding-left:${(t.level-1)*10}px">${t.level>1?'└ ':''}${esc(t.name)}</span>
        <span style="color:#6B7280">${t.startDate||''}${t.endDate?' ~ '+t.endDate:''}</span>
        <span style="color:${aColor}">${esc(t.assignee||'—')}</span>
        <span style="text-align:right;color:${stColor}">${stLabel} <span style="color:#9CA3AF">${p}%</span></span>
      </div>`
    }).join('')
    return header + hdr + rows
  }).join('')

  return `<div class="section break-before">
  <div class="sec-title">📅 工作時程摘要</div>
  ${stats}
  ${legend}
  ${monthsHTML}
</div>`
}

// ── helpers ───────────────────────────────────────────────────────────────────
function esc(s) {
  return String(s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}
