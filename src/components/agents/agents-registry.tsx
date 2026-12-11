'use client'

import { useCallback, useEffect, useState } from 'react'
import { Bot, Shield, AlertTriangle, CheckCircle2, XCircle, RefreshCw, Clock3, History } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'

type Agent = {
  id: string
  name: string
  slug: string
  description: string | null
  permission_level: 'owner' | 'admin' | 'member'
  status: 'active' | 'disabled' | 'error'
  last_active_at: string | null
}

type Execution = {
  id: string
  agent_id: string
  agent_name: string
  status: 'running' | 'completed' | 'failed' | 'cancelled'
  input: { task?: string }
  error_message: string | null
  tokens_used: number | null
  started_at: string
  completed_at: string | null
}

type RegistryResponse = {
  agents: Agent[]
  history: Execution[]
  canManage: boolean
}

const statusLabels: Record<Agent['status'], string> = {
  active: 'نشط',
  disabled: 'معطّل',
  error: 'خطأ',
}

const executionLabels: Record<Execution['status'], string> = {
  running: 'قيد التشغيل',
  completed: 'اكتمل',
  failed: 'فشل',
  cancelled: 'أُلغي',
}

function formatDate(value: string | null) {
  if (!value) return 'لم يعمل بعد'
  return new Intl.DateTimeFormat('ar-EG', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Cairo',
  }).format(new Date(value))
}

export function AgentsRegistry() {
  const [data, setData] = useState<RegistryResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [changing, setChanging] = useState<string | null>(null)

  const loadRegistry = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch('/api/agents', { cache: 'no-store' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'تعذر تحميل سجل الوكلاء')
      setData(payload as RegistryResponse)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    fetch('/api/agents', { cache: 'no-store' })
      .then(async response => {
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error ?? 'تعذر تحميل سجل الوكلاء')
        if (active) setData(payload as RegistryResponse)
      })
      .catch(err => {
        if (active) setError(err instanceof Error ? err.message : 'حدث خطأ غير متوقع')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function toggleAgent(agent: Agent) {
    const nextStatus = agent.status === 'active' ? 'disabled' : 'active'
    setChanging(agent.id)
    setError('')
    try {
      const response = await fetch('/api/agents', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agent_id: agent.id, status: nextStatus }),
      })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'تعذر تغيير حالة الوكيل')
      await loadRegistry()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تغيير حالة الوكيل')
    } finally {
      setChanging(null)
    }
  }

  const agents = data?.agents ?? []
  const history = data?.history ?? []

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">سجل الوكلاء الذكيين</h2>
          <p className="mt-1 text-sm text-slate-500">
            {loading ? 'جارٍ تحميل الوكلاء...' : agents.length + ' وكيل مسجل في المؤسسة'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadRegistry()}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          تحديث البيانات
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {!loading && !error && agents.length === 0 && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-4 text-sm text-amber-200">
          لا يوجد وكلاء مهيؤون لهذه المؤسسة. طبّق migrations من 001 إلى 009 أولاً.
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {agents.map(agent => (
          <Card key={agent.id} className="transition-colors hover:border-slate-700">
            <CardContent className="p-4">
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800">
                    <Bot className="h-4 w-4 text-cyan-400" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-slate-100">{agent.name}</p>
                    <p className="text-[10px] text-slate-500">{agent.slug}</p>
                  </div>
                </div>
                <Badge variant={agent.status === 'active' ? 'green' : agent.status === 'error' ? 'red' : 'default'}>
                  {agent.status === 'active' ? <CheckCircle2 className="h-3 w-3" /> : agent.status === 'error' ? <AlertTriangle className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                  {statusLabels[agent.status]}
                </Badge>
              </div>

              <p className="mb-3 min-h-10 text-xs leading-relaxed text-slate-400">
                {agent.description || 'لا يوجد وصف مسجل لهذا الوكيل.'}
              </p>

              <div className="mb-3 flex items-center gap-1.5">
                <Shield className="h-3 w-3 text-slate-600" />
                <span className="text-[10px] text-slate-500">
                  الصلاحية المطلوبة: {agent.permission_level === 'member' ? 'عضو' : agent.permission_level === 'admin' ? 'مدير' : 'مالك'}
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-slate-800 pt-3">
                <span className="flex items-center gap-1 text-[10px] text-slate-500">
                  <Clock3 className="h-3 w-3" />
                  {formatDate(agent.last_active_at)}
                </span>
                {data?.canManage && (
                  <button
                    type="button"
                    onClick={() => void toggleAgent(agent)}
                    disabled={changing === agent.id}
                    className="rounded-lg border border-slate-700 px-2.5 py-1.5 text-[11px] text-slate-200 hover:border-cyan-500/40 hover:bg-cyan-500/5 disabled:opacity-50"
                  >
                    {changing === agent.id ? 'جارٍ الحفظ...' : agent.status === 'active' ? 'تعطيل الوكيل' : 'تفعيل الوكيل'}
                  </button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="mb-4 flex items-center gap-2">
            <History className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-slate-100">سجل تشغيل الوكلاء</h3>
            <span className="text-[10px] text-slate-500">آخر {history.length} تشغيل</span>
          </div>

          {loading ? (
            <p className="text-xs text-slate-500">جارٍ تحميل سجل التشغيل...</p>
          ) : history.length === 0 ? (
            <p className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs text-slate-500">
              لا توجد تشغيلات مسجلة حتى الآن.
            </p>
          ) : (
            <div className="space-y-2">
              {history.map(execution => (
                <div key={execution.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-slate-200">{execution.agent_name}</p>
                    <p className="mt-1 truncate text-xs text-slate-500">{execution.input?.task || 'تشغيل بدون وصف'}</p>
                    <p className="mt-1 text-[10px] text-slate-600">{formatDate(execution.started_at)}</p>
                    <p className="mt-1 text-[10px] text-slate-600">
                      {execution.tokens_used === null || execution.tokens_used === undefined
                        ? 'استهلاك الرموز غير متاح من المزود'
                        : `${execution.tokens_used.toLocaleString('ar-EG')} رمز`}
                    </p>
                  </div>
                  <Badge variant={execution.status === 'completed' ? 'green' : execution.status === 'failed' ? 'red' : 'default'}>
                    {executionLabels[execution.status]}
                  </Badge>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
