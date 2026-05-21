import dayjs from 'dayjs'

export function buildTree(tasks) {
  const map = {}
  tasks.forEach(t => { map[t.id] = { ...t, children: [] } })

  const roots = []
  tasks.forEach(t => {
    if (t.parentId && map[t.parentId]) {
      map[t.parentId].children.push(map[t.id])
    } else {
      roots.push(map[t.id])
    }
  })

  const sortByOrder = (nodes) => {
    nodes.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
    nodes.forEach(n => sortByOrder(n.children))
    return nodes
  }
  return sortByOrder(roots)
}

export function flattenTree(nodes, prefix = '', result = []) {
  nodes.forEach((node, i) => {
    const code = prefix ? `${prefix}.${i + 1}` : `${i + 1}`
    const level = code.split('.').length
    result.push({ ...node, wbsCode: code, level })
    if (node.children.length > 0) {
      flattenTree(node.children, code, result)
    }
  })
  return result
}

export function getOrderedTasks(tasks) {
  return flattenTree(buildTree(tasks))
}

export function calcDuration(startDate, endDate) {
  if (!startDate || !endDate) return 0
  return Math.max(1, dayjs(endDate).diff(dayjs(startDate), 'day') + 1)
}

export function addDays(dateStr, days) {
  return dayjs(dateStr).add(days, 'day').format('YYYY-MM-DD')
}

export function today() {
  return dayjs().format('YYYY-MM-DD')
}

export function formatDate(dateStr) {
  if (!dateStr) return '-'
  return dayjs(dateStr).format('YYYY/MM/DD')
}

export function getProjectDateRange(tasks) {
  const valid = tasks.filter(t => t.startDate && t.endDate)
  if (valid.length === 0) {
    const t = today()
    return { start: t, end: addDays(t, 29) }
  }
  const starts = valid.map(t => t.startDate).sort()
  const ends = valid.map(t => t.endDate).sort()
  return { start: starts[0], end: ends[ends.length - 1] }
}
