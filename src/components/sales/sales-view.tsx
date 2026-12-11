'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, TrendingUp, MessageSquare, DollarSign, Clock, X, AlertCircle, Sparkles, Copy, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatCurrency, formatDate, cn } from '@/lib/utils'

interface Opportunity {
  id: string
  title: string
  description?: string
  value_egp?: number
  probability?: number
  status: string
  expected_close_date?: string
  lead_id?: string | null
  customer_id?: string | null
  assigned_to?: string | null
  created_at: string
}

const STATUS_PIPELINE = [
  { status: 'NEW', label: 'جديد', color: 'border-blue-500/40' },
  { status: 'CONTACTED', label: 'تم التواصل', color: 'border-sky-500/40' },
  { status: 'REPLIED', label: 'رد العميل', color: 'border-teal-500/40' },
  { status: 'QUALIFIED', label: 'مؤهل', color: 'border-cyan-500/40' },
  { status: 'PROPOSAL_SENT', label: 'عرض مرسل', color: 'border-violet-500/40' },
  { status: 'NEGOTIATION', label: 'تفاوض', color: 'border-orange-500/40' },
  { status: 'WON', label: 'مكتمل ✓', color: 'border-green-500/40' },
  { status: 'LOST', label: 'خسارة', color: 'border-red-500/40' },
]

export function SalesView() {
  const [opportunities, setOpportunities] = useState<Opportunity[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [editingOpportunity, setEditingOpportunity] = useState<Opportunity | null>(null)
  const [activeTab, setActiveTab] = useState<'pipeline' | 'messages'>('pipeline')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/sales/opportunities')
      if (res.ok) { const d = await res.json(); setOpportunities(d.opportunities ?? []) }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const totalValue = opportunities.filter(o => o.status === 'WON').reduce((s, o) => s + (o.value_egp ?? 0), 0)
  const pipelineValue = opportunities.filter(o => !['WON','LOST','NOT_INTERESTED'].includes(o.status)).reduce((s, o) => s + (o.value_egp ?? 0), 0)

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">المبيعات</h2>
          <p className="text-sm text-slate-500">Pipeline الفرص وتوليد رسائل المبيعات</p>
        </div>
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setActiveTab('messages')}>
            <MessageSquare className="h-4 w-4" /> توليد رسالة
          </Button>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> فرصة جديدة
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-500 mb-1">قيمة الـ Pipeline</p>
          <p className="text-xl font-bold text-cyan-400">{formatCurrency(pipelineValue)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-500 mb-1">صفقات مكتملة</p>
          <p className="text-xl font-bold text-green-400">{formatCurrency(totalValue)}</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
          <p className="text-xs text-slate-500 mb-1">فرص مفتوحة</p>
          <p className="text-xl font-bold text-slate-100">{opportunities.filter(o => !['WON','LOST','NOT_INTERESTED'].includes(o.status)).length}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-800">
        {[['pipeline','Pipeline الفرص'],['messages','توليد الرسائل']].map(([v,l]) => (
          <button key={v} onClick={() => setActiveTab(v as 'pipeline'|'messages')}
            className={cn('px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              activeTab === v ? 'border-cyan-500 text-cyan-300' : 'border-transparent text-slate-500 hover:text-slate-300'
            )}>{l}</button>
        ))}
      </div>

      {activeTab === 'pipeline' && (
        <div>
          {loading ? (
            <div className="h-48 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />
          ) : opportunities.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <TrendingUp className="h-12 w-12 text-slate-700" />
              <div className="text-center">
                <p className="text-slate-400 font-medium">لا توجد فرص بعد</p>
                <p className="text-slate-600 text-sm mt-1">ابدأ بإضافة فرصة بيع جديدة</p>
              </div>
              <Button size="sm" onClick={() => setShowModal(true)}><Plus className="h-4 w-4" /> فرصة جديدة</Button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <div className="flex gap-3 min-w-max">
                {STATUS_PIPELINE.map(col => (
                  <div key={col.status} className={cn('w-56 rounded-xl border bg-slate-900/30', col.color)}>
                    <div className="px-3 py-2.5 border-b border-slate-800 flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-300">{col.label}</span>
                      <span className="text-[10px] text-slate-600 bg-slate-800 rounded-full px-1.5 py-0.5">
                        {opportunities.filter(o => o.status === col.status).length}
                      </span>
                    </div>
                    <div className="p-2 space-y-2 min-h-32">
                      {opportunities.filter(o => o.status === col.status).map(opp => (
                        <button
                          key={opp.id}
                          type="button"
                          onClick={() => setEditingOpportunity(opp)}
                          className="w-full rounded-lg border border-slate-800 bg-slate-900 p-3 text-right hover:border-cyan-500/40 transition-colors"
                        >
                          <p className="text-xs font-medium text-slate-200 line-clamp-2">{opp.title}</p>
                          {opp.value_egp && (
                            <p className="text-[10px] text-cyan-400 mt-1 flex items-center gap-1">
                              <DollarSign className="h-3 w-3" />{formatCurrency(opp.value_egp)}
                            </p>
                          )}
                          {opp.expected_close_date && (
                            <p className="text-[10px] text-slate-600 mt-1 flex items-center gap-1">
                              <Clock className="h-3 w-3" />{formatDate(opp.expected_close_date)}
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'messages' && <MessageGenerator />}

      {showModal && (
        <OpportunityModal
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load() }}
        />
      )}
      {editingOpportunity && (
        <OpportunityModal
          initialData={editingOpportunity}
          onClose={() => setEditingOpportunity(null)}
          onSaved={() => { setEditingOpportunity(null); load() }}
        />
      )}
    </div>
  )
}

function MessageGenerator() {
  const [form, setForm] = useState({ business_name: '', business_type: '', problem: '', service: '', tone: 'friendly' })
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  async function generate(e: React.FormEvent) {
    e.preventDefault()
    if (!form.business_name || !form.business_type) return
    setLoading(true); setMessage(null)
    try {
      const res = await fetch('/api/ai/generate-message', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form)
      })
      if (res.ok) { const d = await res.json(); setMessage(d.message) }
    } finally { setLoading(false) }
  }

  function copyMessage() {
    if (message) { navigator.clipboard.writeText(message); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      <div className="space-y-4">
        <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 flex gap-3">
          <Sparkles className="h-5 w-5 text-cyan-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-cyan-300">توليد رسالة واتساب بالذكاء الاصطناعي</p>
            <p className="text-xs text-slate-400 mt-0.5">المسودة فقط — الإرسال يتطلب موافقة وتكامل WhatsApp</p>
          </div>
        </div>
        <form onSubmit={generate} className="space-y-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">اسم العمل *</label>
            <input required value={form.business_name} onChange={e => setForm(f=>({...f,business_name:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="محل الأزياء الحديثة" />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">نوع العمل *</label>
            <input required value={form.business_type} onChange={e => setForm(f=>({...f,business_type:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="محل ملابس / عيادة / صيدلية..." />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">المشكلة المحتملة</label>
            <input value={form.problem} onChange={e => setForm(f=>({...f,problem:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="إدارة المخزون يدوياً..." />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">الخدمة المقترحة</label>
            <input value={form.service} onChange={e => setForm(f=>({...f,service:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="نظام POS وإدارة مخزون" />
          </div>
          <Button type="submit" loading={loading} className="w-full gap-2">
            <Sparkles className="h-4 w-4" /> توليد رسالة
          </Button>
        </form>
      </div>

      <div>
        {message ? (
          <div className="rounded-xl border border-slate-700 bg-slate-900 h-full flex flex-col">
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
              <p className="text-xs font-semibold text-slate-300">الرسالة المقترحة</p>
              <Button size="icon-sm" variant="ghost" onClick={copyMessage}>
                {copied ? <CheckCircle2 className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
              </Button>
            </div>
            <div className="flex-1 p-4">
              <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">{message}</p>
            </div>
            <div className="px-4 pb-4">
              <div className="flex items-center gap-2 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-2.5">
                <AlertCircle className="h-4 w-4 text-yellow-400 flex-shrink-0" />
                <p className="text-[10px] text-slate-400">مسودة فقط — راجع قبل الإرسال</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-700 h-full flex items-center justify-center">
            <div className="text-center p-8">
              <MessageSquare className="h-10 w-10 text-slate-700 mx-auto mb-3" />
              <p className="text-sm text-slate-500">الرسالة ستظهر هنا</p>
              <p className="text-xs text-slate-700 mt-1">أدخل بيانات العميل وانقر توليد</p>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function OpportunityModal({ onClose, onSaved, initialData }: {
  onClose: () => void
  onSaved: () => void
  initialData?: Opportunity
}) {
  const isEdit = Boolean(initialData?.id)
  const [form, setForm] = useState({
    title: initialData?.title ?? '',
    description: initialData?.description ?? '',
    value_egp: initialData?.value_egp === undefined ? '' : String(initialData.value_egp),
    probability: String(initialData?.probability ?? 50),
    status: initialData?.status ?? 'NEW',
    expected_close_date: initialData?.expected_close_date ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    setError(null)
    try {
      const payload = {
        ...form,
        description: form.description.trim() || (isEdit ? null : undefined),
        value_egp: form.value_egp ? Number(form.value_egp) : (isEdit ? null : undefined),
        probability: Number(form.probability),
        expected_close_date: form.expected_close_date || (isEdit ? null : undefined),
      }
      const response = await fetch(
        isEdit ? `/api/sales/opportunities/${initialData?.id}` : '/api/sales/opportunities',
        {
          method: isEdit ? 'PATCH' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        }
      )
      if (!response.ok) {
        const result = await response.json().catch(() => ({}))
        throw new Error(result.error ?? 'تعذر حفظ الفرصة')
      }
      onSaved()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حدث خطأ أثناء الحفظ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">{isEdit ? 'تعديل فرصة البيع' : 'فرصة بيع جديدة'}</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{error}</div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">عنوان الفرصة *</label>
            <input required value={form.title} onChange={e => setForm(f=>({...f,title:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="موقع تجارة إلكترونية لمحل الأزياء" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">القيمة (ج.م)</label>
              <input type="number" min="0" value={form.value_egp} onChange={e => setForm(f=>({...f,value_egp:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="0" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">احتمالية ({form.probability}%)</label>
              <input type="range" min="0" max="100" value={form.probability} onChange={e => setForm(f=>({...f,probability:e.target.value}))}
                className="w-full mt-2 accent-cyan-500" />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الحالة</label>
              <select value={form.status} onChange={e => setForm(f=>({...f,status:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="NEW">جديد</option>
                <option value="CONTACTED">تم التواصل</option>
                <option value="REPLIED">رد العميل</option>
                <option value="QUALIFIED">مؤهل</option>
                <option value="INTERESTED">مهتم</option>
                <option value="MEETING_REQUESTED">طلب اجتماع</option>
                <option value="PROPOSAL_SENT">عرض مرسل</option>
                <option value="NEGOTIATION">تفاوض</option>
                <option value="WON">مكتمل</option>
                <option value="LOST">خسارة</option>
                <option value="NOT_INTERESTED">غير مهتم</option>
                <option value="FOLLOW_UP_LATER">متابعة لاحقًا</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ الإغلاق المتوقع</label>
              <input type="date" value={form.expected_close_date} onChange={e => setForm(f=>({...f,expected_close_date:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
            </div>
          </div>
          <div className="flex gap-3">
            <Button type="submit" loading={loading} className="flex-1">{isEdit ? 'حفظ التعديلات' : 'إضافة الفرصة'}</Button>
            {isEdit && (
              <Button
                type="button"
                variant="danger"
                loading={deleting}
                onClick={async () => {
                  if (!confirm('هل تريد حذف فرصة البيع نهائيًا؟')) return
                  setDeleting(true)
                  setError(null)
                  try {
                    const response = await fetch(`/api/sales/opportunities/${initialData?.id}`, { method: 'DELETE' })
                    if (!response.ok) {
                      const result = await response.json().catch(() => ({}))
                      throw new Error(result.error ?? 'تعذر حذف الفرصة')
                    }
                    onSaved()
                  } catch (cause) {
                    setError(cause instanceof Error ? cause.message : 'تعذر حذف الفرصة')
                  } finally {
                    setDeleting(false)
                  }
                }}
              >حذف</Button>
            )}
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
