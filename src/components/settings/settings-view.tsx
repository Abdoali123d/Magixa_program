'use client'

import { useState, useEffect } from 'react'
import { Settings, Building2, Globe, Clock, Bell, Shield, Key, Save, AlertCircle, CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface OrgSettings {
  name: string
  website: string
  industry: string
  timezone: string
  default_lang: string
}

const TABS = [
  { id: 'org', label: 'المنظمة', icon: Building2 },
  { id: 'ai', label: 'الذكاء الاصطناعي', icon: Key },
  { id: 'security', label: 'الأمان', icon: Shield },
]

export function SettingsView() {
  const [activeTab, setActiveTab] = useState('org')
  const [settings, setSettings] = useState<OrgSettings>({ name: 'MAGIXA', website: 'https://magixa.tech', industry: 'Software Development', timezone: 'Africa/Cairo', default_lang: 'ar' })
  const [loading, setLoading] = useState(false)
  const [saved, setSaved] = useState(false)

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      await fetch('/api/settings', {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(settings)
      })
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } finally { setLoading(false) }
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div>
        <h2 className="text-lg font-bold text-slate-100">الإعدادات</h2>
        <p className="text-sm text-slate-500">إعدادات النظام والمنظمة</p>
      </div>

      <div className="flex gap-1 border-b border-slate-800">
        {TABS.map(t => (
          <button key={t.id} onClick={() => setActiveTab(t.id)}
            className={cn('flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              activeTab === t.id ? 'border-cyan-500 text-cyan-300' : 'border-transparent text-slate-500 hover:text-slate-300'
            )}>
            <t.icon className="h-4 w-4" />{t.label}
          </button>
        ))}
      </div>

      {activeTab === 'org' && (
        <form onSubmit={handleSave} className="max-w-lg space-y-4">
          {saved && (
            <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/10 px-3 py-2.5 text-sm text-green-400">
              <CheckCircle2 className="h-4 w-4" /> تم الحفظ
            </div>
          )}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">اسم المنظمة</label>
            <input value={settings.name} onChange={e => setSettings(s => ({...s, name: e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الموقع الإلكتروني</label>
            <input value={settings.website} onChange={e => setSettings(s => ({...s, website: e.target.value}))}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">المنطقة الزمنية</label>
              <select value={settings.timezone} onChange={e => setSettings(s => ({...s, timezone: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="Africa/Cairo">القاهرة (EET)</option>
                <option value="Asia/Riyadh">الرياض (AST)</option>
                <option value="Asia/Dubai">دبي (GST)</option>
                <option value="UTC">UTC</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">اللغة الافتراضية</label>
              <select value={settings.default_lang} onChange={e => setSettings(s => ({...s, default_lang: e.target.value}))}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none">
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </select>
            </div>
          </div>
          <Button type="submit" loading={loading} size="sm"><Save className="h-4 w-4" /> حفظ الإعدادات</Button>
        </form>
      )}

      {activeTab === 'ai' && (
        <div className="max-w-lg space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3 flex items-center gap-2">
              <Key className="h-4 w-4 text-cyan-400" /> مفاتيح الذكاء الاصطناعي
            </h3>
            <div className="space-y-3">
              {/* Groq */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-300">Groq API Key <span className="text-[10px] text-green-400 ml-2">مجاني تماماً</span></p>
                    <p className="text-xs text-slate-600 font-mono mt-0.5">GROQ_API_KEY في .env.local</p>
                  </div>
                  <a href="https://console.groq.com/keys" target="_blank" rel="noopener noreferrer"
                    className="text-xs text-cyan-400 hover:text-cyan-300 underline flex-shrink-0">احصل عليه</a>
                </div>
              </div>
              {/* OpenAI */}
              <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-slate-300">OpenAI API Key <span className="text-[10px] text-yellow-400 ml-2">مدفوع اختياري</span></p>
                    <p className="text-xs text-slate-600 font-mono mt-0.5">OPENAI_API_KEY في .env.local</p>
                  </div>
                  <a href="https://platform.openai.com/api-keys" target="_blank" rel="noopener noreferrer"
                    className="text-xs text-cyan-400 hover:text-cyan-300 underline flex-shrink-0">platform.openai</a>
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3 space-y-1">
              <p className="text-xs font-semibold text-cyan-300">خطوات التفعيل المجاني (Groq):</p>
              <p className="text-xs text-slate-400">1. سجّل على <span className="font-mono text-cyan-400">console.groq.com</span> (بدون كريدت كارد)</p>
              <p className="text-xs text-slate-400">2. API Keys → Create API Key</p>
              <p className="text-xs text-slate-400">3. أضف في .env.local: <span className="font-mono text-slate-300">GROQ_API_KEY=gsk_...</span></p>
              <p className="text-xs text-slate-400">4. أعد تشغيل: <span className="font-mono text-slate-300">npm run dev</span></p>
            </div>
            <p className="text-xs text-slate-600 mt-2">المفاتيح في .env.local فقط — لا تُخزَّن في قاعدة البيانات</p>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">إعدادات الوكلاء</h3>
            <div className="space-y-3">
              {[
                { label: 'النموذج الافتراضي', value: 'Groq Llama 3.3 / GPT-4o-mini' },
                { label: 'مزود النماذج', value: 'Groq (مجاني) أو OpenAI' },
                { label: 'مهلة التنفيذ', value: '30 ثانية' },
                { label: 'نمط الموافقة', value: 'مفعّل دائماً' },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-800 last:border-0">
                  <span className="text-xs text-slate-400">{s.label}</span>
                  <span className="text-xs text-slate-300 font-mono">{s.value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'security' && (
        <div className="max-w-lg space-y-4">
          <div className="rounded-xl border border-green-500/20 bg-green-500/5 p-5">
            <h3 className="text-sm font-semibold text-green-300 mb-3 flex items-center gap-2">
              <Shield className="h-4 w-4" /> وضع الأمان
            </h3>
            <div className="space-y-3">
              {[
                { label: 'Row-Level Security (RLS)', status: 'مفعّل', ok: true },
                { label: 'مصادقة Supabase Auth', status: 'مفعّل', ok: true },
                { label: 'نمط الموافقة على الإجراءات', status: 'مفعّل', ok: true },
                { label: 'سجل التدقيق', status: 'مفعّل', ok: true },
                { label: 'حماية ضد SQL Injection', status: 'مفعّل (Supabase Parameterized)', ok: true },
                { label: 'تشفير كلمات المرور', status: 'bcrypt (Supabase)', ok: true },
                { label: 'SSL/HTTPS', status: 'مطلوب في الإنتاج', ok: true },
              ].map((s, i) => (
                <div key={i} className="flex items-center justify-between py-2 border-b border-slate-800/50 last:border-0">
                  <span className="text-xs text-slate-400">{s.label}</span>
                  <span className={cn('text-xs flex items-center gap-1', s.ok ? 'text-green-400' : 'text-red-400')}>
                    <CheckCircle2 className="h-3 w-3" />{s.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
