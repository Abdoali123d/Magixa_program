'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, CalendarDays, MessageCircle, Clock, CheckCircle2, X, AlertCircle, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, cn } from '@/lib/utils'

interface ContentItem {
  id: string
  platform: string
  body: string
  caption?: string
  cta?: string
  hashtags?: string[]
  language: string
  status: string
  scheduled_at?: string
  objective?: string
  hook?: string
  created_at: string
}

const PLATFORM_CFG: Record<string, { label: string; color: string; bg: string; icon: React.ComponentType<{className?: string}> }> = {
  facebook:  { label: 'فيسبوك',   color: 'text-blue-400',   bg: 'bg-blue-500/10 border-blue-500/30',   icon: MessageCircle },
  instagram: { label: 'إنستغرام', color: 'text-pink-400',   bg: 'bg-pink-500/10 border-pink-500/30',   icon: MessageCircle },
  linkedin:  { label: 'لينكدإن',  color: 'text-blue-300',   bg: 'bg-blue-400/10 border-blue-400/30',   icon: MessageCircle },
  tiktok:    { label: 'تيك توك',  color: 'text-slate-200',  bg: 'bg-slate-500/10 border-slate-500/30', icon: MessageCircle },
  threads:   { label: 'ثريدز',    color: 'text-slate-300',  bg: 'bg-slate-500/10 border-slate-500/30', icon: MessageCircle },
}

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:     { label: 'مسودة',    color: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
  review:    { label: 'مراجعة',   color: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  approved:  { label: 'مكتمل',   color: 'bg-green-500/15 text-green-300 border-green-500/30' },
  scheduled: { label: 'مجدول',   color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  published: { label: 'منشور',   color: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  archived:  { label: 'مؤرشف',   color: 'bg-slate-600/15 text-slate-500 border-slate-600/30' },
}

export function ContentCalendar() {
  const [items, setItems] = useState<ContentItem[]>([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [filterPlatform, setFilterPlatform] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/content')
      if (res.ok) { const d = await res.json(); setItems(d.items ?? []) }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  const filtered = items.filter(i => {
    return (filterPlatform === 'all' || i.platform === filterPlatform) &&
           (filterStatus === 'all' || i.status === filterStatus)
  })

  const counts = { draft: 0, review: 0, approved: 0, scheduled: 0, published: 0 }
  items.forEach(i => { if (i.status in counts) counts[i.status as keyof typeof counts]++ })

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">تقويم المحتوى</h2>
          <p className="text-sm text-slate-500">{items.length} قطعة محتوى — النشر يتطلب موافقة</p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-lg border border-slate-700 overflow-hidden">
            {(['grid','list'] as const).map(v => (
              <button key={v} onClick={() => setView(v)}
                className={cn('px-3 py-1.5 text-xs font-medium transition-colors',
                  view === v ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
                )}>{v === 'grid' ? 'شبكة' : 'قائمة'}</button>
            ))}
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> محتوى جديد
          </Button>
        </div>
      </div>

      {/* Stats */}
      <div className="flex gap-2 flex-wrap">
        {Object.entries(STATUS_CFG).map(([s, cfg]) => (
          <button key={s} onClick={() => setFilterStatus(s === filterStatus ? 'all' : s)}
            className={cn('rounded-full px-3 py-1 text-[10px] font-medium border transition-all',
              filterStatus === s ? cfg.color : 'border-slate-800 text-slate-600 hover:text-slate-400'
            )}>
            {cfg.label} ({counts[s as keyof typeof counts] ?? 0})
          </button>
        ))}
      </div>

      {/* Platform filter */}
      <div className="flex gap-2 flex-wrap">
        <button onClick={() => setFilterPlatform('all')}
          className={cn('rounded-full px-3 py-1 text-xs font-medium border transition-colors',
            filterPlatform === 'all' ? 'bg-slate-700 border-slate-600 text-slate-100' : 'border-slate-800 text-slate-500 hover:text-slate-300'
          )}>الكل</button>
        {Object.entries(PLATFORM_CFG).map(([p, cfg]) => (
          <button key={p} onClick={() => setFilterPlatform(p)}
            className={cn('rounded-full px-3 py-1 text-xs font-medium border transition-colors',
              filterPlatform === p ? cfg.bg + ' ' + cfg.color : 'border-slate-800 text-slate-500 hover:text-slate-300'
            )}>{cfg.label}</button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1,2,3].map(i => <div key={i} className="h-48 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <CalendarDays className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {items.length === 0 ? 'لا يوجد محتوى بعد' : 'لا توجد نتائج'}
            </p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بكتابة أول قطعة محتوى أو استخدم وكيل الذكاء الاصطناعي</p>
          </div>
          <Button size="sm" onClick={() => setShowModal(true)}><Plus className="h-4 w-4" /> محتوى جديد</Button>
        </div>
      ) : view === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(item => {
            const platCfg = PLATFORM_CFG[item.platform]
            const PlatIcon = platCfg?.icon ?? MessageCircle
            return (
              <div key={item.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 hover:border-slate-700 transition-colors flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className={cn('inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-[10px] font-medium', platCfg?.bg)}>
                    <PlatIcon className={cn('h-3 w-3', platCfg?.color)} />
                    <span className={platCfg?.color}>{platCfg?.label}</span>
                  </span>
                  <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[item.status]?.color)}>
                    {STATUS_CFG[item.status]?.label}
                  </span>
                </div>
                {item.hook && <p className="text-xs font-semibold text-slate-300 line-clamp-1">🎯 {item.hook}</p>}
                <p className="text-xs text-slate-400 line-clamp-3 leading-relaxed flex-1">{item.body}</p>
                {item.hashtags && item.hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {item.hashtags.slice(0,4).map(h => (
                      <span key={h} className="text-[10px] text-cyan-500">#{h}</span>
                    ))}
                  </div>
                )}
                <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                  {item.scheduled_at ? (
                    <span className="text-[10px] text-slate-500 flex items-center gap-1">
                      <Clock className="h-3 w-3" />{formatDate(item.scheduled_at)}
                    </span>
                  ) : <span />}
                  {item.status === 'approved' && (
                    <span className="text-[10px] text-yellow-400 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> يتطلب موافقة للنشر
                    </span>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/50">
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">المنصة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">المحتوى</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">الحالة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">الموعد</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(item => {
                const platCfg = PLATFORM_CFG[item.platform]
                return (
                  <tr key={item.id} className="border-b border-slate-800/50 hover:bg-slate-900/30 transition-colors">
                    <td className="px-4 py-3">
                      <span className={cn('text-xs font-medium', platCfg?.color)}>{platCfg?.label}</span>
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-300 max-w-xs truncate">{item.body}</td>
                    <td className="px-4 py-3">
                      <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[item.status]?.color)}>
                        {STATUS_CFG[item.status]?.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-500">
                      {item.scheduled_at ? formatDate(item.scheduled_at) : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {showModal && <ContentModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); load() }} />}
    </div>
  )
}

function ContentModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({
    platform: 'facebook', language: 'ar', status: 'draft',
    objective: '', hook: '', body: '', caption: '', cta: '', hashtags: '',
    scheduled_at: '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.body.trim()) { setError('محتوى المنشور مطلوب'); return }
    setLoading(true); setError(null)
    try {
      const payload = {
        ...form,
        hashtags: form.hashtags.split(',').map(h => h.trim().replace('#','')).filter(Boolean),
        scheduled_at: form.scheduled_at || undefined,
      }
      const res = await fetch('/api/content', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload)
      })
      if (!res.ok) { const d = await res.json(); throw new Error(d.error) }
      onSaved()
    } catch (err: unknown) { setError(err instanceof Error ? err.message : 'حدث خطأ') } 
    finally { setLoading(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between p-5 border-b border-slate-800 sticky top-0 bg-slate-900 z-10">
          <h2 className="text-base font-semibold text-slate-100">محتوى جديد</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              <AlertCircle className="h-4 w-4" />{error}
            </div>
          )}
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">المنصة *</label>
              <select value={form.platform} onChange={e => setForm(f=>({...f,platform:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                {Object.entries(PLATFORM_CFG).map(([p,c]) => <option key={p} value={p}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">اللغة</label>
              <select value={form.language} onChange={e => setForm(f=>({...f,language:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الحالة</label>
              <select value={form.status} onChange={e => setForm(f=>({...f,status:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="draft">مسودة</option>
                <option value="review">للمراجعة</option>
                <option value="approved">مكتمل</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الجملة الافتتاحية (Hook)</label>
            <input value={form.hook} onChange={e=>setForm(f=>({...f,hook:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="الجملة التي تجذب الانتباه..." />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">المحتوى الرئيسي *</label>
            <textarea required value={form.body} onChange={e=>setForm(f=>({...f,body:e.target.value}))}
              rows={6} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none leading-relaxed"
              placeholder="اكتب المحتوى هنا..." />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">CTA (دعوة للتصرف)</label>
              <input value={form.cta} onChange={e=>setForm(f=>({...f,cta:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="تواصل معنا..." />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">موعد النشر</label>
              <input type="datetime-local" value={form.scheduled_at} onChange={e=>setForm(f=>({...f,scheduled_at:e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الهاشتاقات (مفصولة بفاصلة)</label>
            <input value={form.hashtags} onChange={e=>setForm(f=>({...f,hashtags:e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="برمجة, تكنولوجيا, مصر" />
          </div>
          <div className="rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-3 flex items-start gap-2">
            <AlertCircle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />
            <p className="text-xs text-slate-400">النشر الفعلي يتطلب ربط المنصة وموافقة صريحة من مركز الموافقات</p>
          </div>
          <div className="flex gap-3">
            <Button type="submit" loading={loading} className="flex-1">حفظ المحتوى</Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
