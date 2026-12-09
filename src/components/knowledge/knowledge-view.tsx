'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, BookOpen, Search, Lock, Tag, Trash2, Edit2, ChevronDown, ChevronUp, X, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, cn } from '@/lib/utils'

interface Doc {
  id: string
  title: string
  content: string
  category?: string
  tags?: string[]
  is_confidential: boolean
  created_at: string
  updated_at: string
}

const CATEGORIES = ['ملف الشركة', 'الخدمات', 'العلامة التجارية', 'التسعير', 'التوثيق التقني', 'سكريبت المبيعات', 'قرارات داخلية', 'أخرى']

export function KnowledgeView() {
  const [docs, setDocs] = useState<Doc[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [expanded, setExpanded] = useState<string | null>(null)
  const [showModal, setShowModal] = useState(false)
  const [editDoc, setEditDoc] = useState<Doc | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async (q = '') => {
    setLoading(true)
    try {
      const res = await fetch(`/api/knowledge${q ? `?q=${encodeURIComponent(q)}` : ''}`)
      if (res.ok) {
        const d = await res.json()
        setDocs(d.documents ?? [])
      }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = docs.filter(d =>
    category === 'all' || d.category === category
  )

  async function handleDelete(id: string) {
    if (!confirm('حذف هذا المستند؟')) return
    setDeleting(id)
    await fetch(`/api/knowledge/${id}`, { method: 'DELETE' })
    setDeleting(null)
    load()
  }

  const handleSearch = (val: string) => { setSearch(val); load(val) }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Top */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-slate-100">قاعدة المعرفة</h2>
          <p className="text-sm text-slate-500">{docs.length} مستند — مرجع مركزي لفريق MAGIXA</p>
        </div>
        <Button size="sm" onClick={() => { setEditDoc(null); setShowModal(true) }}>
          <Plus className="h-4 w-4" /> مستند جديد
        </Button>
      </div>

      {/* Controls */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            value={search} onChange={e => handleSearch(e.target.value)}
            placeholder="بحث في المستندات..."
            className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
        <select
          value={category} onChange={e => setCategory(e.target.value)}
          className="h-9 rounded-lg border border-slate-700 bg-slate-900 px-3 text-sm text-slate-300 focus:border-cyan-500 focus:outline-none"
        >
          <option value="all">كل الفئات</option>
          {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
      </div>

      {/* Docs */}
      {loading ? (
        <div className="space-y-3">
          {[1,2,3].map(i => <div key={i} className="h-20 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <BookOpen className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {docs.length === 0 ? 'قاعدة المعرفة فارغة' : 'لا توجد نتائج'}
            </p>
            <p className="text-slate-600 text-sm mt-1">
              أضف معلومات الشركة والخدمات وسكريبت المبيعات لمساعدة الوكلاء
            </p>
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> إضافة مستند
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map(doc => (
            <div key={doc.id} className="rounded-xl border border-slate-800 bg-slate-900/50 hover:border-slate-700 transition-colors">
              <div
                className="flex items-center gap-3 px-4 py-3.5 cursor-pointer"
                onClick={() => setExpanded(expanded === doc.id ? null : doc.id)}
              >
                <BookOpen className="h-4 w-4 text-cyan-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-slate-200 truncate">{doc.title}</span>
                    {doc.is_confidential && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-orange-500/30 bg-orange-500/10 px-1.5 py-0.5 text-[10px] text-orange-300">
                        <Lock className="h-2.5 w-2.5" /> سري
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-3 mt-0.5">
                    {doc.category && (
                      <span className="text-[10px] text-slate-500">{doc.category}</span>
                    )}
                    {(doc.tags ?? []).slice(0, 3).map(tag => (
                      <span key={tag} className="inline-flex items-center gap-0.5 text-[10px] text-slate-600">
                        <Tag className="h-2.5 w-2.5" /> {tag}
                      </span>
                    ))}
                    <span className="text-[10px] text-slate-700">{formatDate(doc.updated_at)}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <button
                    onClick={e => { e.stopPropagation(); setEditDoc(doc); setShowModal(true) }}
                    className="text-slate-600 hover:text-cyan-400 transition-colors p-1"
                  >
                    <Edit2 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={e => { e.stopPropagation(); handleDelete(doc.id) }}
                    disabled={deleting === doc.id}
                    className="text-slate-600 hover:text-red-400 transition-colors p-1"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                  {expanded === doc.id ? <ChevronUp className="h-4 w-4 text-slate-500" /> : <ChevronDown className="h-4 w-4 text-slate-500" />}
                </div>
              </div>
              {expanded === doc.id && (
                <div className="px-4 pb-4 border-t border-slate-800 pt-3">
                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-wrap">{doc.content}</p>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {showModal && (
        <DocModal
          doc={editDoc}
          categories={CATEGORIES}
          onClose={() => { setShowModal(false); setEditDoc(null) }}
          onSaved={() => { setShowModal(false); setEditDoc(null); load() }}
        />
      )}
    </div>
  )
}

function DocModal({ doc, categories, onClose, onSaved }: {
  doc: Doc | null
  categories: string[]
  onClose: () => void
  onSaved: () => void
}) {
  const isEdit = !!doc?.id
  const [form, setForm] = useState({
    title: doc?.title ?? '',
    content: doc?.content ?? '',
    category: doc?.category ?? '',
    tags: (doc?.tags ?? []).join(', '),
    is_confidential: doc?.is_confidential ?? false,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set(key: string, val: string | boolean) { setForm(f => ({ ...f, [key]: val })) }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.title.trim() || !form.content.trim()) { setError('العنوان والمحتوى مطلوبان'); return }
    setLoading(true); setError(null)

    const tags = form.tags.split(',').map(t => t.trim()).filter(Boolean)

    try {
      const url = isEdit ? `/api/knowledge/${doc.id}` : '/api/knowledge'
      const method = isEdit ? 'PATCH' : 'POST'
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, tags }),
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
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-900 z-10">
          <h2 className="text-base font-semibold text-slate-100">
            {isEdit ? 'تعديل المستند' : 'مستند جديد'}
          </h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">العنوان *</label>
            <input
              required value={form.title} onChange={e => set('title', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="عنوان المستند..."
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الفئة</label>
              <select value={form.category} onChange={e => set('category', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="">اختر...</option>
                {categories.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">التاغات (مفصولة بفاصلة)</label>
              <input value={form.tags} onChange={e => set('tags', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="تسويق, مبيعات, ..." />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">المحتوى *</label>
            <textarea
              required value={form.content} onChange={e => set('content', e.target.value)}
              rows={10}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none font-mono leading-relaxed"
              placeholder="محتوى المستند..."
            />
          </div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox" checked={form.is_confidential}
              onChange={e => set('is_confidential', e.target.checked)}
              className="rounded border-slate-600 bg-slate-800 text-cyan-500"
            />
            <span className="text-sm text-slate-400 flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" /> مستند سري (للمديرين فقط)
            </span>
          </label>
          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">
              {isEdit ? 'حفظ' : 'إضافة المستند'}
            </Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
