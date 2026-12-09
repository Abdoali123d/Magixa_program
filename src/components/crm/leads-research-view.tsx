'use client'

import { useState } from 'react'
import { UserSearch, Bot, MapPin, Globe, Phone, AlertCircle, Plus, CheckCircle2, XCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ResearchResult {
  business_name: string
  business_category: string
  location: string
  website?: string
  phone?: string
  potential_problem: string
  suggested_service: string
  confidence_score: number
  source_url?: string
  notes?: string
}

const SECTORS = ['ملابس وأزياء', 'إلكترونيات', 'مطاعم وكافيهات', 'عيادات وصيدليات', 'تعليم وتدريب', 'صالات رياضية', 'متاجر تجزئة', 'استيراد وتصدير', 'عقارات']

export function LeadsResearchView() {
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('')
  const [city, setCity] = useState('الإسكندرية')
  const [results, setResults] = useState<ResearchResult[]>([])
  const [searching, setSearching] = useState(false)
  const [savingId, setSavingId] = useState<number | null>(null)
  const [savedIds, setSavedIds] = useState<Set<number>>(new Set())

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim() && !sector) return
    setSearching(true)
    setResults([])

    try {
      const res = await fetch('/api/ai/research-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, sector, city }),
      })
      if (res.ok) {
        const d = await res.json()
        setResults(d.leads ?? [])
      }
    } finally { setSearching(false) }
  }

  async function saveLead(result: ResearchResult, index: number) {
    setSavingId(index)
    try {
      const res = await fetch('/api/crm/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_name: result.business_name,
          business_category: result.business_category,
          location: result.location,
          website: result.website,
          phone: result.phone,
          potential_problem: result.potential_problem,
          suggested_service: result.suggested_service,
          confidence_score: result.confidence_score,
          notes: result.notes,
        }),
      })
      if (res.ok || res.status === 409) {
        setSavedIds(prev => new Set([...prev, index]))
      }
    } finally { setSavingId(null) }
  }

  const confidenceColor = (score: number) => {
    if (score >= 75) return 'text-green-400'
    if (score >= 50) return 'text-yellow-400'
    return 'text-red-400'
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-start gap-3 rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <Sparkles className="h-5 w-5 text-cyan-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-cyan-300">بحث العملاء المحتملين بالذكاء الاصطناعي</p>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            يستخدم Lead Research Agent للبحث عن أعمال محتملة. النتائج مقترحة فقط — تحقق قبل التواصل.
            يتطلب OPENAI_API_KEY.
          </p>
        </div>
      </div>

      {/* Search form */}
      <form onSubmit={handleSearch} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-200">بحث عن عملاء محتملين</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="md:col-span-1">
            <label className="block text-xs font-medium text-slate-400 mb-1.5">المدينة</label>
            <select value={city} onChange={e => setCity(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
              <option>الإسكندرية</option>
              <option>القاهرة</option>
              <option>الجيزة</option>
              <option>المنصورة</option>
              <option>طنطا</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">القطاع</label>
            <select value={sector} onChange={e => setSector(e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
              <option value="">كل القطاعات</option>
              {SECTORS.map(s => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">وصف إضافي</label>
            <input value={query} onChange={e => setQuery(e.target.value)}
              placeholder="مثال: محلات ملابس بدون موقع..."
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none" />
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Button type="submit" loading={searching} className="gap-2">
            <Bot className="h-4 w-4" />
            {searching ? 'جارٍ البحث...' : 'ابحث بالذكاء الاصطناعي'}
          </Button>
          <p className="text-xs text-slate-600">النتائج مقترحة — تحقق قبل الحفظ</p>
        </div>
      </form>

      {/* Results */}
      {results.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-slate-200">{results.length} نتيجة محتملة</p>
            <p className="text-xs text-slate-500">احفظ من تثق فيه فقط</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.map((r, i) => (
              <div key={i} className={cn('rounded-xl border p-4 flex flex-col gap-3 transition-all',
                savedIds.has(i) ? 'border-green-500/30 bg-green-500/5' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
              )}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-200">{r.business_name}</p>
                    <p className="text-xs text-slate-500">{r.business_category}</p>
                  </div>
                  <span className={cn('text-xs font-semibold', confidenceColor(r.confidence_score))}>
                    {r.confidence_score}%
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                    <MapPin className="h-3 w-3" />{r.location}
                  </span>
                  {r.website && (
                    <a href={r.website} target="_blank" rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[10px] text-cyan-400 hover:text-cyan-300">
                      <Globe className="h-3 w-3" />{r.website.replace(/https?:\/\//, '').slice(0,30)}
                    </a>
                  )}
                  {r.phone && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                      <Phone className="h-3 w-3" />{r.phone}
                    </span>
                  )}
                </div>

                <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-1">
                  <p className="text-[10px] text-slate-500">المشكلة المحتملة:</p>
                  <p className="text-xs text-slate-300">{r.potential_problem}</p>
                  <p className="text-[10px] text-slate-500 mt-1">الخدمة المقترحة:</p>
                  <p className="text-xs text-cyan-300">{r.suggested_service}</p>
                </div>

                {savedIds.has(i) ? (
                  <div className="flex items-center gap-1.5 text-xs text-green-400">
                    <CheckCircle2 className="h-4 w-4" /> تم الحفظ في CRM
                  </div>
                ) : (
                  <Button size="sm" variant="secondary"
                    loading={savingId === i}
                    onClick={() => saveLead(r, i)}
                    className="gap-1.5"
                  >
                    <Plus className="h-3.5 w-3.5" /> حفظ في CRM
                  </Button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* How it works */}
      {results.length === 0 && !searching && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <p className="text-sm font-semibold text-slate-300 mb-3">كيف يعمل البحث؟</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step: '1', title: 'تحديد القطاع والمدينة', desc: 'اختر نوع العمل والموقع الجغرافي' },
              { step: '2', title: 'تحليل الذكاء الاصطناعي', desc: 'الوكيل يبحث ويقترح أعمالاً محتملة بناءً على معايير MAGIXA' },
              { step: '3', title: 'مراجعة وحفظ', desc: 'تحقق من النتائج واحفظ المناسب في CRM' },
            ].map((s, i) => (
              <div key={i} className="flex gap-3">
                <span className="flex-shrink-0 h-7 w-7 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 text-sm font-bold">{s.step}</span>
                <div>
                  <p className="text-xs font-semibold text-slate-300">{s.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
