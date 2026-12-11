'use client'

import { useState, useEffect } from 'react'
import { BarChart3, TrendingUp, Users, FolderKanban, Wallet, Bot, Loader2 } from 'lucide-react'
import { formatCurrency, formatDate } from '@/lib/utils'

interface ReportData {
  leads: { total: number; by_status: Record<string, number>; this_month: number }
  projects: { total: number; active: number; completed: number; completion_rate: number }
  tasks: { total: number; done: number; overdue: number; completion_rate: number }
  finance: { income: number; expense: number; net: number; transactions: number } | null
  finance_access: boolean
  agents: { executions: number; pending_approvals: number }
  generated_at: string
}

export function ReportsView() {
  const [data, setData] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [period, setPeriod] = useState<'all' | '30d' | '7d'>('all')
  const [loadError, setLoadError] = useState(false)
  const [dataPeriod, setDataPeriod] = useState<'all' | '30d' | '7d' | null>(null)

  useEffect(() => {
    let active = true

    fetch(`/api/reports?period=${period}`)
      .then(async response => {
        if (!response.ok) throw new Error('Report request failed')
        return response.json()
      })
      .then(result => {
        if (!active) return
        setData(result.report ?? null)
        setLoadError(false)
        setDataPeriod(period)
      })
      .catch(() => {
        if (!active) return
        setData(null)
        setLoadError(true)
        setDataPeriod(period)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [period])

  if (loading || dataPeriod !== period) return (
    <div className="flex justify-center py-20">
      <Loader2 className="h-8 w-8 animate-spin text-cyan-500" />
    </div>
  )

  if (!data) return (
    <div className="flex flex-col items-center justify-center py-20 gap-4">
      <BarChart3 className="h-12 w-12 text-slate-700" />
      <p className="text-slate-500">{loadError ? 'تعذر تحميل التقرير. حاول تغيير الفترة أو إعادة تحميل الصفحة.' : 'لا توجد بيانات كافية لإنشاء التقارير'}</p>
    </div>
  )

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">التقارير والتحليلات</h2>
          <p className="text-sm text-slate-500">بيانات حقيقية من قاعدة البيانات — آخر تحديث: {formatDate(data.generated_at)}</p>
        </div>
        <div className="flex gap-2">
          <div className="flex rounded-lg border border-slate-700 overflow-hidden">
            {([['all','الكل'],['30d','30 يوم'],['7d','7 أيام']] as [string, string][]).map(([v,l]) => (
              <button key={v} onClick={() => setPeriod(v as typeof period)}
                className={`px-3 py-1.5 text-xs font-medium transition-colors ${period === v ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'}`}>
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* CRM Report */}
      <Section title="تقرير العملاء المحتملين" icon={Users} color="text-cyan-400">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Metric label="إجمالي الـ Leads" value={data.leads.total} />
          <Metric label="هذا الشهر" value={data.leads.this_month} />
          <Metric label="مؤهلون" value={data.leads.by_status?.QUALIFIED ?? 0} />
          <Metric label="صفقات مكتملة" value={data.leads.by_status?.WON ?? 0} accent="text-green-400" />
        </div>
        {Object.keys(data.leads.by_status ?? {}).length > 0 && (
          <div className="mt-4">
            <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-3">توزيع الحالات</p>
            <div className="space-y-2">
              {Object.entries(data.leads.by_status).sort(([,a],[,b]) => (b as number)-(a as number)).slice(0,5).map(([status, count]) => (
                <div key={status} className="flex items-center gap-3">
                  <span className="text-xs text-slate-400 w-32 truncate">{status}</span>
                  <div className="flex-1 h-2 rounded-full bg-slate-800">
                    <div className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-violet-500"
                      style={{ width: `${Math.round(((count as number)/Math.max(data.leads.total,1))*100)}%` }} />
                  </div>
                  <span className="text-xs text-slate-400 w-8 text-left">{count as number}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </Section>

      {/* Projects Report */}
      <Section title="تقرير المشاريع" icon={FolderKanban} color="text-violet-400">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Metric label="إجمالي المشاريع" value={data.projects.total} />
          <Metric label="نشطة" value={data.projects.active} accent="text-cyan-400" />
          <Metric label="مكتملة" value={data.projects.completed} accent="text-green-400" />
          <Metric label="معدل الإنجاز" value={`${data.projects.completion_rate}%`} />
        </div>
      </Section>

      {/* Tasks Report */}
      <Section title="تقرير المهام" icon={TrendingUp} color="text-blue-400">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <Metric label="إجمالي المهام" value={data.tasks.total} />
          <Metric label="منتهية" value={data.tasks.done} accent="text-green-400" />
          <Metric label="متأخرة" value={data.tasks.overdue} accent="text-red-400" />
          <Metric label="معدل الإنجاز" value={`${data.tasks.completion_rate}%`} />
        </div>
      </Section>

      {/* Finance Report */}
      <Section title="التقرير المالي" icon={Wallet} color="text-green-400">
        {data.finance ? (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Metric label="إيرادات مسجلة" value={formatCurrency(data.finance.income)} accent="text-green-400" />
              <Metric label="مصروفات مسجلة" value={formatCurrency(data.finance.expense)} accent="text-red-400" />
              <Metric label="الصافي" value={formatCurrency(data.finance.net)} accent={data.finance.net >= 0 ? 'text-green-400' : 'text-red-400'} />
              <Metric label="عدد المعاملات" value={data.finance.transactions} />
            </div>
            <p className="text-[10px] text-slate-600 mt-3">
              * الأرقام تعكس البيانات المُدخلة يدوياً فقط. الإيرادات المسجلة ≠ المحصّلة بالضرورة.
            </p>
          </>
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">
            البيانات المالية متاحة للمالك أو المدير فقط.
          </p>
        )}
      </Section>

      {/* Agents Report */}
      <Section title="تقرير الوكلاء" icon={Bot} color="text-orange-400">
        <div className="grid grid-cols-2 gap-3">
          <Metric label="تنفيذات الوكلاء" value={data.agents.executions} />
          <Metric label="موافقات معلقة" value={data.agents.pending_approvals} accent="text-yellow-400" />
        </div>
      </Section>
    </div>
  )
}

function Section({ title, icon: Icon, color, children }: {
  title: string; icon: React.ComponentType<{className?: string}>; color: string; children: React.ReactNode
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 overflow-hidden">
      <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-800 bg-slate-900">
        <Icon className={`h-4 w-4 ${color}`} />
        <h3 className="text-sm font-semibold text-slate-200">{title}</h3>
      </div>
      <div className="p-5">{children}</div>
    </div>
  )
}

function Metric({ label, value, accent }: { label: string; value: string | number; accent?: string }) {
  return (
    <div className="rounded-lg border border-slate-800 bg-slate-950 p-3">
      <p className="text-xs text-slate-500 mb-1">{label}</p>
      <p className={`text-lg font-bold ${accent ?? 'text-slate-100'}`}>{value}</p>
    </div>
  )
}
