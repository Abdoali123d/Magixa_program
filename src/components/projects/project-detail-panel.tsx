'use client'

import { useState } from 'react'
import { X, Edit2, Trash2, CheckSquare, Plus, AlertCircle, Calendar } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, formatCurrency, cn } from '@/lib/utils'
import { ProjectModal } from './project-modal'
import { TaskModal } from '../tasks/task-modal'

type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled'
type Priority = 'low' | 'medium' | 'high' | 'urgent'

interface Task { id: string; title: string; status: string; priority: Priority; due_date?: string }

interface Project {
  id: string
  name: string
  description?: string
  scope?: string
  status: ProjectStatus
  priority: Priority
  start_date?: string
  deadline?: string
  budget_egp?: number
  actual_cost_egp?: number
  customers?: { company_name: string }
  tasks?: Task[]
  created_at: string
}

const STATUS_CFG: Record<ProjectStatus, { label: string; color: string }> = {
  planning:  { label: 'تخطيط',  color: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  active:    { label: 'نشط',     color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  on_hold:   { label: 'موقوف',   color: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  completed: { label: 'مكتمل',  color: 'bg-green-500/15 text-green-300 border-green-500/30' },
  cancelled: { label: 'ملغى',   color: 'bg-red-500/15 text-red-300 border-red-500/30' },
}

const TASK_STATUS_LABELS: Record<string, { label: string; color: string }> = {
  todo:        { label: 'قيد الانتظار', color: 'text-slate-400' },
  in_progress: { label: 'جارٍ',         color: 'text-cyan-400' },
  review:      { label: 'مراجعة',       color: 'text-violet-400' },
  done:        { label: 'منتهي',        color: 'text-green-400' },
  cancelled:   { label: 'ملغى',         color: 'text-red-400' },
}

interface ProjectDetailPanelProps {
  project: Project
  onClose: () => void
  onUpdated: () => void
}

export function ProjectDetailPanel({ project, onClose, onUpdated }: ProjectDetailPanelProps) {
  const [showEditModal, setShowEditModal] = useState(false)
  const [showTaskModal, setShowTaskModal] = useState(false)
  const [deletingTask, setDeletingTask] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  const tasks = project.tasks ?? []
  const done = tasks.filter(t => t.status === 'done').length
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0
  const isOverdue = project.deadline && new Date(project.deadline) < new Date() && project.status === 'active'

  async function handleDeleteProject() {
    if (!confirm('هل أنت متأكد من حذف هذا المشروع؟ لا يمكن التراجع.')) return
    setDeleting(true)
    await fetch(`/api/projects/${project.id}`, { method: 'DELETE' })
    setDeleting(false)
    onUpdated()
    onClose()
  }

  async function handleDeleteTask(taskId: string) {
    setDeletingTask(taskId)
    await fetch(`/api/tasks/${taskId}`, { method: 'DELETE' })
    setDeletingTask(null)
    onUpdated()
  }

  async function handleTaskStatusChange(taskId: string, status: string) {
    await fetch(`/api/tasks/${taskId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    })
    onUpdated()
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm" onClick={onClose} />
      <div className="fixed inset-y-0 left-0 z-50 w-full max-w-xl bg-slate-950 border-r border-slate-800 shadow-2xl flex flex-col animate-fade-in overflow-hidden">
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b border-slate-800">
          <div className="flex-1 min-w-0 pr-4">
            <div className="flex items-center gap-2 mb-1">
              <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[project.status].color)}>
                {STATUS_CFG[project.status].label}
              </span>
              {isOverdue && (
                <span className="inline-flex items-center gap-1 rounded-full border border-red-500/30 bg-red-500/10 px-2 py-0.5 text-[10px] font-medium text-red-400">
                  <AlertCircle className="h-3 w-3" /> متأخر
                </span>
              )}
            </div>
            <h2 className="text-base font-bold text-slate-100 truncate">{project.name}</h2>
            {project.customers && (
              <p className="text-xs text-slate-500 mt-0.5">{project.customers.company_name}</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <Button size="icon-sm" variant="ghost" onClick={() => setShowEditModal(true)}>
              <Edit2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon-sm" variant="danger" onClick={handleDeleteProject} loading={deleting}>
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            <Button size="icon-sm" variant="ghost" onClick={onClose}>
              <X className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {/* Description */}
          {project.description && (
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">الوصف</p>
              <p className="text-sm text-slate-300 leading-relaxed">{project.description}</p>
            </div>
          )}

          {/* Info row */}
          <div className="grid grid-cols-2 gap-3">
            {project.start_date && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                <p className="text-[10px] text-slate-500 mb-1">تاريخ البداية</p>
                <p className="text-sm text-slate-200 flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5 text-slate-500" />
                  {formatDate(project.start_date)}
                </p>
              </div>
            )}
            {project.deadline && (
              <div className={cn('rounded-lg border p-3', isOverdue ? 'border-red-500/30 bg-red-500/5' : 'border-slate-800 bg-slate-900/50')}>
                <p className="text-[10px] text-slate-500 mb-1">الموعد النهائي</p>
                <p className={cn('text-sm flex items-center gap-1', isOverdue ? 'text-red-400' : 'text-slate-200')}>
                  <Calendar className="h-3.5 w-3.5" />
                  {formatDate(project.deadline)}
                </p>
              </div>
            )}
            {project.budget_egp && (
              <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3">
                <p className="text-[10px] text-slate-500 mb-1">الميزانية</p>
                <p className="text-sm text-green-400 font-semibold">{formatCurrency(project.budget_egp)}</p>
              </div>
            )}
          </div>

          {/* Task progress */}
          {tasks.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">التقدم</p>
                <span className="text-xs text-slate-400">{done}/{tasks.length} ({pct}%)</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all duration-500"
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )}

          {/* Tasks list */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                المهام ({tasks.length})
              </p>
              <Button size="icon-sm" variant="ghost" onClick={() => setShowTaskModal(true)}>
                <Plus className="h-3.5 w-3.5" />
              </Button>
            </div>

            {tasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-6 text-center">
                <CheckSquare className="h-6 w-6 text-slate-700 mx-auto mb-2" />
                <p className="text-xs text-slate-600">لا توجد مهام بعد</p>
                <button
                  onClick={() => setShowTaskModal(true)}
                  className="text-xs text-cyan-400 hover:text-cyan-300 mt-1 transition-colors"
                >
                  أضف مهمة
                </button>
              </div>
            ) : (
              <div className="space-y-2">
                {tasks.map(task => (
                  <div
                    key={task.id}
                    className="flex items-center gap-3 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2.5 group hover:border-slate-700 transition-colors"
                  >
                    <select
                      value={task.status}
                      onChange={e => handleTaskStatusChange(task.id, e.target.value)}
                      className="text-[10px] rounded border border-slate-700 bg-slate-800 px-1.5 py-1 text-slate-300 focus:outline-none cursor-pointer"
                      onClick={e => e.stopPropagation()}
                    >
                      {Object.entries(TASK_STATUS_LABELS).map(([v, { label }]) => (
                        <option key={v} value={v}>{label}</option>
                      ))}
                    </select>
                    <span className={cn('flex-1 text-xs', task.status === 'done' ? 'line-through text-slate-600' : 'text-slate-300')}>
                      {task.title}
                    </span>
                    {task.due_date && (
                      <span className="text-[10px] text-slate-600">{formatDate(task.due_date)}</span>
                    )}
                    <button
                      onClick={() => handleDeleteTask(task.id)}
                      disabled={deletingTask === task.id}
                      className="opacity-0 group-hover:opacity-100 text-slate-600 hover:text-red-400 transition-all"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {showEditModal && (
        <ProjectModal
          initialData={project}
          onClose={() => setShowEditModal(false)}
          onSaved={() => { setShowEditModal(false); onUpdated() }}
        />
      )}

      {showTaskModal && (
        <TaskModal
          projectId={project.id}
          onClose={() => setShowTaskModal(false)}
          onSaved={() => { setShowTaskModal(false); onUpdated() }}
        />
      )}
    </>
  )
}
