import { useState, useMemo } from 'react'
import dayjs from 'dayjs'
import { getOrderedTasks, getProjectDateRange } from '../utils/wbs'

const ROW_HEIGHT = 36
const HEADER_HEIGHT = 60
const LEFT_WIDTH = 340
const LEVEL_COLORS = ['', '#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444']

export default function GanttChart({ tasks, loading }) {
  const [pxPerDay, setPxPerDay] = useState(28)

  const ordered = useMemo(() => getOrderedTasks(tasks), [tasks])

  const range = useMemo(() => {
    if (ordered.length === 0) return null
    const r = getProjectDateRange(tasks)
    return {
      start: dayjs(r.start).startOf('month'),
      end: dayjs(r.end).endOf('month'),
    }
  }, [tasks, ordered.length])

  const days = useMemo(() => {
    if (!range) return []
    const result = []
    let cur = range.start
    while (cur.isBefore(range.end) || cur.isSame(range.end, 'day')) {
      result.push(cur)
      cur = cur.add(1, 'day')
    }
    return result
  }, [range])

  const months = useMemo(() => {
    if (!days.length) return []
    const map = {}
    days.forEach((d, i) => {
      const key = d.format('YYYY-MM')
      if (!map[key]) map[key] = { label: d.format('YYYY年MM月'), startIdx: i, count: 0 }
      map[key].count++
    })
    return Object.values(map)
  }, [days])

  const totalWidth = days.length * pxPerDay

  const getBar = (task) => {
    if (!task.startDate || !task.endDate || !days.length) return null
    const s = dayjs(task.startDate)
    const e = dayjs(task.endDate)
    const left = s.diff(days[0], 'day') * pxPerDay
    const width = (e.diff(s, 'day') + 1) * pxPerDay
    return { left, width: Math.max(pxPerDay, width) }
  }

  const todayLeft = useMemo(() => {
    if (!days.length) return null
    const off = dayjs().diff(days[0], 'day') * pxPerDay
    return off >= 0 && off <= totalWidth ? off : null
  }, [days, pxPerDay, totalWidth])

  if (loading) return <Loading />

  if (ordered.length === 0) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      <div className="text-center">
        <div className="text-5xl mb-3">📊</div>
        <p>請先在「WBS 工作分解」中新增任務</p>
      </div>
    </div>
  )

  return (
    <div className="h-full flex flex-col bg-white">
      {/* Toolbar */}
      <div className="flex items-center gap-3 px-4 py-2 border-b border-gray-200 bg-gray-50 flex-shrink-0">
        <span className="text-sm text-gray-600 font-medium">時間軸縮放：</span>
        <button onClick={() => setPxPerDay(p => Math.max(12, p - 4))} className="w-7 h-7 flex items-center justify-center bg-white border border-gray-300 rounded hover:bg-gray-50 text-gray-700 font-bold transition-colors">−</button>
        <span className="text-sm text-gray-500 w-20 text-center">{pxPerDay} px/天</span>
        <button onClick={() => setPxPerDay(p => Math.min(80, p + 4))} className="w-7 h-7 flex items-center justify-center bg-white border border-gray-300 rounded hover:bg-gray-50 text-gray-700 font-bold transition-colors">+</button>

        <div className="h-4 w-px bg-gray-300 mx-1" />
        <div className="flex items-center gap-3 text-xs text-gray-500">
          {[['等級1','#3B82F6'],['等級2','#10B981'],['等級3','#F59E0B'],['等級4','#8B5CF6']].map(([l,c]) => (
            <span key={l} className="flex items-center gap-1">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ background: c }} />
              {l}
            </span>
          ))}
          <span className="flex items-center gap-1">
            <span className="w-0.5 h-3 bg-red-500 inline-block" />今日
          </span>
        </div>
      </div>

      {/* Gantt body */}
      <div className="flex-1 overflow-auto">
        <div style={{ display: 'flex', minWidth: LEFT_WIDTH + totalWidth }}>

          {/* ─── Left: Task list (sticky) ─── */}
          <div
            style={{ width: LEFT_WIDTH, position: 'sticky', left: 0, zIndex: 20, background: 'white', flexShrink: 0, borderRight: '2px solid #e5e7eb' }}
          >
            {/* Left header */}
            <div
              style={{ height: HEADER_HEIGHT, position: 'sticky', top: 0, zIndex: 30, background: '#F9FAFB', borderBottom: '2px solid #e5e7eb' }}
              className="flex items-end px-3 pb-2"
            >
              <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">任務名稱</span>
            </div>

            {/* Task rows */}
            {ordered.map(task => (
              <div
                key={task.id}
                style={{ height: ROW_HEIGHT, paddingLeft: (task.level - 1) * 16 + 12 }}
                className="flex items-center gap-1.5 border-b border-gray-100 bg-white pr-2"
              >
                <span className="font-mono text-xs text-gray-400 flex-shrink-0" style={{ minWidth: 36 }}>
                  {task.wbsCode}
                </span>
                <span
                  className="text-sm text-gray-700 truncate"
                  style={{ fontWeight: task.level === 1 ? 600 : 400 }}
                  title={task.name}
                >
                  {task.name}
                </span>
              </div>
            ))}
          </div>

          {/* ─── Right: Timeline ─── */}
          <div style={{ minWidth: totalWidth, flex: 1 }}>
            {/* Timeline header */}
            <div style={{ height: HEADER_HEIGHT, position: 'sticky', top: 0, zIndex: 10, background: '#F9FAFB', borderBottom: '2px solid #e5e7eb' }}>
              {/* Month row */}
              <div style={{ display: 'flex', height: 30, borderBottom: '1px solid #e5e7eb' }}>
                {months.map(m => (
                  <div
                    key={m.label}
                    style={{ width: m.count * pxPerDay, flexShrink: 0 }}
                    className="text-xs text-gray-600 font-semibold flex items-center px-2 border-r border-gray-200 overflow-hidden"
                  >
                    {m.label}
                  </div>
                ))}
              </div>
              {/* Day row */}
              <div style={{ display: 'flex', height: 30 }}>
                {days.map((d, i) => {
                  const isWeekend = d.day() === 0 || d.day() === 6
                  const isToday = d.isSame(dayjs(), 'day')
                  return (
                    <div
                      key={i}
                      style={{ width: pxPerDay, flexShrink: 0 }}
                      className={`flex items-center justify-center text-xs border-r border-gray-200 flex-shrink-0 ${
                        isToday ? 'bg-red-100 text-red-600 font-bold' :
                        isWeekend ? 'bg-gray-100 text-gray-400' : 'text-gray-500'
                      }`}
                    >
                      {pxPerDay >= 18 ? d.date() : (d.date() === 1 ? d.date() : '')}
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Bars area */}
            <div style={{ position: 'relative', minHeight: ordered.length * ROW_HEIGHT }}>
              {/* Weekend shading */}
              {days.map((d, i) => (d.day() === 0 || d.day() === 6) && (
                <div
                  key={i}
                  style={{ position: 'absolute', top: 0, bottom: 0, left: i * pxPerDay, width: pxPerDay, background: 'rgba(243,244,246,0.8)', pointerEvents: 'none' }}
                />
              ))}

              {/* Today line */}
              {todayLeft !== null && (
                <div style={{ position: 'absolute', top: 0, bottom: 0, left: todayLeft, width: 2, background: 'rgba(239,68,68,0.7)', zIndex: 5, pointerEvents: 'none' }} />
              )}

              {/* Task bars */}
              {ordered.map((task, rowIdx) => {
                const bar = getBar(task)
                const color = LEVEL_COLORS[Math.min(task.level, LEVEL_COLORS.length - 1)]
                const pct = task.progress ?? 0
                return (
                  <div
                    key={task.id}
                    style={{ position: 'absolute', top: rowIdx * ROW_HEIGHT, left: 0, right: 0, height: ROW_HEIGHT }}
                    className="border-b border-gray-100"
                  >
                    {bar && (
                      <div
                        style={{
                          position: 'absolute',
                          left: bar.left,
                          width: bar.width,
                          top: 7,
                          height: 22,
                          background: color,
                          borderRadius: 4,
                          opacity: 0.85,
                          overflow: 'hidden',
                          cursor: 'default',
                        }}
                        title={`${task.name}\n${task.startDate} → ${task.endDate}\n完成度：${pct}%`}
                      >
                        {/* Progress overlay */}
                        <div style={{ position: 'absolute', top: 0, left: 0, height: '100%', width: `${pct}%`, background: 'rgba(0,0,0,0.25)' }} />
                        {/* Label */}
                        {bar.width > 36 && (
                          <span style={{
                            position: 'absolute', inset: 0,
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: 'white', fontSize: 11, fontWeight: 500, padding: '0 4px',
                            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
                          }}>
                            {bar.width > 80 ? task.name : `${pct}%`}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex items-center justify-center h-full text-gray-400">
      <div className="animate-pulse text-lg">載入中...</div>
    </div>
  )
}
