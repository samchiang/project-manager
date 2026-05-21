import { useMemo } from 'react'
import dayjs from 'dayjs'
import { getOrderedTasks } from '../utils/wbs'

const ASSIGNEE_PALETTE = [
  'bg-blue-100 text-blue-700 border-blue-200',
  'bg-green-100 text-green-700 border-green-200',
  'bg-purple-100 text-purple-700 border-purple-200',
  'bg-orange-100 text-orange-700 border-orange-200',
  'bg-pink-100 text-pink-700 border-pink-200',
  'bg-cyan-100 text-cyan-700 border-cyan-200',
  'bg-yellow-100 text-yellow-700 border-yellow-200',
]

function statusOf(task) {
  const pct = task.progress ?? 0
  if (pct >= 100) return 'done'
  if (pct === 0 && task.startDate && dayjs().isBefore(dayjs(task.startDate))) return 'pending'
  if (task.endDate && dayjs().isAfter(dayjs(task.endDate)) && pct < 100) return 'late'
  return 'active'
}

const STATUS_STYLE = {
  done:    { bar: 'bg-green-500', border: 'border-l-green-400', badge: 'bg-green-100 text-green-700' },
  late:    { bar: 'bg-red-500',   border: 'border-l-red-400',   badge: 'bg-red-100 text-red-700' },
  active:  { bar: 'bg-blue-500',  border: 'border-l-blue-400',  badge: 'bg-blue-100 text-blue-700' },
  pending: { bar: 'bg-gray-400',  border: 'border-l-gray-300',  badge: 'bg-gray-100 text-gray-600' },
}
const STATUS_LABEL = { done: '已完成', late: '逾期', active: '進行中', pending: '未開始' }

export default function Schedule({ tasks, loading }) {
  const ordered = useMemo(() => getOrderedTasks(tasks), [tasks])

  const assigneeColors = useMemo(() => {
    const names = [...new Set(tasks.map(t => t.assignee).filter(Boolean))]
    return Object.fromEntries(names.map((n, i) => [n, ASSIGNEE_PALETTE[i % ASSIGNEE_PALETTE.length]]))
  }, [tasks])

  const byMonth = useMemo(() => {
    const valid = ordered.filter(t => t.startDate)
    const map = {}
    valid.forEach(t => {
      const m = t.startDate.slice(0, 7)
      if (!map[m]) map[m] = []
      map[m].push(t)
    })
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  }, [ordered])

  const stats = useMemo(() => {
    const total = tasks.length
    const done = tasks.filter(t => (t.progress ?? 0) >= 100).length
    const active = tasks.filter(t => { const s = statusOf(t); return s === 'active' }).length
    const late = tasks.filter(t => statusOf(t) === 'late').length
    const avgPct = total > 0 ? Math.round(tasks.reduce((s, t) => s + (t.progress ?? 0), 0) / total) : 0
    return { total, done, active, late, avgPct }
  }, [tasks])

  if (loading) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      <div className="animate-pulse text-lg">載入中...</div>
    </div>
  )

  if (ordered.length === 0) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      <div className="text-center">
        <div className="text-5xl mb-3">📅</div>
        <p>請先在「WBS 工作分解」中新增任務</p>
      </div>
    </div>
  )

  return (
    <div className="h-full overflow-auto bg-gray-50">
      <div className="max-w-5xl mx-auto p-6">

        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-6">
          <StatCard label="總任務數" value={stats.total} sub="" color="blue" />
          <StatCard label="進行中" value={stats.active} sub="" color="yellow" />
          <StatCard label="已完成" value={stats.done} sub={`/ ${stats.total}`} color="green" />
          <StatCard label="整體進度" value={`${stats.avgPct}%`} sub={stats.late > 0 ? `${stats.late} 項逾期` : '進行順利'} color={stats.late > 0 ? 'red' : 'purple'} />
        </div>

        {/* Assignee legend */}
        {Object.keys(assigneeColors).length > 0 && (
          <div className="flex flex-wrap gap-2 mb-6 items-center">
            <span className="text-xs text-gray-500 font-medium mr-1">負責人：</span>
            {Object.entries(assigneeColors).map(([name, cls]) => (
              <span key={name} className={`px-3 py-1 rounded-full text-xs font-medium border ${cls}`}>{name}</span>
            ))}
          </div>
        )}

        {/* Month sections */}
        {byMonth.map(([month, monthTasks]) => (
          <div key={month} className="mb-8">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-1 h-6 bg-blue-500 rounded-full" />
              <h3 className="text-base font-bold text-gray-700">
                {dayjs(month).format('YYYY 年 MM 月')}
              </h3>
              <span className="text-sm text-gray-400">{monthTasks.length} 個任務</span>
            </div>

            <div className="space-y-2">
              {monthTasks.map(task => {
                const st = statusOf(task)
                const style = STATUS_STYLE[st]
                const pct = task.progress ?? 0
                const aColor = assigneeColors[task.assignee] || 'bg-gray-100 text-gray-600 border-gray-200'
                const dur = task.startDate && task.endDate
                  ? dayjs(task.endDate).diff(dayjs(task.startDate), 'day') + 1
                  : null

                return (
                  <div key={task.id} className={`bg-white rounded-lg p-4 shadow-sm border-l-4 ${style.border}`}>
                    <div className="flex items-start gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1 flex-wrap">
                          <span className="font-mono text-xs text-gray-400">{task.wbsCode}</span>
                          <h4 className="font-medium text-gray-800 text-sm">{task.name}</h4>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${style.badge}`}>
                            {STATUS_LABEL[st]}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-gray-500 mb-2 flex-wrap">
                          <span>
                            📅 {dayjs(task.startDate).format('MM/DD')}
                            {task.endDate ? ` — ${dayjs(task.endDate).format('MM/DD')}` : ''}
                          </span>
                          {dur && <span>⏱ {dur} 天</span>}
                          {task.assignee && (
                            <span className={`px-2 py-0.5 rounded-full border ${aColor}`}>
                              {task.assignee}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="flex-1 bg-gray-100 rounded-full h-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-all ${style.bar}`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <span className="text-xs text-gray-400 w-8 text-right flex-shrink-0">{pct}%</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function StatCard({ label, value, sub, color }) {
  const colors = {
    blue:   'bg-blue-50 border-blue-200 text-blue-700',
    yellow: 'bg-yellow-50 border-yellow-200 text-yellow-700',
    green:  'bg-green-50 border-green-200 text-green-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
    red:    'bg-red-50 border-red-200 text-red-700',
  }
  return (
    <div className={`rounded-xl p-4 border ${colors[color]}`}>
      <div className="text-2xl font-bold">{value}</div>
      <div className="text-sm mt-0.5 opacity-80">{label}</div>
      {sub && <div className="text-xs mt-0.5 opacity-60">{sub}</div>}
    </div>
  )
}
