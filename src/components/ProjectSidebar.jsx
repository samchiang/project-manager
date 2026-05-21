import { useState } from 'react'

export default function ProjectSidebar({ projects, loading, selectedId, onSelect, onAdd, onUpdate, onDelete }) {
  const [newName, setNewName] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [editingName, setEditingName] = useState('')

  const handleAdd = async () => {
    if (!newName.trim()) return
    const id = await onAdd(newName.trim())
    onSelect(id)
    setNewName('')
    setShowForm(false)
  }

  const startEdit = (e, project) => {
    e.stopPropagation()
    setEditingId(project.id)
    setEditingName(project.name)
  }

  const saveEdit = async () => {
    if (editingName.trim()) await onUpdate(editingId, { name: editingName.trim() })
    setEditingId(null)
  }

  return (
    <div className="w-60 bg-gray-900 text-white flex flex-col h-full flex-shrink-0">
      <div className="px-4 py-4 border-b border-gray-700 flex items-center gap-2">
        <div className="w-7 h-7 bg-blue-500 rounded-lg flex items-center justify-center font-bold text-sm">PM</div>
        <span className="font-semibold text-sm text-gray-100">專案管理系統</span>
      </div>

      <div className="px-3 py-2 text-xs text-gray-500 uppercase tracking-wider font-semibold">
        我的專案
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {loading ? (
          <div className="text-center py-4 text-gray-500 text-sm">載入中...</div>
        ) : projects.length === 0 ? (
          <div className="text-center py-8 text-gray-600 text-sm">尚無專案</div>
        ) : projects.map(project => (
          <div
            key={project.id}
            onClick={() => onSelect(project.id)}
            className={`group flex items-center justify-between rounded-lg px-3 py-2 my-0.5 cursor-pointer transition-colors text-sm ${
              selectedId === project.id
                ? 'bg-blue-600 text-white'
                : 'text-gray-400 hover:bg-gray-800 hover:text-gray-100'
            }`}
          >
            {editingId === project.id ? (
              <input
                value={editingName}
                onChange={e => setEditingName(e.target.value)}
                onBlur={saveEdit}
                onKeyDown={e => {
                  if (e.key === 'Enter') saveEdit()
                  if (e.key === 'Escape') setEditingId(null)
                }}
                onClick={e => e.stopPropagation()}
                autoFocus
                className="flex-1 bg-transparent outline-none border-b border-blue-400 text-white"
              />
            ) : (
              <>
                <span className="truncate flex-1">
                  <span className="mr-2 opacity-50">&#9632;</span>
                  {project.name}
                </span>
                <div className={`flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity ${selectedId === project.id ? 'opacity-100' : ''}`}>
                  <button
                    onClick={e => startEdit(e, project)}
                    className="p-0.5 hover:text-white text-gray-500 text-xs rounded"
                    title="重新命名"
                  >✏</button>
                  <button
                    onClick={e => {
                      e.stopPropagation()
                      if (window.confirm(`確定刪除專案「${project.name}」？`)) {
                        if (selectedId === project.id) onSelect(null)
                        onDelete(project.id)
                      }
                    }}
                    className="p-0.5 hover:text-red-400 text-gray-500 text-xs rounded"
                    title="刪除專案"
                  >✕</button>
                </div>
              </>
            )}
          </div>
        ))}
      </div>

      <div className="border-t border-gray-700 p-3">
        {showForm ? (
          <div className="flex gap-2">
            <input
              value={newName}
              onChange={e => setNewName(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') handleAdd()
                if (e.key === 'Escape') { setShowForm(false); setNewName('') }
              }}
              placeholder="輸入專案名稱..."
              autoFocus
              className="flex-1 bg-gray-800 text-white text-sm rounded px-2 py-1.5 outline-none border border-gray-600 focus:border-blue-400 placeholder-gray-600"
            />
            <button onClick={handleAdd} className="px-2 py-1.5 bg-blue-600 rounded text-sm hover:bg-blue-700 transition-colors">✓</button>
            <button onClick={() => { setShowForm(false); setNewName('') }} className="px-2 py-1.5 bg-gray-700 rounded text-sm hover:bg-gray-600 transition-colors">✕</button>
          </div>
        ) : (
          <button
            onClick={() => setShowForm(true)}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-500 hover:text-gray-100 hover:bg-gray-800 rounded-lg transition-colors"
          >
            <span className="text-lg leading-none">+</span>
            <span>新增專案</span>
          </button>
        )}
      </div>
    </div>
  )
}
