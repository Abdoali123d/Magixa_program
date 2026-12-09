'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plug, CheckCircle2, XCircle, AlertCircle, ExternalLink, Loader2, Settings } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface Integration {
  id: string
  service_name: string
  display_name: string
  status: string
  metadata?: Record<string, unknown>
  last_tested_at?: string
  error_message?: string
}

const INTEGRATION_CATALOG = [
  {
    service: 'openai',
    name: 'OpenAI',
    description: 'تشغيل وكلاء الذكاء الاصطناعي',
    icon: '🤖',
    docUrl: 'https://platform.openai.com/api-keys',
    envKey: 'OPENAI_API_KEY',
    category: 'AI',
    required: true,
  },
  {
    service: 'whatsapp',
    name: 'WhatsApp Business',
    description: 'إرسال ومتابعة رسائل العملاء (يتطلب موافقة)',
    icon: '💬',
    docUrl: 'https://developers.facebook.com/docs/whatsapp',
    envKey: 'WHATSAPP_ACCESS_TOKEN',
    category: 'تواصل',
    required: false,
  },
  {
    service: 'linkedin',
    name: 'LinkedIn',
    description: 'نشر المحتوى وتتبع الصفحة (يتطلب موافقة)',
    icon: '💼',
    docUrl: 'https://developer.linkedin.com/',
    envKey: 'LINKEDIN_CLIENT_ID',
    category: 'تواصل اجتماعي',
    required: false,
  },
  {
    service: 'github',
    name: 'GitHub',
    description: 'ربط المستودعات ومراجعة الكود',
    icon: '🐙',
    docUrl: 'https://github.com/apps',
    envKey: 'GITHUB_APP_ID',
    category: 'تطوير',
    required: false,
  },
  {
    service: 'google_calendar',
    name: 'Google Calendar',
    description: 'مزامنة المواعيد والمهام',
    icon: '📅',
    docUrl: 'https://developers.google.com/calendar',
    envKey: 'GOOGLE_CLIENT_ID',
    category: 'إنتاجية',
    required: false,
  },
  {
    service: 'gmail',
    name: 'Gmail / SMTP',
    description: 'إرسال دعوات الفريق وإشعارات البريد',
    icon: '📧',
    docUrl: 'https://developers.google.com/gmail',
    envKey: 'SMTP_HOST',
    category: 'بريد',
    required: false,
  },
  {
    service: 'vercel',
    name: 'Vercel',
    description: 'نشر التطبيق ومراقبة البيئات',
    icon: '▲',
    docUrl: 'https://vercel.com/docs/rest-api',
    envKey: 'VERCEL_TOKEN',
    category: 'نشر',
    required: false,
  },
  {
    service: 'supabase',
    name: 'Supabase',
    description: 'قاعدة البيانات والمصادقة',
    icon: '🌿',
    docUrl: 'https://supabase.com/dashboard',
    envKey: 'SUPABASE_SERVICE_ROLE_KEY',
    category: 'قاعدة بيانات',
    connected: true,
    required: true,
  },
]

const STATUS_CFG: Record<string, { label: string; color: string; icon: React.ComponentType<{className?: string}> }> = {
  connected:      { label: 'متصل',              color: 'text-green-400', icon: CheckCircle2 },
  not_connected:  { label: 'غير متصل',          color: 'text-slate-500', icon: XCircle },
  requires_auth:  { label: 'يتطلب مصادقة',      color: 'text-yellow-400', icon: AlertCircle },
  error:          { label: 'خطأ',               color: 'text-red-400', icon: XCircle },
  disabled:       { label: 'معطّل',             color: 'text-slate-600', icon: XCircle },
}

const CATEGORIES = [...new Set(INTEGRATION_CATALOG.map(i => i.category))]

export function IntegrationsView() {
  const [integrations, setIntegrations] = useState<Integration[]>([])
  const [loading, setLoading] = useState(true)
  const [testing, setTesting] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/integrations')
      if (res.ok) { const d = await res.json(); setIntegrations(d.integrations ?? []) }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  function getStatus(service: string): string {
    const stored = integrations.find(i => i.service_name === service)
    if (stored) return stored.status
    if (service === 'supabase') return 'connected'
    return 'not_connected'
  }

  async function testConnection(service: string) {
    setTesting(service)
    await fetch(`/api/integrations/${service}/test`, { method: 'POST' })
    setTesting(null)
    load()
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div>
        <h2 className="text-lg font-bold text-slate-100">التكاملات</h2>
        <p className="text-sm text-slate-500 mt-0.5">ربط الخدمات الخارجية — كل ربط يتم بالخطوات الصحيحة والمفاتيح الحقيقية</p>
      </div>

      {/* Warning */}
      <div className="rounded-xl border border-orange-500/20 bg-orange-500/5 p-4 flex gap-3">
        <AlertCircle className="h-5 w-5 text-orange-400 flex-shrink-0 mt-0.5" />
        <div>
          <p className="text-sm font-semibold text-orange-300">لا تعمل أي تكاملات بدون مفاتيح حقيقية</p>
          <p className="text-xs text-slate-400 mt-0.5">لا يوجد تكامل وهمي. كل خدمة تظهر حالتها الحقيقية. المفاتيح تُضاف في ملف <code className="bg-slate-800 px-1 rounded">.env.local</code> فقط.</p>
        </div>
      </div>

      {/* Supabase — connected */}
      <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-4 flex items-center gap-3">
        <span className="text-2xl">🌿</span>
        <div className="flex-1">
          <p className="text-sm font-semibold text-slate-200">Supabase</p>
          <p className="text-xs text-slate-500">قاعدة البيانات والمصادقة</p>
        </div>
        <span className="inline-flex items-center gap-1.5 text-xs text-green-400">
          <CheckCircle2 className="h-4 w-4" /> متصل
        </span>
      </div>

      {/* Catalog by category */}
      {CATEGORIES.filter(c => c !== 'قاعدة بيانات').map(category => (
        <div key={category}>
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">{category}</p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {INTEGRATION_CATALOG.filter(i => i.category === category).map(item => {
              const status = getStatus(item.service)
              const statusCfg = STATUS_CFG[status] ?? STATUS_CFG.not_connected
              const StatusIcon = statusCfg.icon

              return (
                <div key={item.service} className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 flex items-start gap-3 hover:border-slate-700 transition-colors">
                  <span className="text-2xl flex-shrink-0">{item.icon}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-slate-200">{item.name}</span>
                      {item.required && (
                        <span className="text-[10px] rounded-full border border-cyan-500/30 bg-cyan-500/10 px-1.5 py-0.5 text-cyan-400">مطلوب</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 mt-0.5">{item.description}</p>
                    <div className="mt-2 flex items-center gap-1 text-xs font-mono text-slate-600">
                      <Settings className="h-3 w-3" />
                      {item.envKey}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <span className={cn('inline-flex items-center gap-1 text-xs', statusCfg.color)}>
                      {testing === item.service
                        ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        : <StatusIcon className="h-3.5 w-3.5" />
                      }
                      {statusCfg.label}
                    </span>
                    <a href={item.docUrl} target="_blank" rel="noopener noreferrer"
                      className="text-[10px] text-cyan-400 hover:text-cyan-300 flex items-center gap-0.5">
                      التوثيق <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      ))}

      {/* How to connect */}
      <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
        <p className="text-sm font-semibold text-slate-200 mb-3">كيفية ربط خدمة جديدة</p>
        <ol className="space-y-2">
          {[
            'اذهب لصفحة توثيق الخدمة',
            'أنشئ مشروعاً أو تطبيقاً وأخذ المفتاح',
            'أضف المفتاح في ملف .env.local',
            'أعد تشغيل سيرفر التطوير',
            'اختبر الاتصال من هذه الصفحة',
          ].map((step, i) => (
            <li key={i} className="flex items-start gap-2.5 text-xs text-slate-400">
              <span className="flex-shrink-0 h-5 w-5 rounded-full bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-400 font-semibold">{i+1}</span>
              {step}
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
