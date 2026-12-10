'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Plus, Megaphone, Target, Lightbulb, TrendingUp, X,
  Pencil, Trash2, AlertCircle, RefreshCw,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn, formatDate } from '@/lib/utils'

interface Campaign {
  id: string
  name: string
  objective: string | null
  platform: string
  status: 'draft' | 'active' | 'paused' | 'ended'
  start_date: string | null
  end_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
  created_by: string
  can_manage: boolean
}

type CampaignForm = {
  name: string
  objective: string
  platform: string
  status: Campaign['status']
  start_date: string
  end_date: string
  notes: string
}

const PLATFORMS = ['فيسبوك', 'إنستغرام', 'لينكدإن', 'تيك توك', 'واتساب', 'عضوي / محتوى', 'متعدد']
const OBJECTIVES = ['زيادة الوعي', 'جذب عملاء محتملين', 'تعزيز المبيعات', 'بناء المجتمع', 'عرض خدمة جديدة']

const STATUS_CFG: Record<Campaign['status'], { label: string; color: string }> = {
  draft: { label: 'مسودة', color: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  active: { label: 'نشطة', color: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  paused: { label: 'موقوفة', color: 'bg-yellow-500/15 text-yellow-300 border-yellow-500/30' },
  ended: { label: 'منتهية', color: 'bg-slate-500/15 text-slate-400 border-slate-500/30' },
}

const STRATEGY_CARDS = [
  { icon: Target, title: 'السوق المستهدف', desc: 'الشركات الصغيرة والمتوسطة في الإسكندرية ومصر', color: 'text-cyan-400' },
  { icon: Lightbulb, title: 'التمييز', desc: 'حلول عملية بأسعار مناسبة مع دعم محلي وفهم حقيقي للسوق المصري', color: 'text-violet-400' },
  { icon: TrendingUp, title: 'القنوات المقترحة', desc: 'فيسبوك — لينكدإن — واتساب — محتوى تعليمي — إحالات', color: 'text-green-400' },
  { icon: Megaphone, title: 'الرسالة الأساسية', desc: 'نحول عمليات شركتك إلى نظام رقمي ذكي يوفر وقتك ويزيد مبيعاتك', color: 'text-orange-400' },
]

export function MarketingView() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [campaignEditor, setCampaignEditor] = useState<Campaign | null | undefined>(undefined)
  const [activeTab, setActiveTab] = useState<'strategy' | 'campaigns'>('strategy')

  const loadCampaigns = useCallback(async () => {
    setLoading(true)
    setLoadError('')
    try {
      const response = await fetch('/api/marketing/campaigns', { cache: 'no-store' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'تعذر تحميل الحملات.')
      setCampaigns(result.campaigns ?? [])
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'تعذر تحميل الحملات.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.resolve().then(() => {
      if (active) void loadCampaigns()
    })
    return () => {
      active = false
    }
  }, [loadCampaigns])

  function handleSaved(campaign: Campaign) {
    setCampaigns(current => {
      const exists = current.some(item => item.id === campaign.id)
      return exists
        ? current.map(item => item.id === campaign.id ? campaign : item)
        : [campaign, ...current]
    })
    setCampaignEditor(undefined)
    setActionError('')
    setActiveTab('campaigns')
  }

  async function handleDelete(campaign: Campaign) {
    if (!window.confirm(`هل تريد حذف حملة "${campaign.name}"؟`)) return

    setDeletingId(campaign.id)
    setActionError('')
    try {
      const response = await fetch(`/api/marketing/campaigns/${campaign.id}`, { method: 'DELETE' })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'تعذر حذف الحملة.')
      setCampaigns(current => current.filter(item => item.id !== campaign.id))
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'تعذر حذف الحملة.')
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">التسويق</h2>
          <p className="text-sm text-slate-500">الاستراتيجية والحملات والمحتوى</p>
        </div>
        <Button size="sm" onClick={() => { setCampaignEditor(null); setActiveTab('campaigns') }}>
          <Plus className="h-4 w-4" /> حملة جديدة
        </Button>
      </div>

      <div className="flex gap-1 border-b border-slate-800">
        {[['strategy', 'الاستراتيجية'], ['campaigns', 'الحملات']].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setActiveTab(value as 'strategy' | 'campaigns')}
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              activeTab === value
                ? 'border-cyan-500 text-cyan-300'
                : 'border-transparent text-slate-500 hover:text-slate-300'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'strategy' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/5 to-violet-500/5 p-5">
            <h3 className="text-base font-semibold text-slate-100 mb-1">استراتيجية MAGIXA التسويقية</h3>
            <p className="text-sm text-slate-400">
              التركيز على النمو العضوي والمحتوى التعليمي وبناء الثقة — لا ميزانيات إعلانية مفترضة.
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {STRATEGY_CARDS.map((card, index) => (
              <div key={index} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex gap-3">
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
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">أفكار محتوى لـ MAGIXA</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {[
                { platform: 'فيسبوك', ideas: ['5 مشاكل شائعة عند إدارة المخزون يدوياً', 'قبل وبعد: إدارة المبيعات مع وبدون نظام', 'كيف تختار نظامًا يناسب حجم نشاطك؟'] },
                { platform: 'لينكدإن', ideas: ['لماذا الشركات المصرية تحتاج CRM؟', 'متى يحتاج المشروع إلى ERP؟', 'دروس من بناء برمجيات للأعمال'] },
                { platform: 'إنستغرام', ideas: ['خلف الكواليس: يوم في MAGIXA', 'تحويل شيت Excel إلى نظام منظم', 'نصيحة تقنية سريعة (Reel 30 ثانية)'] },
              ].map((item, index) => (
                <div key={index} className="rounded-lg border border-slate-800 p-3">
                  <p className="text-xs font-semibold text-cyan-400 mb-2">{item.platform}</p>
                  {item.ideas.map((idea, ideaIndex) => (
                    <p key={ideaIndex} className="text-xs text-slate-400 mb-1 flex gap-1.5">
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
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-sm text-slate-500">{campaigns.length} حملة محفوظة</p>
            <Button size="sm" variant="secondary" onClick={() => void loadCampaigns()} loading={loading}>
              <RefreshCw className="h-4 w-4" /> تحديث
            </Button>
          </div>

          {(loadError || actionError) && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-500/20 bg-red-500/5 p-3 text-sm text-red-300">
              <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
              <span>{loadError || actionError}</span>
              {loadError && <button onClick={() => void loadCampaigns()} className="underline mr-auto">إعادة المحاولة</button>}
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[1, 2, 3, 4].map(index => (
                <div key={index} className="h-32 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />
              ))}
            </div>
          ) : loadError ? null : campaigns.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-4 rounded-xl border border-slate-800 bg-slate-900/30">
              <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                <Megaphone className="h-8 w-8 text-slate-700" />
              </div>
              <div className="text-center">
                <p className="text-slate-400 font-medium">لا توجد حملات محفوظة بعد</p>
                <p className="text-slate-600 text-sm mt-1">أنشئ حملة جديدة وسيتم حفظها في قاعدة بيانات المؤسسة.</p>
              </div>
              <Button size="sm" onClick={() => setCampaignEditor(null)}>
                <Plus className="h-4 w-4" /> إنشاء أول حملة
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {campaigns.map(campaign => (
                <div key={campaign.id} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-200 break-words">{campaign.name}</p>
                      <p className="text-xs text-slate-500 mt-1">{campaign.platform}{campaign.objective ? ` · ${campaign.objective}` : ''}</p>
                    </div>
                    <span className={cn('inline-flex flex-shrink-0 items-center rounded-full border px-2 py-0.5 text-[10px] font-medium', STATUS_CFG[campaign.status]?.color)}>
                      {STATUS_CFG[campaign.status]?.label ?? campaign.status}
                    </span>
                  </div>
                  {(campaign.start_date || campaign.end_date) && (
                    <p className="text-xs text-slate-500 mt-3">
                      {campaign.start_date ? formatDate(campaign.start_date) : 'بدون بداية'}
                      {' — '}
                      {campaign.end_date ? formatDate(campaign.end_date) : 'بدون نهاية'}
                    </p>
                  )}
                  {campaign.notes && <p className="text-xs leading-relaxed text-slate-400 mt-2 whitespace-pre-wrap">{campaign.notes}</p>}
                  {campaign.can_manage && (
                    <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-slate-800">
                      <button
                        onClick={() => setCampaignEditor(campaign)}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/10"
                      >
                        <Pencil className="h-3.5 w-3.5" /> تعديل
                      </button>
                      <button
                        onClick={() => void handleDelete(campaign)}
                        disabled={deletingId === campaign.id}
                        className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs text-red-300 hover:bg-red-500/10 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> {deletingId === campaign.id ? 'جارٍ الحذف...' : 'حذف'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {campaignEditor !== undefined && (
        <CampaignModal
          key={campaignEditor?.id ?? 'new-campaign'}
          initialCampaign={campaignEditor}
          onClose={() => setCampaignEditor(undefined)}
          onSaved={handleSaved}
        />
      )}
    </div>
  )
}

function CampaignModal({
  initialCampaign,
  onClose,
  onSaved,
}: {
  initialCampaign: Campaign | null
  onClose: () => void
  onSaved: (campaign: Campaign) => void
}) {
  const [form, setForm] = useState<CampaignForm>({
    name: initialCampaign?.name ?? '',
    objective: initialCampaign?.objective ?? '',
    platform: initialCampaign?.platform ?? '',
    status: initialCampaign?.status ?? 'draft',
    start_date: initialCampaign?.start_date ?? '',
    end_date: initialCampaign?.end_date ?? '',
    notes: initialCampaign?.notes ?? '',
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (loading) return

    setLoading(true)
    setError('')
    const payload = {
      ...form,
      name: form.name.trim(),
      objective: form.objective.trim() || null,
      start_date: form.start_date || null,
      end_date: form.end_date || null,
      notes: form.notes.trim() || null,
    }

    try {
      const url = initialCampaign
        ? `/api/marketing/campaigns/${initialCampaign.id}`
        : '/api/marketing/campaigns'
      const response = await fetch(url, {
        method: initialCampaign ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error ?? 'تعذر حفظ الحملة.')
      if (!result.campaign) throw new Error('لم يصل تأكيد حفظ الحملة من الخادم.')
      onSaved(result.campaign as Campaign)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'تعذر حفظ الحملة.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">{initialCampaign ? 'تعديل الحملة' : 'حملة تسويقية جديدة'}</h2>
          <button type="button" onClick={onClose} aria-label="إغلاق" className="text-slate-500 hover:text-slate-200">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم الحملة *</label>
            <input
              required minLength={2} maxLength={200} value={form.name}
              onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="مثال: حملة تعريف بخدمة SellFast"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">المنصة *</label>
              <select
                required value={form.platform}
                onChange={event => setForm(current => ({ ...current, platform: event.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
              >
                <option value="">اختر...</option>
                {PLATFORMS.map(platform => <option key={platform} value={platform}>{platform}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">الهدف</label>
              <select
                value={form.objective}
                onChange={event => setForm(current => ({ ...current, objective: event.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
              >
                <option value="">اختر...</option>
                {OBJECTIVES.map(objective => <option key={objective} value={objective}>{objective}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الحالة</label>
            <select
              value={form.status}
              onChange={event => setForm(current => ({ ...current, status: event.target.value as Campaign['status'] }))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
            >
              {Object.entries(STATUS_CFG).map(([status, config]) => <option key={status} value={status}>{config.label}</option>)}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ البداية</label>
              <input
                type="date" value={form.start_date}
                onChange={event => setForm(current => ({ ...current, start_date: event.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">تاريخ النهاية</label>
              <input
                type="date" min={form.start_date || undefined} value={form.end_date}
                onChange={event => setForm(current => ({ ...current, end_date: event.target.value }))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">ملاحظات</label>
            <textarea
              value={form.notes} maxLength={2000}
              onChange={event => setForm(current => ({ ...current, notes: event.target.value }))}
              rows={3}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
              placeholder="تفاصيل الحملة..."
            />
          </div>
          {error && (
            <p role="alert" className="rounded-lg border border-red-500/20 bg-red-500/5 p-3 text-xs text-red-300">{error}</p>
          )}
          <div className="flex gap-3">
            <Button type="submit" loading={loading} disabled={loading || !form.name.trim() || !form.platform} className="flex-1">
              {initialCampaign ? 'حفظ التعديلات' : 'إنشاء الحملة'}
            </Button>
            <Button type="button" variant="secondary" disabled={loading} onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
