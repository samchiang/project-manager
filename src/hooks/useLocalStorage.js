import { useState, useEffect, useCallback } from 'react'

const PROJECTS_KEY = 'pm_projects'
const tasksKey = (projectId) => `pm_tasks_${projectId}`

/* ── helpers ── */
function loadJSON(key, fallback = []) {
  try {
    const raw = localStorage.getItem(key)
    return raw ? JSON.parse(raw) : fallback
  } catch {
    return fallback
  }
}

function saveJSON(key, data) {
  localStorage.setItem(key, JSON.stringify(data))
}

/* ── Projects ── */
export function useProjects() {
  const [projects, setProjects] = useState(() =>
    [...loadJSON(PROJECTS_KEY, [])].sort((a, b) => b.createdAt - a.createdAt)
  )
  const [loading] = useState(false)

  const _persist = useCallback((list) => {
    saveJSON(PROJECTS_KEY, list)
    setProjects([...list].sort((a, b) => b.createdAt - a.createdAt))
  }, [])

  const addProject = useCallback((name, description = '') => {
    const id = crypto.randomUUID()
    const project = { id, name, description, createdAt: Date.now() }
    const list = loadJSON(PROJECTS_KEY, [])
    _persist([project, ...list])
    return id
  }, [_persist])

  const updateProject = useCallback((id, updates) => {
    const list = loadJSON(PROJECTS_KEY, []).map(p =>
      p.id === id ? { ...p, ...updates } : p
    )
    _persist(list)
  }, [_persist])

  const deleteProject = useCallback((id) => {
    const list = loadJSON(PROJECTS_KEY, []).filter(p => p.id !== id)
    _persist(list)
    localStorage.removeItem(tasksKey(id))
  }, [_persist])

  return { projects, loading, addProject, updateProject, deleteProject }
}

/* ── Tasks ── */
export function useTasks(projectId) {
  const [tasks, setTasks] = useState([])
  const [loading] = useState(false)

  useEffect(() => {
    if (!projectId) { setTasks([]); return }
    const list = loadJSON(tasksKey(projectId), [])
    setTasks([...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))
  }, [projectId])

  const _persist = useCallback((list) => {
    saveJSON(tasksKey(projectId), list)
    setTasks([...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)))
  }, [projectId])

  const addTask = useCallback((data) => {
    const id = crypto.randomUUID()
    const task = { id, ...data, createdAt: Date.now() }
    const list = loadJSON(tasksKey(projectId), [])
    _persist([...list, task])
    return id
  }, [projectId, _persist])

  const updateTask = useCallback((taskId, updates) => {
    const list = loadJSON(tasksKey(projectId), [])
      .map(t => t.id === taskId ? { ...t, ...updates } : t)
    _persist(list)
  }, [projectId, _persist])

  const deleteTask = useCallback((taskId) => {
    const list = loadJSON(tasksKey(projectId), []).filter(t => t.id !== taskId)
    _persist(list)
  }, [projectId, _persist])

  /** batchWrite: ops = [{ type: 'update'|'delete', id, data? }] */
  const batchWrite = useCallback((ops) => {
    let list = loadJSON(tasksKey(projectId), [])
    ops.forEach(op => {
      if (op.type === 'update') {
        list = list.map(t => t.id === op.id ? { ...t, ...op.data } : t)
      } else if (op.type === 'delete') {
        list = list.filter(t => t.id !== op.id)
      }
    })
    _persist(list)
  }, [projectId, _persist])

  return { tasks, loading, addTask, updateTask, deleteTask, batchWrite }
}
