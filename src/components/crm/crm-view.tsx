'use client'

import { useState, useEffect } from 'react'
import { Plus, Search, Users, TrendingUp, UserCheck, AlertCircle, Edit2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/ui/stat-card'
import type { Lead } from '@/types'
import { getStatusColor, formatDate } from '@/lib/utils'

const LEAD_STATUS_LABELS: Record<string, string> = {
  NEW: 'جديد',
  RESEARCHED: 'تم البحث',
  QUALIFIED: 'مؤهل',
  CONTACTED: 'تم التواصل',
  REPLIED: 'رد',
  INTERESTED: 'مهتم',
  MEETING_REQUESTED: 'طلب اجتماع',
  PROPOSAL_SENT: 'عرض مرسل',
  NEGOTIATION: 'تفاوض',
  WON: 'مكتمل',
  LOST: 'خسر',
  NOT_INTERESTED: 'غير مهتم',
  FOLLOW_UP_LATER: 'متابعة لاحقاً',
}

export function CRMView() {
  const [leads, setLeads] = useState<Lead[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [showAddModal, setShowAddModal] = useState(false)
  const [editingLead, setEditingLead] = useState<Lead | null>(null)
  const [archivingLead, setArchivingLead] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  useEffect(() => {
    loadLeads()
  }, [])

  async function loadLeads() {
    try {
      const res = await fetch('/api/crm/leads')
      if (res.ok) {
        const data = await res.json()
        setLeads(data.leads ?? [])
      }
    } finally {
      setLoading(false)
    }
  }

  async function archiveLead(lead: Lead) {
    if (!confirm(`هل تريد أرشفة العميل المحتمل "${lead.business_name}"؟`)) return
    setArchivingLead(lead.id)
    setActionError(null)
    try {
      const response = await fetch(`/api/crm/leads/${lead.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error ?? 'تعذر أرشفة العميل المحتمل')
      }
      await loadLeads()
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : 'تعذر أرشفة العميل المحتمل')
    } finally {
      setArchivingLead(null)
    }
  }

  const filtered = leads.filter(l => {
    const matchSearch = search === '' ||
      l.business_name.toLowerCase().includes(search.toLowerCase()) ||
      l.location?.toLowerCase().includes(search.toLowerCase())
    const matchStatus = statusFilter === 'all' || l.status === statusFilter
    return matchSearch && matchStatus && !l.is_blocked
  })

  const stats = {
    total: leads.length,
    qualified: leads.filter(l => ['QUALIFIED', 'INTERESTED', 'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION'].includes(l.status)).length,
    won: leads.filter(l => l.status === 'WON').length,
    contacted: leads.filter(l => !['NEW', 'RESEARCHED'].includes(l.status)).length,
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard title="إجمالي العملاء المحتملين" value={stats.total} icon={Users} color="cyan" />
        <StatCard title="مؤهلون" value={stats.qualified} icon={TrendingUp} color="violet" />
        <StatCard title="تم التواصل" value={stats.contacted} icon={UserCheck} color="blue" />
        <StatCard title="صفقات مكتملة" value={stats.won} icon={AlertCircle} color="green" />
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="بحث بالاسم أو الموقع..."
            className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
          />
        </div>
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">كل الحالات</option>
          {Object.entries(LEAD_STATUS_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <Button size="sm" onClick={() => { setEditingLead(null); setShowAddModal(true) }}>
          <Plus className="h-4 w-4" />
          إضافة عميل
        </Button>
      </div>

      {actionError && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{actionError}</div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-800 overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/50">
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">الاسم</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">الفئة</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">الموقع</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">الحالة</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden lg:table-cell">الخدمة المقترحة</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider hidden md:table-cell">التاريخ</th>
              <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-500 text-sm">
                  جارٍ التحميل...
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-12 text-center">
                  <div className="flex flex-col items-center gap-2">
                    <Users className="h-8 w-8 text-slate-700" />
                    <p className="text-slate-500 text-sm">لا توجد سجلات بعد</p>
                    <p className="text-slate-600 text-xs">أضف عملاء محتملين أو استخدم وكيل البحث</p>
                  </div>
                </td>
              </tr>
            )}
            {filtered.map((lead) => (
              <tr
                key={lead.id}
                className="border-b border-slate-800/50 hover:bg-slate-900/30 transition-colors"
              >
                <td className="px-4 py-3">
                  <div>
                    <p className="text-slate-200 font-medium">{lead.business_name}</p>
                    {lead.website && (
                      <p className="text-xs text-slate-600 mt-0.5">{lead.website}</p>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-400 text-xs">
                  {lead.business_category ?? '—'}
                </td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-400 text-xs">
                  {lead.location ?? '—'}
                </td>
                <td className="px-4 py-3">
                  <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${getStatusColor(lead.status)}`}>
                    {LEAD_STATUS_LABELS[lead.status] ?? lead.status}
                  </span>
                </td>
                <td className="px-4 py-3 hidden lg:table-cell text-slate-400 text-xs">
                  {lead.suggested_service ?? '—'}
                </td>
                <td className="px-4 py-3 hidden md:table-cell text-slate-600 text-xs">
                  {formatDate(lead.created_at)}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-1">
                    <button type="button" aria-label={`تعديل ${lead.business_name}`} onClick={() => { setEditingLead(lead); setShowAddModal(true) }} className="rounded p-1.5 text-slate-500 hover:bg-slate-800 hover:text-cyan-300">
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" aria-label={`أرشفة ${lead.business_name}`} onClick={() => void archiveLead(lead)} disabled={archivingLead === lead.id} className="rounded p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add Lead Modal */}
      {showAddModal && (
        <AddLeadModal
          initialData={editingLead ?? undefined}
          onClose={() => { setShowAddModal(false); setEditingLead(null) }}
          onSaved={() => { setShowAddModal(false); setEditingLead(null); loadLeads() }}
        />
      )}
    </div>
  )
}

function AddLeadModal({ onClose, onSaved, initialData }: {
  onClose: () => void
  onSaved: () => void
  initialData?: Lead
}) {
  const isEdit = Boolean(initialData?.id)
  const [form, setForm] = useState({
    business_name: initialData?.business_name ?? '',
    business_category: initialData?.business_category ?? '',
    location: initialData?.location ?? '',
    website: initialData?.website ?? '',
    phone: initialData?.phone ?? '',
    suggested_service: initialData?.suggested_service ?? '',
    notes: initialData?.notes ?? '',
    status: initialData?.status ?? 'NEW',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.business_name.trim()) { setError('اسم العمل مطلوب'); return }
    setLoading(true)
    setError(null)

    try {
      const res = await fetch(isEdit ? `/api/crm/leads/${initialData?.id}` : '/api/crm/leads', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? 'فشل في الحفظ')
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
      <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">{isEdit ? 'تعديل العميل المحتمل' : 'إضافة عميل محتمل'}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200 transition-colors text-xl leading-none">&times;</button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}
          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-300 block mb-1.5">اسم العمل *</label>
              <input
                required
                value={form.business_name}
                onChange={e => setForm(f => ({ ...f, business_name: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500"
                placeholder="مثال: محل الأزياء الحديثة"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300 block mb-1.5">الفئة</label>
              <input
                value={form.business_category}
                onChange={e => setForm(f => ({ ...f, business_category: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="تجارة ملابس"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300 block mb-1.5">الموقع</label>
              <input
                value={form.location}
                onChange={e => setForm(f => ({ ...f, location: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="الإسكندرية"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300 block mb-1.5">الموقع الإلكتروني</label>
              <input
                value={form.website}
                onChange={e => setForm(f => ({ ...f, website: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="https://example.com"
              />
            </div>
            <div>
              <label className="text-sm font-medium text-slate-300 block mb-1.5">رقم الهاتف</label>
              <input
                value={form.phone}
                onChange={e => setForm(f => ({ ...f, phone: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="01xxxxxxxxx"
              />
            </div>
            {isEdit && (
              <div className="col-span-2">
                <label className="text-sm font-medium text-slate-300 block mb-1.5">حالة العميل</label>
                <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value as Lead['status'] }))}
                  className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none">
                  {Object.entries(LEAD_STATUS_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-300 block mb-1.5">الخدمة المقترحة</label>
              <input
                value={form.suggested_service}
                onChange={e => setForm(f => ({ ...f, suggested_service: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="موقع تجارة إلكترونية"
              />
            </div>
            <div className="col-span-2">
              <label className="text-sm font-medium text-slate-300 block mb-1.5">ملاحظات</label>
              <textarea
                value={form.notes}
                onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
                rows={3}
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
                placeholder="أي معلومات إضافية..."
              />
            </div>
          </div>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">{isEdit ? 'حفظ التعديلات' : 'حفظ'}</Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
