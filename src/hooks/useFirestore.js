import { useState, useEffect, useCallback } from 'react'
import { db } from '../firebase'
import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  onSnapshot, query, orderBy, serverTimestamp, writeBatch,
} from 'firebase/firestore'

export function useProjects() {
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const q = query(collection(db, 'projects'), orderBy('createdAt', 'desc'))
    return onSnapshot(q, snap => {
      setProjects(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      setLoading(false)
    }, () => setLoading(false))
  }, [])

  const addProject = useCallback(async (name, description = '') => {
    const ref = await addDoc(collection(db, 'projects'), {
      name, description, createdAt: serverTimestamp(),
    })
    return ref.id
  }, [])

  const updateProject = useCallback((id, data) =>
    updateDoc(doc(db, 'projects', id), data), [])

  const deleteProject = useCallback((id) =>
    deleteDoc(doc(db, 'projects', id)), [])

  return { projects, loading, addProject, updateProject, deleteProject }
}

export function useTasks(projectId) {
  const [tasks, setTasks] = useState([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!projectId) { setTasks([]); setLoading(false); return }
    const q = query(
      collection(db, 'projects', projectId, 'tasks'),
      orderBy('order', 'asc'),
    )
    return onSnapshot(q, snap => {
      setTasks(snap.docs.map(d => ({ id: d.id, ...d.data() })))
      setLoading(false)
    }, () => setLoading(false))
  }, [projectId])

  const addTask = useCallback(async (data) => {
    const ref = await addDoc(collection(db, 'projects', projectId, 'tasks'), {
      ...data, createdAt: serverTimestamp(),
    })
    return ref.id
  }, [projectId])

  const updateTask = useCallback((taskId, data) =>
    updateDoc(doc(db, 'projects', projectId, 'tasks', taskId), data), [projectId])

  const deleteTask = useCallback((taskId) =>
    deleteDoc(doc(db, 'projects', projectId, 'tasks', taskId)), [projectId])

  const batchWrite = useCallback((ops) => {
    const batch = writeBatch(db)
    ops.forEach(op => {
      const ref = doc(db, 'projects', projectId, 'tasks', op.id)
      if (op.type === 'update') batch.update(ref, op.data)
      if (op.type === 'delete') batch.delete(ref)
    })
    return batch.commit()
  }, [projectId])

  return { tasks, loading, addTask, updateTask, deleteTask, batchWrite }
}
