'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, FolderKanban, Calendar, Search, MoreVertical, CheckSquare, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { formatDate, cn } from '@/lib/utils'
import { ProjectModal } from './project-modal'
import { ProjectDetailPanel } from './project-detail-panel'

type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'cancelled'
type Priority = 'low' | 'medium' | 'high' | 'urgent'

interface Project {
  id: string
  name: string
  description?: string
  status: ProjectStatus
  priority: Priority
  start_date?: string
  deadline?: string
  budget_egp?: number
  actual_cost_egp?: number
  customers?: { company_name: string }
  tasks?: { id: string; status: string; title: string; priority: Priority; due_date?: string }[]
  created_at: string
}

const STATUS_CFG: Record<ProjectStatus, { label: string; color: string }> = {
  planning:  { label: 'تخطيط',  color: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  active:    { label: 'نشط',     color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  on_hold:   { label: 'موقوف',   color: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  completed: { label: 'مكتمل',  color: 'bg-green-500/15 text-green-300 border-green-500/30' },
  cancelled: { label: 'ملغى',   color: 'bg-red-500/15 text-red-300 border-red-500/30' },
}

const PRIORITY_CFG: Record<Priority, { label: string; color: string }> = {
  low:    { label: 'منخفض', color: 'text-slate-400' },
  medium: { label: 'متوسط', color: 'text-blue-400' },
  high:   { label: 'مرتفع', color: 'text-orange-400' },
  urgent: { label: 'عاجل',  color: 'text-red-400' },
}

function taskProgress(tasks: { id: string; status: string }[] = []) {
  if (!tasks.length) return { done: 0, total: 0, pct: 0 }
  const done = tasks.filter(t => t.status === 'done').length
  return { done, total: tasks.length, pct: Math.round((done / tasks.length) * 100) }
}

export function ProjectsView() {
  const [projects, setProjects] = useState<Project[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showModal, setShowModal] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/projects')
      if (res.ok) {
        const d = await res.json()
        setProjects(d.projects ?? [])
      }
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = projects.filter(p => {
    const q = search.toLowerCase()
    const matchSearch = !q || p.name.toLowerCase().includes(q) || p.customers?.company_name.toLowerCase().includes(q)
    const matchStatus = statusFilter === 'all' || p.status === statusFilter
    return matchSearch && matchStatus
  })

  const counts = Object.keys(STATUS_CFG).reduce((acc, s) => {
    acc[s] = projects.filter(p => p.status === s).length
    return acc
  }, {} as Record<string, number>)

  const selectedProject = projects.find(p => p.id === selectedId)

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-slate-100">المشاريع</h2>
          <p className="text-sm text-slate-500">{projects.length} مشروع مسجل</p>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4" /> مشروع جديد
        </Button>
      </div>

      {/* Status pills */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setStatusFilter('all')}
          className={cn('rounded-full px-3 py-1 text-xs font-medium border transition-colors',
            statusFilter === 'all'
              ? 'bg-slate-700 border-slate-600 text-slate-100'
              : 'border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-300'
          )}
        >
          الكل ({projects.length})
        </button>
        {(Object.entries(STATUS_CFG) as [ProjectStatus, typeof STATUS_CFG[ProjectStatus]][]).map(([s, cfg]) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={cn('rounded-full px-3 py-1 text-xs font-medium border transition-colors',
              statusFilter === s ? cfg.color : 'border-slate-800 text-slate-500 hover:border-slate-700 hover:text-slate-300'
            )}
          >
            {cfg.label} ({counts[s] ?? 0})
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="بحث بالاسم أو العميل..."
          className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
      </div>

      {/* Grid / empty */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-44 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />)}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <FolderKanban className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {projects.length === 0 ? 'لا توجد مشاريع بعد' : 'لا توجد نتائج لهذا البحث'}
            </p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بإنشاء مشروعك الأول</p>
          </div>
          {projects.length === 0 && (
            <Button size="sm" onClick={() => setShowModal(true)}>
              <Plus className="h-4 w-4" /> مشروع جديد
            </Button>
          )}
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(project => {
            const prog = taskProgress(project.tasks)
            const isOverdue = project.deadline && new Date(project.deadline) < new Date() && project.status === 'active'
            return (
              <div
                key={project.id}
                onClick={() => setSelectedId(project.id)}
                className="group rounded-xl border border-slate-800 bg-slate-900/50 p-5 cursor-pointer hover:border-slate-700 hover:bg-slate-900 transition-all"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[project.status].color)}>
                        {STATUS_CFG[project.status].label}
                      </span>
                      <span className={cn('text-[10px] font-medium', PRIORITY_CFG[project.priority].color)}>
                        {PRIORITY_CFG[project.priority].label}
                      </span>
                    </div>
                    <h3 className="text-sm font-semibold text-slate-100 truncate group-hover:text-cyan-300 transition-colors">
                      {project.name}
                    </h3>
                    {project.customers && (
                      <p className="text-xs text-slate-500 mt-0.5">{project.customers.company_name}</p>
                    )}
                  </div>
                </div>

                {project.description && (
                  <p className="text-xs text-slate-400 mb-3 line-clamp-2 leading-relaxed">{project.description}</p>
                )}

                {/* Task progress */}
                {prog.total > 0 && (
                  <div className="mb-3">
                    <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                      <span>المهام</span>
                      <span>{prog.done}/{prog.total}</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500 transition-all"
                        style={{ width: `${prog.pct}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between mt-auto pt-3 border-t border-slate-800">
                  <div className="flex items-center gap-1 text-xs text-slate-500">
                    <CheckSquare className="h-3 w-3" />
                    {prog.total} مهمة
                  </div>
                  {project.deadline && (
                    <div className={cn('flex items-center gap-1 text-xs', isOverdue ? 'text-red-400' : 'text-slate-500')}>
                      {isOverdue && <AlertCircle className="h-3 w-3" />}
                      <Calendar className="h-3 w-3" />
                      {formatDate(project.deadline)}
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Modals */}
      {showModal && (
        <ProjectModal
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load() }}
        />
      )}

      {selectedId && selectedProject && (
        <ProjectDetailPanel
          project={selectedProject}
          onClose={() => setSelectedId(null)}
          onUpdated={load}
        />
      )}
    </div>
  )
}
