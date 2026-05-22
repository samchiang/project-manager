import { useState, useCallback } from 'react'
import { db } from '../firebase'
import { doc, writeBatch, collection, addDoc } from 'firebase/firestore'
import { getOrderedTasks, calcDuration, today, addDays, formatDate } from '../utils/wbs'
import ImportModal from './ImportModal'

const LEVEL_COLORS = ['', 'bg-blue-50', 'bg-green-50', 'bg-amber-50', 'bg-purple-50', 'bg-red-50']
const LEVEL_BORDER = ['', 'border-l-blue-400', 'border-l-green-400', 'border-l-amber-400', 'border-l-purple-400', 'border-l-red-400']

export default function WBSTable({ projectId, tasks, loading, onAdd, onUpdate }) {
  const [editing, setEditing] = useState(null)
  const [showImport, setShowImport] = useState(false)

  const orderedTasks = getOrderedTasks(tasks)

  const startEdit = (taskId, field, value) =>
    setEditing({ taskId, field, value: value ?? '' })

  const saveEdit = async () => {
    if (!editing) return
    const { taskId, field, value } = editing
    const task = tasks.find(t => t.id === taskId)
    if (!task) { setEditing(null); return }

    const update = { [field]: field === 'progress' ? Number(value) : value }
    if (field === 'startDate' || field === 'endDate') {
      const s = field === 'startDate' ? value : task.startDate
      const e = field === 'endDate' ? value : task.endDate
      if (s && e && s <= e) update.duration = calcDuration(s, e)
    }
    await onUpdate(taskId, update)
    setEditing(null)
  }

  const cell = (taskId, field, value, type = 'text') => {
    const isEditing = editing?.taskId === taskId && editing?.field === field
    if (isEditing) {
      return (
        <input
          type={type}
          value={editing.value}
          autoFocus
          min={type === 'number' ? 0 : undefined}
          max={type === 'number' ? 100 : undefined}
          onChange={e => setEditing(p => ({ ...p, value: e.target.value }))}
          onBlur={saveEdit}
          onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null) }}
          className="w-full px-1 py-0.5 border border-blue-400 rounded outline-none text-sm bg-white"
        />
      )
    }
    return (
      <div
        onClick={() => startEdit(taskId, field, value)}
        className="px-1 py-0.5 cursor-pointer rounded hover:bg-blue-50 text-sm min-h-[24px] truncate"
      >
        {type === 'date' ? formatDate(value) : (value !== undefined && value !== '' ? value : <span className="text-gray-300">—</span>)}
      </div>
    )
  }

  const batchUpdate = async (ops) => {
    const batch = writeBatch(db)
    ops.forEach(({ id, data }) =>
      batch.update(doc(db, 'projects', projectId, 'tasks', id), data))
    await batch.commit()
  }

  const batchDelete = async (ids) => {
    const batch = writeBatch(db)
    ids.forEach(id => batch.delete(doc(db, 'projects', projectId, 'tasks', id)))
    await batch.commit()
  }

  const getDescendants = (taskId) => {
    const result = []
    const find = (id) => {
      tasks.filter(t => t.parentId === id).forEach(t => {
        result.push(t.id); find(t.id)
      })
    }
    find(taskId)
    return result
  }

  const addRootTask = async () => {
    const maxOrder = Math.max(-1, ...tasks.filter(t => !t.parentId).map(t => t.order ?? 0))
    await onAdd({ name: '新任務', parentId: null, order: maxOrder + 1, startDate: today(), endDate: addDays(today(), 6), duration: 7, assignee: '', progress: 0 })
  }

  const addChild = async (task) => {
    const children = tasks.filter(t => t.parentId === task.id)
    const maxOrder = children.length > 0 ? Math.max(...children.map(t => t.order ?? 0)) : -1
    await onAdd({ name: '新子任務', parentId: task.id, order: maxOrder + 1, startDate: task.startDate || today(), endDate: task.endDate || addDays(today(), 6), duration: task.duration || 7, assignee: task.assignee || '', progress: 0 })
  }

  const addSibling = async (task) => {
    const siblings = tasks.filter(t => t.parentId === task.parentId)
    const shifting = siblings.filter(t => (t.order ?? 0) > (task.order ?? 0))
    if (shifting.length > 0)
      await batchUpdate(shifting.map(t => ({ id: t.id, data: { order: (t.order ?? 0) + 1 } })))
    await onAdd({ name: '新任務', parentId: task.parentId, order: (task.order ?? 0) + 1, startDate: today(), endDate: addDays(today(), 6), duration: 7, assignee: task.assignee || '', progress: 0 })
  }

  const deleteTask = async (taskId) => {
    const ids = [taskId, ...getDescendants(taskId)]
    await batchDelete(ids)
  }

  const moveUp = async (task) => {
    const siblings = tasks.filter(t => t.parentId === task.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const idx = siblings.findIndex(t => t.id === task.id)
    if (idx <= 0) return
    const prev = siblings[idx - 1]
    await batchUpdate([
      { id: task.id, data: { order: prev.order ?? 0 } },
      { id: prev.id, data: { order: task.order ?? 0 } },
    ])
  }

  const moveDown = async (task) => {
    const siblings = tasks.filter(t => t.parentId === task.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const idx = siblings.findIndex(t => t.id === task.id)
    if (idx >= siblings.length - 1) return
    const next = siblings[idx + 1]
    await batchUpdate([
      { id: task.id, data: { order: next.order ?? 0 } },
      { id: next.id, data: { order: task.order ?? 0 } },
    ])
  }

  const indent = async (task) => {
    const siblings = tasks.filter(t => t.parentId === task.parentId).sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    const idx = siblings.findIndex(t => t.id === task.id)
    if (idx <= 0) return
    const newParent = siblings[idx - 1]
    const newSiblings = tasks.filter(t => t.parentId === newParent.id)
    const maxOrder = newSiblings.length > 0 ? Math.max(...newSiblings.map(t => t.order ?? 0)) : -1
    await onUpdate(task.id, { parentId: newParent.id, order: maxOrder + 1 })
  }

  const outdent = async (task) => {
    if (!task.parentId) return
    const parent = tasks.find(t => t.id === task.parentId)
    if (!parent) return
    const newSiblings = tasks.filter(t => t.parentId === parent.parentId)
    const shifting = newSiblings.filter(t => (t.order ?? 0) > (parent.order ?? 0))
    const ops = shifting.map(t => ({ id: t.id, data: { order: (t.order ?? 0) + 1 } }))
    ops.push({ id: task.id, data: { parentId: parent.parentId || null, order: (parent.order ?? 0) + 1 } })
    await batchUpdate(ops)
  }

  if (loading) return (
    <div className="flex items-center justify-center h-full text-gray-400">
      <div className="animate-pulse text-lg">載入中...</div>
    </div>
  )

  return (
    <div className="h-full flex flex-col bg-white">
      <div className="overflow-auto flex-1">
        <table className="w-full border-collapse text-sm min-w-[900px]">
          <thead className="sticky top-0 z-10">
            <tr className="bg-gray-100 border-b-2 border-gray-300">
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-20 border-r border-gray-200">WBS</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider border-r border-gray-200">任務名稱</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-28 border-r border-gray-200">開始日期</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-28 border-r border-gray-200">結束日期</th>
              <th className="px-3 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider w-16 border-r border-gray-200">工期(天)</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-28 border-r border-gray-200">負責人</th>
              <th className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 uppercase tracking-wider w-28 border-r border-gray-200">完成度</th>
              <th className="px-3 py-2.5 text-center text-xs font-semibold text-gray-500 uppercase tracking-wider w-44">操作</th>
            </tr>
          </thead>
          <tbody>
            {orderedTasks.length === 0 ? (
              <tr>
                <td colSpan={8} className="text-center py-16 text-gray-400">
                  <div className="text-5xl mb-3">📋</div>
                  <p>尚無任務，請點擊下方按鈕新增</p>
                </td>
              </tr>
            ) : orderedTasks.map((task) => {
              const raw = tasks.find(t => t.id === task.id)
              const indent_px = (task.level - 1) * 18
              const lvl = Math.min(task.level, 5)
              const progress = task.progress ?? 0
              return (
                <tr
                  key={task.id}
                  className={`group border-b border-gray-100 hover:bg-gray-50 transition-colors border-l-2 ${LEVEL_BORDER[lvl]}`}
                >
                  <td className="px-3 py-1.5 border-r border-gray-100">
                    <span className="font-mono text-xs text-gray-400">{task.wbsCode}</span>
                  </td>
                  <td className="py-1.5 border-r border-gray-100" style={{ minWidth: 200 }}>
                    <div style={{ paddingLeft: indent_px + 8 }} className="flex items-center gap-1">
                      {task.level > 1 && <span className="text-gray-300 text-xs flex-shrink-0">└</span>}
                      <div className="flex-1 min-w-0">
                        {cell(task.id, 'name', task.name)}
                      </div>
                    </div>
                  </td>
                  <td className="py-1.5 border-r border-gray-100">{cell(task.id, 'startDate', task.startDate, 'date')}</td>
                  <td className="py-1.5 border-r border-gray-100">{cell(task.id, 'endDate', task.endDate, 'date')}</td>
                  <td className="py-1.5 border-r border-gray-100 text-center text-gray-500 text-sm">
                    {task.startDate && task.endDate ? calcDuration(task.startDate, task.endDate) : '—'}
                  </td>
                  <td className="py-1.5 border-r border-gray-100">{cell(task.id, 'assignee', task.assignee)}</td>
                  <td className="py-1.5 px-3 border-r border-gray-100">
                    {editing?.taskId === task.id && editing?.field === 'progress' ? (
                      /* ── 編輯模式：input 不在可點擊的父 div 內，避免 ▲▼ 事件冒泡重置 ── */
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number"
                          min="0" max="100" step="5"
                          value={editing.value}
                          autoFocus
                          onChange={e => setEditing(p => ({
                            ...p,
                            value: Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          }))}
                          onBlur={saveEdit}
                          onKeyDown={e => { if (e.key === 'Enter') saveEdit(); if (e.key === 'Escape') setEditing(null) }}
                          className="w-16 px-1 py-0.5 border border-blue-400 rounded text-xs outline-none text-center"
                        />
                        <span className="text-xs text-gray-400 flex-shrink-0">%</span>
                      </div>
                    ) : (
                      /* ── 顯示模式：點擊才進入編輯 ── */
                      <div
                        className="flex items-center gap-2 cursor-pointer"
                        onClick={() => startEdit(task.id, 'progress', progress)}
                        title="點擊編輯完成度"
                      >
                        <div className="flex-1 bg-gray-200 rounded-full h-1.5">
                          <div
                            className={`h-1.5 rounded-full transition-all ${progress >= 100 ? 'bg-green-500' : 'bg-blue-500'}`}
                            style={{ width: `${progress}%` }}
                          />
                        </div>
                        <span className="text-xs text-gray-500 w-8 text-right flex-shrink-0 hover:text-blue-600">
                          {progress}%
                        </span>
                      </div>
                    )}
                  </td>
                  <td className="py-1.5 px-2">
                    <div className="flex gap-0.5 items-center opacity-0 group-hover:opacity-100 transition-opacity justify-center">
                      <Btn onClick={() => addChild(raw)} title="新增子任務" color="green">子+</Btn>
                      <Btn onClick={() => addSibling(raw)} title="新增同層任務" color="blue">同+</Btn>
                      <Btn onClick={() => indent(raw)} title="縮排（成為上方任務的子任務）" color="gray">→</Btn>
                      <Btn onClick={() => outdent(raw)} title="取消縮排" color="gray">←</Btn>
                      <Btn onClick={() => moveUp(raw)} title="上移" color="gray">↑</Btn>
                      <Btn onClick={() => moveDown(raw)} title="下移" color="gray">↓</Btn>
                      <Btn
                        onClick={() => {
                          if (window.confirm(`確定刪除「${task.name}」及其所有子任務？`))
                            deleteTask(task.id)
                        }}
                        title="刪除" color="red"
                      >✕</Btn>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <div className="border-t border-gray-200 px-4 py-3 bg-gray-50 flex items-center gap-3">
        <button
          onClick={addRootTask}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm font-medium transition-colors shadow-sm"
        >
          <span className="text-base leading-none">+</span>
          新增根任務
        </button>
        <button
          onClick={() => setShowImport(true)}
          className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium transition-colors shadow-sm"
        >
          <span>📊</span>
          匯入 Excel
        </button>
        <span className="text-xs text-gray-400 ml-auto">共 {tasks.length} 個任務｜點擊儲存格即可編輯</span>
      </div>

      {showImport && (
        <ImportModal
          existingCount={tasks.length}
          onClose={() => setShowImport(false)}
          onImport={handleImport}
        />
      )}
    </div>
  )

  async function handleImport(parsedTasks, mode, onProgress) {
    const tasksRef = collection(db, 'projects', projectId, 'tasks')

    // Replace mode: delete all existing tasks first
    if (mode === 'replace' && tasks.length > 0) {
      const delBatch = writeBatch(db)
      tasks.forEach(t => delBatch.delete(doc(db, 'projects', projectId, 'tasks', t.id)))
      await delBatch.commit()
    }

    // Offset for append mode (start order after existing root tasks)
    const rootOrderOffset = mode === 'append'
      ? Math.max(-1, ...tasks.filter(t => !t.parentId).map(t => t.order ?? 0)) + 1
      : 0

    // Sort: parents before children (by WBS depth, then alpha)
    const sorted = [...parsedTasks].sort((a, b) => {
      const la = (a.wbsCode || '').split('.').filter(Boolean).length
      const lb = (b.wbsCode || '').split('.').filter(Boolean).length
      if (la !== lb) return la - lb
      return (a.wbsCode || '').localeCompare(b.wbsCode || '')
    })

    // idMap: wbsCode → Firestore doc ID (built as we create tasks)
    const idMap = {}

    for (let i = 0; i < sorted.length; i++) {
      const t = sorted[i]
      const code = t.wbsCode?.trim()
      const parts = code ? code.split('.').filter(Boolean) : []

      let parentId = null
      let order = i + rootOrderOffset

      if (parts.length > 1) {
        const parentCode = parts.slice(0, -1).join('.')
        parentId = idMap[parentCode] ?? null
        order = Math.max(0, parseInt(parts[parts.length - 1], 10) - 1)
      } else if (parts.length === 1) {
        parentId = null
        order = Math.max(0, parseInt(parts[0], 10) - 1) + (mode === 'append' ? rootOrderOffset : 0)
      }

      const ref = await addDoc(tasksRef, {
        name: t.name,
        parentId,
        order,
        startDate: t.startDate || '',
        endDate: t.endDate || '',
        duration: t.duration || 0,
        assignee: t.assignee || '',
        progress: t.progress || 0,
      })

      if (code) idMap[code] = ref.id
      onProgress(Math.round(((i + 1) / sorted.length) * 100))
    }
  }
}

function Btn({ onClick, title, color, children }) {
  const colors = {
    green: 'text-green-600 hover:bg-green-50',
    blue: 'text-blue-600 hover:bg-blue-50',
    gray: 'text-gray-500 hover:bg-gray-100',
    red: 'text-red-500 hover:bg-red-50',
  }
  return (
    <button
      onClick={onClick}
      title={title}
      className={`px-1.5 py-0.5 rounded text-xs font-medium transition-colors ${colors[color]}`}
    >
      {children}
    </button>
  )
}
