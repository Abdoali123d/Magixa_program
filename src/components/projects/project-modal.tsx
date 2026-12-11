'use client'

import { useState } from 'react'
import { AlertCircle, X } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ProjectModalProps {
  onClose: () => void
  onSaved: () => void
  initialData?: {
    id?: string
    name?: string
    description?: string
    scope?: string
    status?: string
    priority?: string
    start_date?: string
    deadline?: string
    budget_egp?: number
    actual_cost_egp?: number
    customer_id?: string
  }
}

const STATUS_OPTIONS = [
  { value: 'planning', label: 'تخطيط' },
  { value: 'active', label: 'نشط' },
  { value: 'on_hold', label: 'موقوف مؤقتاً' },
  { value: 'completed', label: 'مكتمل' },
  { value: 'cancelled', label: 'ملغى' },
]

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'منخفض' },
  { value: 'medium', label: 'متوسط' },
  { value: 'high', label: 'مرتفع' },
  { value: 'urgent', label: 'عاجل' },
]

export function ProjectModal({ onClose, onSaved, initialData }: ProjectModalProps) {
  const isEdit = !!initialData?.id

  const [form, setForm] = useState({
    name: initialData?.name ?? '',
    description: initialData?.description ?? '',
    scope: initialData?.scope ?? '',
    status: initialData?.status ?? 'planning',
    priority: initialData?.priority ?? 'medium',
    start_date: initialData?.start_date ?? '',
    deadline: initialData?.deadline ?? '',
    budget_egp: initialData?.budget_egp ?? '',
    actual_cost_egp: initialData?.actual_cost_egp ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set(key: string, val: string) {
    setForm(f => ({ ...f, [key]: val }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) { setError('اسم المشروع مطلوب'); return }
    setLoading(true); setError(null)

    const payload = {
      ...form,
      budget_egp: form.budget_egp ? Number(form.budget_egp) : undefined,
      actual_cost_egp: form.actual_cost_egp ? Number(form.actual_cost_egp) : undefined,
      start_date: form.start_date || undefined,
      deadline: form.deadline || undefined,
    }

    try {
      const url = isEdit ? `/api/projects/${initialData.id}` : '/api/projects'
      const method = isEdit ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error ?? 'فشل الحفظ')
      }
      onSaved()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-900 z-10">
          <h2 className="text-base font-semibold text-slate-100">
            {isEdit ? 'تعديل المشروع' : 'مشروع جديد'}
          </h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 flex-shrink-0" /> {error}
            </div>
          )}

          {/* Name */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم المشروع *</label>
            <input
              required value={form.name} onChange={e => set('name', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="مثال: موقع تجارة إلكترونية لمحل الأزياء"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الوصف</label>
            <textarea
              value={form.description} onChange={e => set('description', e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
              placeholder="وصف مختصر للمشروع..."
            />
          </div>

          {/* Scope */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">النطاق والمتطلبات</label>
            <textarea
              value={form.scope} onChange={e => set('scope', e.target.value)}
              rows={3}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
              placeholder="ما المطلوب بالتحديد..."
            />
          </div>

          {/* Status + Priority */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الحالة</label>
              <select
                value={form.status} onChange={e => set('status', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
              >
                {STATUS_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الأولوية</label>
              <select
                value={form.priority} onChange={e => set('priority', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
              >
                {PRIORITY_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          </div>

          {/* Dates */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ البداية</label>
              <input
                type="date" value={form.start_date} onChange={e => set('start_date', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الموعد النهائي</label>
              <input
                type="date" value={form.deadline} onChange={e => set('deadline', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Budget */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الميزانية (ج.م) — اختياري</label>
            <input
              type="number" min="0" step="100"
              value={form.budget_egp} onChange={e => set('budget_egp', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="0"
            />
          </div>

          </div>

          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">التكلفة الفعلية (ج.م) — اختياري</label>
            <input
              type="number" min="0" step="100"
              value={form.actual_cost_egp} onChange={e => set('actual_cost_egp', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="0"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">
              {isEdit ? 'حفظ التعديلات' : 'إنشاء المشروع'}
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
