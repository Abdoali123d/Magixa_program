'use client'

import { useState } from 'react'
import { Bot, MapPin, Sparkles, Lightbulb, Info } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface ResearchIdea {
  business_name: string
  business_category: string
  location?: string
  potential_problem: string
  suggested_service: string
  confidence_score: number
  notes?: string
  verified?: false
  result_kind?: 'sector_idea'
}

const SECTORS = ['ملابس وأزياء', 'إلكترونيات', 'مطاعم وكافيهات', 'عيادات وصيدليات', 'تعليم وتدريب', 'صالات رياضية', 'متاجر تجزئة', 'استيراد وتصدير', 'عقارات']

export function LeadsResearchView() {
  const [query, setQuery] = useState('')
  const [sector, setSector] = useState('')
  const [city, setCity] = useState('الإسكندرية')
  const [results, setResults] = useState<ResearchIdea[]>([])
  const [searching, setSearching] = useState(false)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    if (!query.trim() && !sector) return

    setSearching(true)
    setResults([])
    setNotice('')
    setError('')

    try {
      const res = await fetch('/api/ai/research-leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, sector, city }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'تعذر إنشاء اقتراحات الآن.')
      setResults(data.leads ?? [])
      setNotice(data.message ?? '')
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع.')
    } finally {
      setSearching(false)
    }
  }

  const suitabilityColor = (score: number) => {
    if (score >= 75) return 'text-green-400'
    if (score >= 50) return 'text-yellow-400'
    return 'text-slate-400'
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/5 p-4">
        <Info className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-amber-300">اقتراح قطاعات — وليس بحثًا مباشرًا عن شركات</p>
          <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">
            الذكاء الاصطناعي يقترح أنواع أنشطة ومشكلات محتملة فقط. لا يتصفح الإنترنت ولا يتحقق من وجود محل أو شركة بعينها، ولا ينشئ بيانات اتصال.
          </p>
        </div>
      </div>

      <form onSubmit={handleSearch} className="rounded-xl border border-slate-800 bg-slate-900/50 p-5 space-y-4">
        <h3 className="text-sm font-semibold text-slate-200">توليد أفكار لقطاعات مناسبة</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">المدينة المستهدفة</label>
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
              placeholder="مثال: أنشطة تعتمد على طلبات السوشيال ميديا..."
              maxLength={500}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none" />
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          <Button type="submit" loading={searching} className="gap-2">
            <Bot className="h-4 w-4" />
            {searching ? 'جارٍ توليد الأفكار...' : 'اقترح قطاعات'}
          </Button>
          <p className="text-xs text-slate-600">كل اقتراح يحتاج تحققًا ميدانيًا قبل التواصل</p>
        </div>
      </form>

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {notice && (
        <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3 text-xs text-cyan-200">
          {notice}
        </div>
      )}

      {results.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-3">
            <p className="text-sm font-semibold text-slate-200">{results.length} أفكار لقطاعات محتملة</p>
            <p className="text-xs text-slate-500">ليست Leads مؤكدة</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {results.map((idea, index) => (
              <div key={index} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Lightbulb className="h-4 w-4 text-amber-400" />
                      <p className="text-sm font-semibold text-slate-200">{idea.business_name}</p>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">{idea.business_category}</p>
                  </div>
                  <span className={cn('text-xs font-semibold whitespace-nowrap', suitabilityColor(idea.confidence_score))}>
                    ملاءمة {idea.confidence_score}%
                  </span>
                </div>

                <span className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                  <MapPin className="h-3 w-3" />مدينة مستهدفة: {idea.location ?? city}
                </span>

                <div className="rounded-lg border border-slate-800 bg-slate-950 p-2.5 space-y-1">
                  <p className="text-[10px] text-slate-500">تحدٍ محتمل في القطاع:</p>
                  <p className="text-xs text-slate-300">{idea.potential_problem}</p>
                  <p className="text-[10px] text-slate-500 mt-1">خدمة MAGIXA المقترحة:</p>
                  <p className="text-xs text-cyan-300">{idea.suggested_service}</p>
                </div>

                {idea.notes && <p className="text-[11px] text-slate-500">{idea.notes}</p>}

                <div className="rounded-lg border border-amber-500/15 bg-amber-500/5 p-3 text-xs text-amber-200/80">
                  ابحث عن نشاط فعلي في هذا القطاع، وتحقق من بياناته واحتياجه أولًا. بعد التحقق أضفه يدويًا إلى CRM؛ لن يتم حفظ هذه الفكرة كعميل تلقائيًا.
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {results.length === 0 && !searching && !error && (
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
          <p className="text-sm font-semibold text-slate-300 mb-3">طريقة الاستخدام</p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { step: '1', title: 'حدد المدينة والقطاع', desc: 'اختر نوع الأنشطة التي تريد استهدافها' },
              { step: '2', title: 'ولّد أفكارًا', desc: 'احصل على مشكلات محتملة وحلول مناسبة لكل قطاع' },
              { step: '3', title: 'تحقق من نشاط حقيقي', desc: 'ابحث عن منشأة فعلية وتأكد من بياناتها قبل إضافتها يدويًا إلى CRM' },
            ].map((step, index) => (
              <div key={index} className="flex gap-3">
                <span className="flex-shrink-0 h-7 w-7 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 text-sm font-bold">{step.step}</span>
                <div>
                  <p className="text-xs font-semibold text-slate-300">{step.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
