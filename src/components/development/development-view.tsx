'use client'

import { useState } from 'react'
import { Code2, GitBranch, FileCode, Lightbulb, CheckCircle2, AlertTriangle, Copy, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

type DevTab = 'assistant' | 'review' | 'architecture'

const QUICK_ACTIONS = [
  { label: 'اشرح هذا الكود', prompt: 'اشرح هذا الكود بالتفصيل:\n\n', icon: FileCode },
  { label: 'ابحث عن الأخطاء', prompt: 'افحص هذا الكود وحدد الأخطاء والمشاكل المحتملة:\n\n', icon: AlertTriangle },
  { label: 'حسّن الأداء', prompt: 'كيف يمكن تحسين أداء هذا الكود؟\n\n', icon: Sparkles },
  { label: 'اقترح اختبارات', prompt: 'اقترح test cases مناسبة لهذه الوظيفة:\n\n', icon: CheckCircle2 },
]

const TECH_STACK = [
  { name: 'Next.js 16', role: 'Frontend + API', status: 'active' },
  { name: 'TypeScript', role: 'اللغة الأساسية', status: 'active' },
  { name: 'Tailwind CSS', role: 'التصميم', status: 'active' },
  { name: 'Supabase', role: 'قاعدة البيانات + Auth', status: 'active' },
  { name: 'Groq AI', role: 'الوكلاء الذكيون', status: 'pending' },
  { name: 'Vercel', role: 'النشر', status: 'planned' },
]

export function DevelopmentView() {
  const [activeTab, setActiveTab] = useState<DevTab>('assistant')
  const [code, setCode] = useState('')
  const [prompt, setPrompt] = useState('')
  const [result, setResult] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [copied, setCopied] = useState(false)

  async function analyze() {
    if (!prompt.trim() && !code.trim()) return
    setLoading(true)
    setResult(null)

    try {
      const finalPrompt = prompt + (code ? '\n\n```\n' + code + '\n```' : '')
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: finalPrompt }],
        }),
      })
      const data = await res.json()
      if (data.content) setResult(data.content)
      else if (data.error) setResult('⚠️ ' + data.error)
    } finally {
      setLoading(false)
    }
  }

  function copy() {
    if (result) { navigator.clipboard.writeText(result); setCopied(true); setTimeout(() => setCopied(false), 2000) }
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">وحدة التطوير</h2>
          <p className="text-sm text-slate-500">مساعد الكود، مراجعة المعمار، توثيق تقني</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-800">
        {([
          ['assistant', 'مساعد الكود', Code2],
          ['review', 'مراجعة المعمار', GitBranch],
          ['architecture', 'Stack التقني', FileCode],
        ] as [DevTab, string, React.ComponentType<{className?: string}>][]).map(([v, l, Icon]) => (
          <button key={v} onClick={() => setActiveTab(v)}
            className={cn('flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px',
              activeTab === v ? 'border-cyan-500 text-cyan-300' : 'border-transparent text-slate-500 hover:text-slate-300'
            )}>
            <Icon className="h-4 w-4" />{l}
          </button>
        ))}
      </div>

      {/* Code Assistant */}
      {activeTab === 'assistant' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-4">
            {/* Quick actions */}
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">إجراءات سريعة</p>
              <div className="grid grid-cols-2 gap-2">
                {QUICK_ACTIONS.map((a, i) => (
                  <button key={i} onClick={() => setPrompt(a.prompt)}
                    className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-xs text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-all text-right">
                    <a.icon className="h-3.5 w-3.5 flex-shrink-0 text-cyan-400" />
                    {a.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Prompt input */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">سؤالك أو طلبك</label>
              <textarea value={prompt} onChange={e => setPrompt(e.target.value)}
                rows={3}
                className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none resize-none"
                placeholder="مثال: كيف أحسّن أداء هذه الدالة؟" />
            </div>

            {/* Code input */}
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">الكود (اختياري)</label>
              <textarea value={code} onChange={e => setCode(e.target.value)}
                rows={8}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-300 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none resize-none font-mono"
                placeholder="// الصق الكود هنا..." />
            </div>

            <Button onClick={analyze} loading={loading} disabled={!prompt.trim() && !code.trim()} className="w-full gap-2">
              <Sparkles className="h-4 w-4" />
              {loading ? 'جارٍ التحليل...' : 'تحليل بالذكاء الاصطناعي'}
            </Button>
          </div>

          {/* Result */}
          <div className="rounded-xl border border-slate-800 bg-slate-950 flex flex-col min-h-64">
            {result ? (
              <>
                <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800">
                  <span className="text-xs font-semibold text-slate-400">النتيجة — Developer Agent</span>
                  <button onClick={copy} className="text-slate-500 hover:text-slate-200 transition-colors">
                    {copied ? <CheckCircle2 className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                  </button>
                </div>
                <div className="flex-1 p-4 overflow-y-auto">
                  <p className="text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">{result}</p>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <div className="text-center p-8">
                  <Code2 className="h-10 w-10 text-slate-800 mx-auto mb-3" />
                  <p className="text-sm text-slate-600">النتيجة ستظهر هنا</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Architecture Review */}
      {activeTab === 'review' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-4 flex items-center gap-2">
              <GitBranch className="h-4 w-4 text-violet-400" />
              معمار MAGIXA AI
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  layer: 'Frontend', color: 'border-cyan-500/40',
                  items: ['Next.js 15 App Router', 'React Server Components', 'Tailwind CSS', 'TypeScript strict'],
                },
                {
                  layer: 'Backend', color: 'border-violet-500/40',
                  items: ['Next.js API Routes', 'Zod validation', 'Supabase RLS', 'Audit logs'],
                },
                {
                  layer: 'AI Layer', color: 'border-orange-500/40',
                  items: ['Vercel AI SDK', 'Groq LPU (مجاني)', 'Multi-agent routing', 'Approval engine'],
                },
              ].map((section, i) => (
                <div key={i} className={cn('rounded-lg border p-4', section.color, 'bg-slate-950/50')}>
                  <p className="text-xs font-bold text-slate-300 uppercase tracking-wider mb-3">{section.layer}</p>
                  {section.items.map((item, j) => (
                    <p key={j} className="text-xs text-slate-400 flex items-center gap-1.5 mb-1.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-50" />{item}
                    </p>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {/* API endpoints summary */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">API Endpoints المتاحة</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {[
                'GET/POST /api/projects', 'PATCH/DELETE /api/projects/[id]',
                'GET/POST /api/tasks', 'PATCH/DELETE /api/tasks/[id]',
                'GET/POST /api/crm/leads', 'PATCH/DELETE /api/crm/leads/[id]',
                'GET/POST /api/crm/customers', 'GET/POST /api/finance',
                'GET/POST /api/knowledge', 'GET/POST /api/approvals',
                'POST /api/approvals/[id]/decide', 'GET/POST /api/content',
                'GET/POST /api/sales/opportunities', 'GET/POST /api/team',
                'POST /api/ai/chat', 'POST /api/ai/research-leads',
                'POST /api/ai/generate-message', 'GET /api/dashboard/stats',
                'GET /api/reports', 'PATCH /api/settings',
              ].map((ep, i) => {
                const method = ep.split(' ')[0]
                const path = ep.split(' ')[1]
                return (
                  <div key={i} className="flex items-center gap-2 text-xs py-1 border-b border-slate-800/50 last:border-0">
                    <span className={cn('font-mono font-bold text-[10px] rounded px-1.5 py-0.5',
                      method.includes('GET') ? 'bg-blue-500/20 text-blue-300' :
                      method.includes('POST') ? 'bg-green-500/20 text-green-300' :
                      method.includes('PATCH') ? 'bg-yellow-500/20 text-yellow-300' :
                      'bg-red-500/20 text-red-300'
                    )}>{method.split('/')[0]}</span>
                    <span className="font-mono text-slate-400">{path}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      )}

      {/* Tech Stack */}
      {activeTab === 'architecture' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {TECH_STACK.map((tech, i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4">
                <div className={cn('h-2.5 w-2.5 rounded-full flex-shrink-0',
                  tech.status === 'active' ? 'bg-green-400' :
                  tech.status === 'pending' ? 'bg-yellow-400' : 'bg-slate-600'
                )} />
                <div className="flex-1">
                  <p className="text-sm font-semibold text-slate-200">{tech.name}</p>
                  <p className="text-xs text-slate-500">{tech.role}</p>
                </div>
                <span className={cn('text-[10px] rounded-full border px-2 py-0.5',
                  tech.status === 'active' ? 'border-green-500/30 text-green-400' :
                  tech.status === 'pending' ? 'border-yellow-500/30 text-yellow-400' :
                  'border-slate-600 text-slate-500'
                )}>
                  {tech.status === 'active' ? 'نشط' : tech.status === 'pending' ? 'معلّق' : 'مخطط'}
                </span>
              </div>
            ))}
          </div>

          {/* Security checklist */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
            <h3 className="text-sm font-semibold text-slate-200 mb-3">Security Checklist</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {[
                ['Row-Level Security (RLS)', true],
                ['Auth middleware على كل route', true],
                ['Zod validation لكل API input', true],
                ['Soft delete بدل hard delete', true],
                ['Audit logs لكل عملية', true],
                ['Finance محمية بـ admin role', true],
                ['Approval engine مع hash integrity', true],
                ['Secrets في .env.local فقط', true],
                ['Rate limiting', false],
                ['CSRF protection', false],
              ].map(([item, done], i) => (
                <div key={i} className="flex items-center gap-2 text-xs py-1">
                  <CheckCircle2 className={cn('h-3.5 w-3.5 flex-shrink-0', done ? 'text-green-400' : 'text-slate-700')} />
                  <span className={cn(done ? 'text-slate-300' : 'text-slate-600')}>{item as string}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
