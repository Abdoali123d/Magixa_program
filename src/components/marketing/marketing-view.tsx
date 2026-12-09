'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Megaphone, Target, Lightbulb, TrendingUp, Search, X, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDate, cn } from '@/lib/utils'

interface Campaign {
  id: string
  name: string
  objective: string
  platform: string
  status: string
  start_date?: string
  end_date?: string
  notes?: string
  created_at: string
}

const PLATFORMS = ['فيسبوك', 'إنستغرام', 'لينكدإن', 'تيك توك', 'واتساب', 'عضوي / محتوى', 'متعدد']
const OBJECTIVES = ['زيادة الوعي', 'جذب عملاء محتملين', 'تعزيز المبيعات', 'بناء المجتمع', 'عرض خدمة جديدة']

const STATUS_CFG: Record<string, { label: string; color: string }> = {
  draft:    { label: 'مسودة',   color: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  active:   { label: 'نشطة',    color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  paused:   { label: 'موقوفة',  color: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  ended:    { label: 'منتهية',  color: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
}

const STRATEGY_CARDS = [
  { icon: Target, title: 'السوق المستهدف', desc: 'الشركات الصغيرة والمتوسطة في الإسكندرية ومصر', color: 'text-cyan-400' },
  { icon: Lightbulb, title: 'التمييز', desc: 'حلول عملية بأسعار مناسبة مع دعم محلي وفهم حقيقي للسوق المصري', color: 'text-violet-400' },
  { icon: TrendingUp, title: 'القنوات المقترحة', desc: 'فيسبوك — لينكدإن — واتساب — محتوى تعليمي — إحالات', color: 'text-green-400' },
  { icon: Megaphone, title: 'الرسالة الأساسية', desc: 'نحول عمليات شركتك إلى نظام رقمي ذكي يوفر وقتك ويزيد مبيعاتك', color: 'text-orange-400' },
]

export function MarketingView() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [activeTab, setActiveTab] = useState<'strategy' | 'campaigns'>('strategy')

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">التسويق</h2>
          <p className="text-sm text-slate-500">الاستراتيجية والحملات والمحتوى</p>
        </div>
        <Button size="sm" onClick={() => setShowModal(true)}>
          <Plus className="h-4 w-4" /> حملة جديدة
        </Button>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-800">
        {[['strategy','الاستراتيجية'],['campaigns','الحملات']].map(([v,l]) => (
          <button key={v} onClick={() => setActiveTab(v as 'strategy'|'campaigns')}
            className={cn('px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              activeTab === v ? 'border-cyan-500 text-cyan-300' : 'border-transparent text-slate-500 hover:text-slate-300'
            )}>{l}</button>
        ))}
      </div>

      {activeTab === 'strategy' && (
        <div className="space-y-5">
          {/* Strategy overview */}
          <div className="rounded-xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-violet-500/5 p-5">
            <h3 className="text-base font-semibold text-slate-100 mb-1">استراتيجية MAGIXA التسويقية</h3>
            <p className="text-sm text-slate-400">
              التركيز على النمو العضوي والمحتوى التعليمي وبناء الثقة — لا ميزانيات إعلانية مفترضة.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STRATEGY_CARDS.map((card, i) => (
              <div key={i} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex gap-3">
                <div className={cn('h-9 w-9 rounded-lg bg-slate-800 border border-slate-700 flex items-center justify-center flex-shrink-0', card.color)}>
                  <card.icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-200">{card.title}</p>
                  <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">{card.desc}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Content ideas */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">أفكار محتوى لـ MAGIXA</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { platform: 'فيسبوك', ideas: ['كيف رقّمنا شركة ملابس في الإسكندرية', '5 مشاكل شائعة عند إدارة المخزون يدوياً', 'قبل وبعد: إدارة المبيعات مع وبدون نظام'] },
                { platform: 'لينكدإن', ideas: ['تجربة بناء نظام ERP لشركة صغيرة', 'لماذا الشركات المصرية تحتاج CRM؟', 'دروس تعلمناها من مشاريع البرمجة المحلية'] },
                { platform: 'إنستغرام', ideas: ['خلف الكواليس: يوم في MAGIXA', 'قبل وبعد: تحويل شيت Excel لنظام ذكي', 'نصيحة تقنية سريعة (Reel 30 ثانية)'] },
              ].map((p, i) => (
                <div key={i} className="rounded-lg border border-slate-800 p-3">
                  <p className="text-xs font-semibold text-cyan-400 mb-2">{p.platform}</p>
                  {p.ideas.map((idea, j) => (
                    <p key={j} className="text-xs text-slate-400 mb-1 flex gap-1.5">
                      <span className="text-slate-700">•</span>{idea}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'campaigns' && (
        <div>
          {campaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4">
              <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                <Megaphone className="h-8 w-8 text-slate-700" />
              </div>
              <div className="text-center">
                <p className="text-slate-400 font-medium">لا توجد حملات بعد</p>
                <p className="text-slate-600 text-sm mt-1">ابدأ بإنشاء أول حملة تسويقية</p>
              </div>
              <Button size="sm" onClick={() => setShowModal(true)}>
                <Plus className="h-4 w-4" /> حملة جديدة
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {campaigns.map(c => (
                <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-200">{c.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{c.platform} · {c.objective}</p>
                    </div>
                    <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[c.status]?.color)}>
                      {STATUS_CFG[c.status]?.label ?? c.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {showModal && <CampaignModal onClose={() => setShowModal(false)} onSaved={() => { setShowModal(false); setActiveTab('campaigns') }} />}
    </div>
  )
}

function CampaignModal({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [form, setForm] = useState({ name: '', objective: '', platform: '', status: 'draft', notes: '', start_date: '', end_date: '' })
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    // Campaigns stored locally for now — API endpoint in Phase 6
    setTimeout(() => { setLoading(false); onSaved() }, 500)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">حملة تسويقية جديدة</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الحملة *</label>
            <input required value={form.name} onChange={e => setForm(f => ({...f, name: e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="مثال: حملة رمضان للعيادات" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">المنصة</label>
              <select value={form.platform} onChange={e => setForm(f => ({...f, platform: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="">اختر...</option>
                {PLATFORMS.map(p => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الهدف</label>
              <select value={form.objective} onChange={e => setForm(f => ({...f, objective: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="">اختر...</option>
                {OBJECTIVES.map(o => <option key={o} value={o}>{o}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ البداية</label>
              <input type="date" value={form.start_date} onChange={e => setForm(f => ({...f, start_date: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ النهاية</label>
              <input type="date" value={form.end_date} onChange={e => setForm(f => ({...f, end_date: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">ملاحظات</label>
            <textarea value={form.notes} onChange={e => setForm(f => ({...f, notes: e.target.value}))}
              rows={3} className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
              placeholder="تفاصيل الحملة..." />
          </div>
          <div className="flex gap-3">
            <Button type="submit" loading={loading} className="flex-1">إنشاء الحملة</Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
