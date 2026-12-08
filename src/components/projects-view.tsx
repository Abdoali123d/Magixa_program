'use client'

import { useState } from 'react'
import { Plus, FolderKanban, Calendar, Users, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  planning: { label: 'تخطيط', color: 'bg-blue-500/20 text-blue-300 border-blue-500/30' },
  active: { label: 'نشط', color: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30' },
  on_hold: { label: 'موقوف', color: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30' },
  completed: { label: 'مكتمل', color: 'bg-green-500/20 text-green-300 border-green-500/30' },
  cancelled: { label: 'ملغى', color: 'bg-red-500/20 text-red-300 border-red-500/30' },
}

export function ProjectsView() {
  const [projects] = useState<unknown[]>([])

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">المشاريع</h2>
          <p className="text-sm text-slate-500 mt-0.5">تتبع كل مشاريع MAGIXA</p>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4" /> مشروع جديد
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {Object.entries(STATUS_LABELS).map(([status, { label, color }]) => (
          <div key={status} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
            <p className="text-2xl font-bold text-slate-100">0</p>
            <span className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${color}`}>
              {label}
            </span>
          </div>
        ))}
      </div>

      {/* Empty state */}
      {projects.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <FolderKanban className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">لا توجد مشاريع بعد</p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بإنشاء مشروعك الأول</p>
          </div>
          <Button size="sm" onClick={() => {}}>
            <Plus className="h-4 w-4" /> إنشاء مشروع
          </Button>
        </div>
      )}
    </div>
  )
}
