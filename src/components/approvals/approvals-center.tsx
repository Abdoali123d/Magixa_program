'use client'

import { useState, useEffect, useCallback } from 'react'
import {
  CheckCircle2, XCircle, MessageSquare, Clock,
  AlertTriangle, Shield, Zap, Bell, Loader2
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatDateTime, timeAgo, cn } from '@/lib/utils'
import type { RiskLevel } from '@/types'

interface ActionExecution {
  status: 'running' | 'completed' | 'failed'
  result?: { task_id?: string } | null
  error_message?: string | null
}

interface ApprovalRequest {
  id: string
  action_type: string
  action_description: string
  parameters: Record<string, unknown>
  risk_level: RiskLevel
  reason: string
  expected_outcome: string
  external_service?: string
  status: string
  initiated_by: string
  expires_at?: string
  created_at: string
  action_execution?: ActionExecution[] | ActionExecution | null
}

const RISK_COLORS: Record<RiskLevel, string> = {
  low: 'text-green-400 bg-green-500/10 border-green-500/30',
  medium: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  high: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  critical: 'text-red-400 bg-red-500/10 border-red-500/30',
}

const RISK_LABELS: Record<RiskLevel, string> = {
  low: 'منخفض', medium: 'متوسط', high: 'مرتفع', critical: 'حرج',
}

const LEFT_BORDER: Record<RiskLevel, string> = {
  low: 'border-l-green-500', medium: 'border-l-yellow-500',
  high: 'border-l-orange-500', critical: 'border-l-red-500',
}

export function ApprovalsCenter() {
  const [approvals, setApprovals] = useState<ApprovalRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [deciding, setDeciding] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [statusFilter, setStatusFilter] = useState<string>('pending')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/approvals')
      if (res.ok) {
        const d = await res.json()
        setApprovals(d.approvals ?? [])
      }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function decide(id: string, decision: 'approved' | 'rejected' | 'changes_requested') {
    setDeciding(id)
    try {
      const res = await fetch(`/api/approvals/${id}/decide`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, notes: notes[id] }),
      })
      if (res.ok) load()
    } finally {
      setDeciding(null)
      setNotes(n => { const copy = { ...n }; delete copy[id]; return copy })
    }
  }

  const filtered = approvals.filter(a =>
    statusFilter === 'all' || a.status === statusFilter
  )

  const counts = {
    pending: approvals.filter(a => a.status === 'pending').length,
    approved: approvals.filter(a => a.status === 'approved').length,
    rejected: approvals.filter(a => a.status === 'rejected').length,
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">مركز الموافقات</h2>
          <p className="text-sm text-slate-500">راجع الإجراءات المقترحة وتابع تنفيذها بعد الموافقة</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-green-500/30 bg-green-500/5 px-3 py-2">
          <Shield className="h-4 w-4 text-green-400" />
          <span className="text-xs text-green-300 font-medium">نمط الموافقة مفعّل</span>
        </div>
      </div>

      {/* Principle */}
      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <div className="flex items-start gap-3">
          <Zap className="h-5 w-5 text-cyan-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-cyan-300 mb-1">مبدأ الحكم البشري</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              النظام يكتشف الاحتياجات ويقترح إجراءات داخلية، وأنت توافق قبل التنفيذ.
              الإجراءات الخارجية مثل الرسائل والنشر تظل معطلة حتى ربط مزود رسمي ومراجعة صلاحياته.
            </p>
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-3 gap-3">
        {[
          { key: 'pending', label: 'معلقة', value: counts.pending, color: 'text-yellow-400' },
          { key: 'approved', label: 'موافق عليها', value: counts.approved, color: 'text-green-400' },
          { key: 'rejected', label: 'مرفوضة', value: counts.rejected, color: 'text-red-400' },
        ].map(s => (
          <button
            key={s.key}
            onClick={() => setStatusFilter(s.key)}
            className={cn(
              'rounded-xl border p-4 text-center transition-all',
              statusFilter === s.key ? 'border-cyan-500/40 bg-cyan-500/5' : 'border-slate-800 bg-slate-900/50 hover:border-slate-700'
            )}
          >
            <p className={cn('text-2xl font-bold', s.color)}>{s.value}</p>
            <p className="text-xs text-slate-500 mt-1">{s.label}</p>
          </button>
        ))}
      </div>

      {/* Filter */}
      <div className="flex gap-2">
        {[['all','الكل'],['pending','معلقة'],['approved','موافق عليها'],['rejected','مرفوضة']].map(([v, l]) => (
          <button
            key={v}
            onClick={() => setStatusFilter(v)}
            className={cn('rounded-full px-3 py-1 text-xs font-medium border transition-colors',
              statusFilter === v ? 'bg-slate-700 border-slate-600 text-slate-100' : 'border-slate-800 text-slate-500 hover:text-slate-300'
            )}
          >{l}</button>
        ))}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex justify-center py-12">
          <Loader2 className="h-6 w-6 animate-spin text-slate-500" />
        </div>
      )}

      {/* Empty */}
      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Bell className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {statusFilter === 'pending' ? 'لا توجد موافقات معلقة' : 'لا توجد سجلات'}
            </p>
            <p className="text-slate-600 text-sm mt-1">
              عندما يطلب وكيل تنفيذ إجراء خارجي، سيظهر هنا للمراجعة
            </p>
          </div>
        </div>
      )}

      {/* Approval cards */}
      {!loading && filtered.map(item => {
        const isExpired = item.expires_at && new Date(item.expires_at) < new Date()
        const isPending = item.status === 'pending' && !isExpired

        return (
          <div
            key={item.id}
            className={cn(
              'rounded-xl border border-l-4 bg-slate-900/50',
              LEFT_BORDER[item.risk_level as RiskLevel] ?? 'border-l-slate-500',
              'border-t-slate-800 border-r-slate-800 border-b-slate-800'
            )}
          >
            <div className="p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  {/* Badges */}
                  <div className="flex items-center gap-2 flex-wrap mb-2">
                    <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium', RISK_COLORS[item.risk_level as RiskLevel])}>
                      <AlertTriangle className="h-3 w-3" />
                      خطر {RISK_LABELS[item.risk_level as RiskLevel]}
                    </span>
                    {item.external_service && (
                      <span className="inline-flex items-center rounded-full border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 text-[10px] text-violet-300">
                        {item.external_service}
                      </span>
                    )}
                    <span className={cn(
                      'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium',
                      item.status === 'pending' ? 'border-yellow-500/30 bg-yellow-500/10 text-yellow-300' :
                      item.status === 'approved' ? 'border-green-500/30 bg-green-500/10 text-green-300' :
                      'border-red-500/30 bg-red-500/10 text-red-300'
                    )}>
                      {item.status === 'pending' ? 'معلق' : item.status === 'approved' ? 'موافق عليه' : item.status === 'rejected' ? 'مرفوض' : 'تعديل مطلوب'}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-slate-100">{item.action_description}</h3>
                  <p className="text-xs text-slate-400 mt-1 leading-relaxed">{item.reason}</p>

                  {item.status === 'approved' && item.action_type === 'create_task' && (() => {
                    const execution = Array.isArray(item.action_execution)
                      ? item.action_execution[0]
                      : item.action_execution
                    return (
                      <div className={cn(
                        'mt-3 rounded-lg border px-3 py-2 text-xs',
                        execution?.status === 'completed'
                          ? 'border-green-500/30 bg-green-500/5 text-green-300'
                          : execution?.status === 'failed'
                            ? 'border-red-500/30 bg-red-500/5 text-red-300'
                            : 'border-cyan-500/30 bg-cyan-500/5 text-cyan-300'
                      )}>
                        {execution?.status === 'completed'
                          ? 'تم إنشاء المهمة وربطها بالموافقة.'
                          : execution?.status === 'failed'
                            ? 'الموافقة سُجلت، لكن التنفيذ فشل. سيعيد محرك الأتمتة المحاولة.'
                            : 'تمت الموافقة؛ محرك الأتمتة سيكمل إنشاء المهمة.'}
                      </div>
                    )
                  })()}

                  {/* Parameters */}
                  {Object.keys(item.parameters).length > 0 && (
                    <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3">
                      <p className="text-[10px] text-slate-500 mb-2 font-mono uppercase">المعاملات</p>
                      {Object.entries(item.parameters).map(([k, v]) => (
                        <div key={k} className="flex gap-2 text-xs mb-1">
                          <span className="text-slate-600 font-mono min-w-0">{k}:</span>
                          <span className="text-slate-300 truncate">{String(v)}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-600">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {timeAgo(item.created_at)}
                    </span>
                    {item.expires_at && (
                      <span className={cn('flex items-center gap-1', isExpired ? 'text-red-500' : '')}>
                        <AlertTriangle className="h-3 w-3" />
                        {isExpired ? 'انتهت الصلاحية' : `تنتهي ${formatDateTime(item.expires_at)}`}
                      </span>
                    )}
                  </div>
                </div>

                {/* Action buttons — only for pending */}
                {isPending && (
                  <div className="flex flex-col gap-2 flex-shrink-0">
                    <Button
                      size="sm"
                      onClick={() => decide(item.id, 'approved')}
                      loading={deciding === item.id}
                      className="gap-1.5 text-xs"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      موافقة
                    </Button>
                    <Button
                      size="sm" variant="danger"
                      onClick={() => decide(item.id, 'rejected')}
                      disabled={deciding === item.id}
                      className="gap-1.5 text-xs"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      رفض
                    </Button>
                    <Button
                      size="sm" variant="ghost"
                      onClick={() => decide(item.id, 'changes_requested')}
                      disabled={deciding === item.id}
                      className="gap-1.5 text-xs"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      تعديل
                    </Button>
                  </div>
                )}
              </div>

              {/* Notes input for pending */}
              {isPending && (
                <div className="mt-3">
                  <input
                    value={notes[item.id] ?? ''}
                    onChange={e => setNotes(n => ({ ...n, [item.id]: e.target.value }))}
                    placeholder="ملاحظة (اختياري)..."
                    className="h-8 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 text-xs text-slate-300 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
