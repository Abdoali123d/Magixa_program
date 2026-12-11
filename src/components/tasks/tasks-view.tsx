'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, CheckSquare, Search, Calendar, AlertCircle, Edit2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, cn } from '@/lib/utils'
import { TaskModal } from './task-modal'

interface Task {
  id: string
  title: string
  description?: string
  status: string
  priority: string
  due_date?: string
  project_id?: string
  created_at: string
  assigned_to?: string | null
}

const COLUMNS: { status: string; label: string; color: string; bg: string }[] = [
  { status: 'todo',        label: 'قيد الانتظار', color: 'text-slate-400',   bg: 'border-slate-700' },
  { status: 'in_progress', label: 'جارٍ',          color: 'text-cyan-400',    bg: 'border-cyan-500/40' },
  { status: 'review',      label: 'مراجعة',        color: 'text-violet-400',  bg: 'border-violet-500/40' },
  { status: 'done',        label: 'منتهي',          color: 'text-green-400',   bg: 'border-green-500/40' },
]

const PRIORITY_DOT: Record<string, string> = {
  low: 'bg-slate-500', medium: 'bg-blue-500', high: 'bg-orange-500', urgent: 'bg-red-500',
}

export function TasksView() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [view, setView] = useState<'kanban' | 'list'>('kanban')
  const [dragging, setDragging] = useState<string | null>(null)
  const [editingTask, setEditingTask] = useState<Task | null>(null)
  const [deletingTask, setDeletingTask] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/tasks')
      if (res.ok) {
        const d = await res.json()
        setTasks(d.tasks ?? [])
      }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function updateStatus(taskId: string, status: string) {
    const previous = tasks.find(task => task.id === taskId)?.status
    setTasks(prev => prev.map(task => task.id === taskId ? { ...task, status } : task))
    setError(null)
    try {
      const response = await fetch(`/api/tasks/${taskId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error ?? 'تعذر تحديث حالة المهمة')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر تحديث حالة المهمة')
      if (previous) setTasks(prev => prev.map(task => task.id === taskId ? { ...task, status: previous } : task))
    }
  }

  async function archiveTask(task: Task) {
    if (!confirm(`هل تريد أرشفة المهمة "${task.title}"؟`)) return
    setDeletingTask(task.id)
    setError(null)
    try {
      const response = await fetch(`/api/tasks/${task.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error ?? 'تعذر أرشفة المهمة')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر أرشفة المهمة')
    } finally {
      setDeletingTask(null)
    }
  }

  const filtered = tasks.filter(t =>
    !search || t.title.toLowerCase().includes(search.toLowerCase())
  )

  const getCol = (status: string) => filtered.filter(t => t.status === status)

  return (
    <div className="flex flex-col gap-5 animate-fade-in h-full">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-slate-100">المهام</h2>
          <p className="text-sm text-slate-500">{tasks.length} مهمة — {tasks.filter(t => t.status === 'done').length} منتهية</p>
        </div>
        <div className="flex items-center gap-2">
          {/* View toggle */}
          <div className="flex rounded-lg border border-slate-700 overflow-hidden">
            <button onClick={() => setView('kanban')} className={cn('px-3 py-1.5 text-xs font-medium transition-colors', view === 'kanban' ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300')}>
              كانبان
            </button>
            <button onClick={() => setView('list')} className={cn('px-3 py-1.5 text-xs font-medium transition-colors', view === 'list' ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300')}>
              قائمة
            </button>
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> مهمة جديدة
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>
      )}

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="بحث بالعنوان..."
          className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
      </div>

      {loading && (
        <div className="grid grid-cols-4 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="h-64 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />)}
        </div>
      )}

      {/* Empty state */}
      {!loading && tasks.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <CheckSquare className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">لا توجد مهام بعد</p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بإضافة مهمة أو افتح مشروعاً لإضافة مهام له</p>
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> مهمة جديدة
          </Button>
        </div>
      )}

      {/* Kanban board */}
      {!loading && tasks.length > 0 && view === 'kanban' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 flex-1 min-h-0 overflow-hidden">
          {COLUMNS.map(col => (
            <div
              key={col.status}
              className={cn('flex flex-col rounded-xl border bg-slate-900/30', col.bg)}
              onDragOver={e => e.preventDefault()}
              onDrop={() => { if (dragging) updateStatus(dragging, col.status) }}
            >
              <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between">
                <span className={cn('text-xs font-semibold', col.color)}>{col.label}</span>
                <span className="text-[10px] text-slate-600 bg-slate-800 rounded-full px-1.5 py-0.5">
                  {getCol(col.status).length}
                </span>
              </div>
              <div className="flex-1 overflow-y-auto p-2 space-y-2 min-h-32">
                {getCol(col.status).map(task => (
                  <KanbanCard
                    key={task.id}
                    task={task}
                    onDragStart={() => setDragging(task.id)}
                    onDragEnd={() => setDragging(null)}
                    onEdit={() => setEditingTask(task)}
                    onDelete={() => void archiveTask(task)}
                    deleting={deletingTask === task.id}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* List view */}
      {!loading && tasks.length > 0 && view === 'list' && (
        <div className="rounded-xl border border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/50">
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">المهمة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">الأولوية</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">الحالة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">الموعد</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(task => {
                const isOverdue = task.due_date && new Date(task.due_date) < new Date() && !['done','cancelled'].includes(task.status)
                return (
                  <tr key={task.id} className="border-b border-slate-800/50 hover:bg-slate-900/30 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className={cn('h-2 w-2 rounded-full flex-shrink-0', PRIORITY_DOT[task.priority] ?? 'bg-slate-500')} />
                        <span className={cn('text-slate-200', task.status === 'done' && 'line-through text-slate-600')}>
                          {task.title}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <span className={cn('text-xs', PRIORITY_DOT[task.priority]?.replace('bg-','text-') ?? 'text-slate-400')}>
                        {task.priority === 'low' ? 'منخفض' : task.priority === 'medium' ? 'متوسط' : task.priority === 'high' ? 'مرتفع' : 'عاجل'}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        value={task.status}
                        onChange={e => updateStatus(task.id, e.target.value)}
                        className="text-xs rounded border border-slate-700 bg-slate-800 px-2 py-1 text-slate-300 focus:outline-none cursor-pointer"
                      >
                        <option value="todo">قيد الانتظار</option>
                        <option value="in_progress">جارٍ</option>
                        <option value="review">مراجعة</option>
                        <option value="done">منتهي</option>
                        <option value="cancelled">ملغى</option>
                      </select>
                    </td>
                    <td className={cn('px-4 py-3 hidden md:table-cell text-xs', isOverdue ? 'text-red-400' : 'text-slate-500')}>
                      {task.due_date ? (
                        <span className="flex items-center gap-1">
                          {isOverdue && <AlertCircle className="h-3 w-3" />}
                          <Calendar className="h-3 w-3" />
                          {formatDate(task.due_date)}
                        </span>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button type="button" aria-label={`تعديل ${task.title}`} onClick={() => setEditingTask(task)} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-cyan-300">
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        <button type="button" aria-label={`أرشفة ${task.title}`} onClick={() => void archiveTask(task)} disabled={deletingTask === task.id} className="rounded p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40">
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <TaskModal
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load() }}
        />
      )}
      {editingTask && (
        <TaskModal
          initialData={editingTask}
          onClose={() => setEditingTask(null)}
          onSaved={() => { setEditingTask(null); load() }}
        />
      )}
    </div>
  )
}

function KanbanCard({ task, onDragStart, onDragEnd, onEdit, onDelete, deleting }: {
  task: Task
  onDragStart: () => void
  onDragEnd: () => void
  onEdit: () => void
  onDelete: () => void
  deleting: boolean
}) {
  const isOverdue = task.due_date && new Date(task.due_date) < new Date() && !['done','cancelled'].includes(task.status)
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      className="rounded-lg border border-slate-800 bg-slate-900 p-3 cursor-grab active:cursor-grabbing hover:border-slate-700 transition-colors"
    >
      <div className="flex items-start gap-2">
        <span className={cn('mt-1 h-1.5 w-1.5 rounded-full flex-shrink-0', PRIORITY_DOT[task.priority] ?? 'bg-slate-500')} />
        <p className={cn('flex-1 text-xs text-slate-300 leading-relaxed', task.status === 'done' && 'line-through text-slate-600')}>
          {task.title}
        </p>
      </div>
      {task.due_date && (
        <div className={cn('mt-2 flex items-center gap-1 text-[10px]', isOverdue ? 'text-red-400' : 'text-slate-600')}>
          {isOverdue && <AlertCircle className="h-3 w-3" />}
          <Calendar className="h-3 w-3" />
          {formatDate(task.due_date)}
        </div>
      )}
      <div className="mt-2 flex justify-end gap-1 border-t border-slate-800 pt-2">
        <button type="button" aria-label={`تعديل ${task.title}`} onClick={onEdit} className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-cyan-300">
          <Edit2 className="h-3 w-3" />
        </button>
        <button type="button" aria-label={`أرشفة ${task.title}`} onClick={onDelete} disabled={deleting} className="rounded p-1 text-slate-500 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40">
          <Trash2 className="h-3 w-3" />
        </button>
      </div>
    </div>
  )
}
