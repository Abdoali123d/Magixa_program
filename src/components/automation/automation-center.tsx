'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  RefreshCw,
  ShieldCheck,
  Workflow,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { formatDateTime } from '@/lib/utils'

type AutomationRun = {
  id: string
  run_key: string
  schedule_name: string
  status: 'running' | 'completed' | 'failed'
  leads_scanned: number
  proposals_created: number
  tasks_created: number
  error_message: string | null
  started_at: string
  completed_at: string | null
}

type AutomationEvent = {
  id: string
  event_type: string
  event_key: string
  details: Record<string, unknown>
  status: 'detected' | 'claiming' | 'approval_pending' | 'completed' | 'dismissed' | 'error'
  approval_request_id: string | null
  last_error: string | null
  created_at: string
}

type ActionExecution = {
  id: string
  approval_request_id: string
  action_type: string
  status: 'running' | 'completed' | 'failed'
  attempts: number
  result: Record<string, unknown> | null
  error_message: string | null
  started_at: string
  completed_at: string | null
}

type AutomationData = {
  runs: AutomationRun[]
  events: AutomationEvent[]
  actionExecutions: ActionExecution[]
  generatedAt: string
}

const runLabels: Record<AutomationRun['status'], string> = {
  running: 'قيد التشغيل',
  completed: 'اكتمل',
  failed: 'فشل',
}

const eventLabels: Record<AutomationEvent['status'], string> = {
  detected: 'تم الاكتشاف',
  claiming: 'جارٍ المعالجة',
  approval_pending: 'بانتظار الموافقة',
  completed: 'اكتمل',
  dismissed: 'تم التجاهل',
  error: 'يحتاج مراجعة',
}

function statusVariant(status: string): 'green' | 'yellow' | 'red' | 'cyan' | 'default' {
  if (status === 'completed') return 'green'
  if (status === 'failed' || status === 'error') return 'red'
  if (status === 'approval_pending' || status === 'running' || status === 'claiming') return 'yellow'
  if (status === 'detected') return 'cyan'
  return 'default'
}

function detailText(value: unknown, fallback: string): string {
  return typeof value === 'string' && value.trim() ? value : fallback
}

export function AutomationCenter() {
  const [data, setData] = useState<AutomationData | null>(null)
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    else setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/automation', { cache: 'no-store' })
      const payload = await response.json()
      if (!response.ok) throw new Error(payload.error ?? 'تعذر تحميل سجل الأتمتة')
      setData(payload as AutomationData)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حدث خطأ غير متوقع')
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let active = true

    void (async () => {
      try {
        const response = await fetch('/api/automation', { cache: 'no-store' })
        const payload = await response.json()
        if (!response.ok) throw new Error(payload.error ?? 'تعذر تحميل سجل الأتمتة')
        if (active) setData(payload as AutomationData)
      } catch (cause) {
        if (active) {
          setError(cause instanceof Error ? cause.message : 'حدث خطأ غير متوقع')
        }
      } finally {
        if (active) setLoading(false)
      }
    })()

    return () => {
      active = false
    }
  }, [])

  const latestRun = data?.runs[0]
  const pendingApprovals = data?.events.filter(event => event.status === 'approval_pending').length ?? 0
  const completedActions = data?.actionExecutions.filter(action => action.status === 'completed').length ?? 0
  const failedRuns = data?.runs.filter(run => run.status === 'failed').length ?? 0

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">مركز الأتمتة</h2>
          <p className="mt-1 text-sm text-slate-500">متابعة الفحوصات المجدولة والاقتراحات والإجراءات التي تمت الموافقة عليها</p>
        </div>
        <button
          type="button"
          onClick={() => void load(true)}
          disabled={loading || refreshing}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-xs text-slate-300 hover:bg-slate-800 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          تحديث البيانات
        </button>
      </div>

      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <div className="flex items-start gap-3">
          <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
          <div className="min-w-0">
            <p className="text-sm font-semibold text-cyan-300">الأتمتة تحت موافقتك</p>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              النظام يرصد العملاء الذين لم تُسجل لهم متابعة منذ 72 ساعة ويقترح مهمة داخلية.
              لا يرسل رسائل ولا ينشر محتوى ولا ينفذ إجراءً خارجيًا. إنشاء المهمة يحتاج موافقة مالك أو مدير.
            </p>
          </div>
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cyan-500/10">
              <Workflow className="h-4 w-4 text-cyan-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{data?.runs.length ?? 0}</p>
              <p className="text-xs text-slate-500">تشغيلات مسجلة</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-yellow-500/10">
              <Clock3 className="h-4 w-4 text-yellow-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{pendingApprovals}</p>
              <p className="text-xs text-slate-500">اقتراحات بانتظار الموافقة</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-green-500/10">
              <CheckCircle2 className="h-4 w-4 text-green-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{completedActions}</p>
              <p className="text-xs text-slate-500">إجراءات داخلية مكتملة</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-3 p-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-red-500/10">
              <AlertCircle className="h-4 w-4 text-red-400" />
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-100">{failedRuns}</p>
              <p className="text-xs text-slate-500">تشغيلات تحتاج مراجعة</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-sm">
            <Activity className="h-4 w-4 text-cyan-400" />
            آخر تشغيل مجدول
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-slate-500">جارٍ تحميل البيانات...</p>
          ) : latestRun ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950 p-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={statusVariant(latestRun.status)}>{runLabels[latestRun.status]}</Badge>
                  <span className="text-xs text-slate-300">{latestRun.schedule_name}</span>
                </div>
                <p className="mt-2 text-[11px] text-slate-500">{formatDateTime(latestRun.started_at)}</p>
                {latestRun.error_message && <p className="mt-1 text-xs text-red-300">{latestRun.error_message}</p>}
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                <span>عملاء: <b className="text-slate-200">{latestRun.leads_scanned}</b></span>
                <span>مقترحات: <b className="text-slate-200">{latestRun.proposals_created}</b></span>
                <span>مهام: <b className="text-slate-200">{latestRun.tasks_created}</b></span>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-800 p-5 text-center">
              <Clock3 className="mx-auto h-6 w-6 text-slate-600" />
              <p className="mt-2 text-sm text-slate-400">لا توجد تشغيلات مسجلة حتى الآن.</p>
              <p className="mt-1 text-xs text-slate-600">يبدأ السجل بعد نشر الجدولة وتطبيق migrations الخاصة بالأتمتة.</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">أحداث الأتمتة والاقتراحات</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-slate-500">جارٍ التحميل...</p>
          ) : !data?.events.length ? (
            <p className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs text-slate-500">لم يتم رصد أحداث بعد.</p>
          ) : (
            <div className="space-y-2">
              {data.events.map(event => (
                <div key={event.id} className="flex flex-col gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-200">{detailText(event.details.business_name, 'حدث متابعة عميل')}</p>
                    <p className="mt-1 text-[10px] text-slate-600">{formatDateTime(event.created_at)}</p>
                    {event.last_error && <p className="mt-1 text-[10px] text-red-300">{event.last_error}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={statusVariant(event.status)}>{eventLabels[event.status]}</Badge>
                    {event.approval_request_id && <Link href="/approvals" className="text-[11px] text-cyan-400 hover:text-cyan-300">فتح الموافقات</Link>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-sm">سجل تنفيذ الإجراءات المعتمدة</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-slate-500">جارٍ التحميل...</p>
          ) : !data?.actionExecutions.length ? (
            <p className="rounded-lg border border-slate-800 bg-slate-950 p-4 text-xs text-slate-500">لا توجد إجراءات تم تنفيذها بعد.</p>
          ) : (
            <div className="space-y-2">
              {data.actionExecutions.map(action => (
                <div key={action.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <div>
                    <p className="text-xs font-medium text-slate-200">إنشاء مهمة داخلية</p>
                    <p className="mt-1 text-[10px] text-slate-600">{formatDateTime(action.started_at)} · محاولات: {action.attempts}</p>
                    {action.error_message && <p className="mt-1 text-[10px] text-red-300">{action.error_message}</p>}
                  </div>
                  <Badge variant={statusVariant(action.status)}>
                    {action.status === 'completed' ? 'اكتمل' : action.status === 'failed' ? 'فشل' : 'قيد التشغيل'}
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
