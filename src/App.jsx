import { useState } from 'react'
import { useProjects, useTasks } from './hooks/useLocalStorage'
import ProjectSidebar from './components/ProjectSidebar'
import WBSTable from './components/WBSTable'
import GanttChart from './components/GanttChart'
import Schedule from './components/Schedule'
import PrintModal from './components/PrintModal'

const TABS = [
  { id: 'wbs',      label: '📋 WBS 工作分解' },
  { id: 'gantt',    label: '📊 甘特圖' },
  { id: 'schedule', label: '📅 工作時程' },
]

export default function App() {
  const [projectId, setProjectId] = useState(null)
  const [tab, setTab] = useState('wbs')
  const [showPrint, setShowPrint] = useState(false)

  const { projects, loading: projLoading, addProject, updateProject, deleteProject } = useProjects()
  const { tasks, loading: taskLoading, addTask, updateTask, deleteTask, batchWrite } = useTasks(projectId)

  const project = projects.find(p => p.id === projectId)

  const handleSelectProject = (id) => {
    setProjectId(id)
    setTab('wbs')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-gray-100">
      <ProjectSidebar
        projects={projects}
        loading={projLoading}
        selectedId={projectId}
        onSelect={handleSelectProject}
        onAdd={addProject}
        onUpdate={updateProject}
        onDelete={deleteProject}
      />

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {/* Header */}
        <header className="bg-white border-b border-gray-200 px-6 py-3 flex items-center gap-3 flex-shrink-0 shadow-sm">
          <h1 className="text-lg font-bold text-gray-800">專案管理系統</h1>
          {project && (
            <>
              <span className="text-gray-300 text-lg">/</span>
              <span className="text-gray-600 font-medium">{project.name}</span>
            </>
          )}
          {projectId && (
            <button
              onClick={() => setShowPrint(true)}
              className="ml-auto flex items-center gap-2 px-4 py-1.5 bg-indigo-600 text-white text-sm font-medium rounded-lg hover:bg-indigo-700 transition-colors shadow-sm"
              title="列印 / 匯出 PDF"
            >
              🖨 列印 / PDF
            </button>
          )}
        </header>

        {!projectId ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center text-gray-400">
              <div className="text-7xl mb-6 select-none">🗂</div>
              <h2 className="text-xl font-semibold text-gray-500 mb-2">歡迎使用專案管理系統</h2>
              <p className="text-sm">請從左側選擇既有專案，或點擊「新增專案」開始</p>
            </div>
          </div>
        ) : (
          <>
            {/* Tabs */}
            <div className="bg-white border-b border-gray-200 px-6 flex-shrink-0">
              <div className="flex">
                {TABS.map(t => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`px-5 py-3 text-sm font-medium border-b-2 transition-colors ${
                      tab === t.id
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-hidden">
              {tab === 'wbs' && (
                <WBSTable
                  projectId={projectId}
                  tasks={tasks}
                  loading={taskLoading}
                  onAdd={addTask}
                  onUpdate={updateTask}
                  onDelete={deleteTask}
                  onBatchWrite={batchWrite}
                />
              )}
              {tab === 'gantt' && (
                <GanttChart tasks={tasks} loading={taskLoading} />
              )}
              {tab === 'schedule' && (
                <Schedule tasks={tasks} loading={taskLoading} />
              )}
            </div>
          </>
        )}
      </div>

      {showPrint && (
        <PrintModal
          tasks={tasks}
          project={project}
          onClose={() => setShowPrint(false)}
        />
      )}
    </div>
  )
}
