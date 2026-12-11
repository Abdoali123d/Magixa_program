'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Building2, Search, Globe, AlertCircle, X, Edit2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate } from '@/lib/utils'

interface Customer {
  id: string
  company_name: string
  industry?: string
  website?: string
  address?: string
  notes?: string
  created_at: string
  contacts?: { id: string; full_name: string; is_primary: boolean }[]
}

export function CustomersView() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [showModal, setShowModal] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<Customer | null>(null)
  const [deletingCustomer, setDeletingCustomer] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/crm/customers')
      if (res.ok) {
        const d = await res.json()
        setCustomers(d.customers ?? [])
      }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function archiveCustomer(customer: Customer) {
    if (!confirm(`هل تريد أرشفة العميل ${customer.company_name}؟`)) return
    setDeletingCustomer(customer.id)
    setError(null)
    try {
      const response = await fetch(`/api/crm/customers/${customer.id}`, { method: 'DELETE' })
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}))
        throw new Error(payload.error ?? 'تعذر أرشفة العميل')
      }
      await load()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر أرشفة العميل')
    } finally {
      setDeletingCustomer(null)
    }
  }

  const filtered = customers.filter(c =>
    !search || c.company_name.toLowerCase().includes(search.toLowerCase()) ||
    c.industry?.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-slate-500">{customers.length} عميل فعلي</p>
        <Button size="sm" onClick={() => { setEditingCustomer(null); setShowModal(true) }}>
          <Plus className="h-4 w-4" /> إضافة عميل
        </Button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>
      )}

      <div className="relative max-w-sm">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
        <input
          value={search} onChange={e => setSearch(e.target.value)}
          placeholder="بحث بالاسم..."
          className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <div className="h-48 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Building2 className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {customers.length === 0 ? 'لا يوجد عملاء فعليون بعد' : 'لا توجد نتائج'}
            </p>
            <p className="text-slate-600 text-sm mt-1">العملاء الذين أتموا صفقة مع MAGIXA</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/50">
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">الشركة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">الصناعة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden lg:table-cell">الموقع</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">تاريخ الإضافة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(c => (
                <tr key={c.id} className="border-b border-slate-800/50 hover:bg-slate-900/30 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-7 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0">
                        <Building2 className="h-3.5 w-3.5 text-cyan-400" />
                      </div>
                      <div>
                        <p className="text-slate-200 font-medium">{c.company_name}</p>
                        {c.contacts?.filter(ct => ct.is_primary)[0] && (
                          <p className="text-xs text-slate-500">{c.contacts.find(ct => ct.is_primary)?.full_name}</p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-400">{c.industry ?? '—'}</td>
                  <td className="px-4 py-3 hidden lg:table-cell">
                    {c.website ? (
                      <a href={c.website} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300">
                        <Globe className="h-3 w-3" /> {c.website.replace('https://', '').replace('http://', '')}
                      </a>
                    ) : <span className="text-slate-600 text-xs">—</span>}
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-600">{formatDate(c.created_at)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        aria-label={`تعديل ${c.company_name}`}
                        onClick={() => { setEditingCustomer(c); setShowModal(true) }}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-slate-800 hover:text-cyan-300"
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`أرشفة ${c.company_name}`}
                        onClick={() => void archiveCustomer(c)}
                        disabled={deletingCustomer === c.id}
                        className="rounded-md p-1.5 text-slate-500 hover:bg-red-500/10 hover:text-red-300 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <AddCustomerModal
          initialData={editingCustomer ?? undefined}
          onClose={() => { setShowModal(false); setEditingCustomer(null) }}
          onSaved={() => { setShowModal(false); setEditingCustomer(null); load() }}
        />
      )}
    </div>
  )
}

function AddCustomerModal({ onClose, onSaved, initialData }: {
  onClose: () => void
  onSaved: () => void
  initialData?: Customer
}) {
  const isEdit = Boolean(initialData?.id)
  const [form, setForm] = useState({
    company_name: initialData?.company_name ?? '',
    industry: initialData?.industry ?? '',
    website: initialData?.website ?? '',
    address: initialData?.address ?? '',
    notes: initialData?.notes ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.company_name.trim()) { setError('اسم الشركة مطلوب'); return }
    setLoading(true); setError(null)
    try {
      const res = await fetch(isEdit ? `/api/crm/customers/${initialData?.id}` : '/api/crm/customers', {
        method: isEdit ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error) }
      onSaved()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ')
    } finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">{isEdit ? 'تعديل بيانات العميل' : 'إضافة عميل فعلي'}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الشركة *</label>
            <input required value={form.company_name} onChange={e => setForm(f => ({ ...f, company_name: e.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="اسم العميل..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الصناعة</label>
              <input value={form.industry} onChange={e => setForm(f => ({ ...f, industry: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="تجزئة..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الموقع</label>
              <input value={form.website} onChange={e => setForm(f => ({ ...f, website: e.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="https://..." />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">العنوان</label>
            <input value={form.address} onChange={e => setForm(f => ({ ...f, address: e.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="عنوان الشركة..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">ملاحظات</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({ ...f, notes: e.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
              placeholder="معلومات إضافية..." />
          </div>
          <div className="flex gap-3">
            <Button type="submit" loading={loading} className="flex-1">{isEdit ? 'حفظ التعديلات' : 'حفظ'}</Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
