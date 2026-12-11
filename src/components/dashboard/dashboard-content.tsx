'use client'

import { useEffect, useState } from 'react'
import {
  Users, TrendingUp, FolderKanban, Bell,
  Wallet, AlertTriangle, CheckSquare, Clock,
  Bot, Activity, ArrowRight
} from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import type { DashboardStats } from '@/types'
import { formatCurrency, timeAgo } from '@/lib/utils'
import Link from 'next/link'

interface DashboardContentProps {
  userId: string
}

// Recent activity type
interface RecentActivity {
  id: string
  type: string
  description: string
  time: string
  status?: string
}

export function DashboardContent({ userId }: DashboardContentProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null)
  const [activities, setActivities] = useState<RecentActivity[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(false)
  const [retry, setRetry] = useState(0)
  const [completedRetry, setCompletedRetry] = useState(-1)

  useEffect(() => {
    async function loadStats() {
      try {
        const res = await fetch('/api/dashboard/stats')
        if (!res.ok) {
          setLoadError(true)
          return
        }
        const data = await res.json()
        setStats(data.stats)
        setActivities(data.activities ?? [])
        setLoadError(false)
      } catch {
        setLoadError(true)
      } finally {
        setCompletedRetry(retry)
        setLoading(false)
      }
    }
    loadStats()
  }, [userId, retry])

  if (loading || completedRetry !== retry) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-28 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />
        ))}
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        <AlertTriangle className="h-10 w-10 text-amber-400" />
        <p className="text-sm text-slate-300">تعذر تحميل بيانات لوحة التحكم. لم نعرض أرقامًا افتراضية حتى لا تكون مضللة.</p>
        <Button size="sm" onClick={() => setRetry(value => value + 1)}>إعادة المحاولة</Button>
      </div>
    )
  }

  const emptyStats: DashboardStats = {
    total_leads: 0,
    qualified_leads: 0,
    active_customers: 0,
    open_opportunities: 0,
    pending_approvals: 0,
    active_projects: 0,
    overdue_tasks: 0,
    upcoming_deadlines: 0,
    recorded_revenue_egp: null,
    recorded_expenses_egp: null,
    finance_access: false,
  }

  const s = stats ?? emptyStats

  return (
    <div className="flex flex-col gap-6 animate-fade-in">
      {/* Welcome */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-slate-100">مرحباً بك في MAGIXA AI</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {new Date().toLocaleDateString('ar-EG', {
              weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
              timeZone: 'Africa/Cairo'
            })}
          </p>
        </div>
        <Link href="/ai-command">
          <Button size="sm" className="gap-2">
            <Bot className="h-4 w-4" />
            اسأل الذكاء الاصطناعي
          </Button>
        </Link>
      </div>

      {/* Stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <StatCard
          title="إجمالي العملاء المحتملين"
          value={s.total_leads}
          icon={Users}
          color="cyan"
        />
        <StatCard
          title="عملاء محتملون مؤهلون"
          value={s.qualified_leads}
          icon={TrendingUp}
          color="violet"
        />
        <StatCard
          title="عملاء نشطون"
          value={s.active_customers}
          icon={CheckSquare}
          color="green"
        />
        <StatCard
          title="فرص مفتوحة"
          value={s.open_opportunities}
          icon={Activity}
          color="blue"
        />
        <StatCard
          title="موافقات معلقة"
          value={s.pending_approvals}
          icon={Bell}
          color="yellow"
        />
        <StatCard
          title="مشاريع نشطة"
          value={s.active_projects}
          icon={FolderKanban}
          color="cyan"
        />
        <StatCard
          title="مهام متأخرة"
          value={s.overdue_tasks}
          icon={AlertTriangle}
          color="red"
        />
        <StatCard
          title="مواعيد قادمة"
          value={s.upcoming_deadlines}
          icon={Clock}
          color="violet"
        />
      </div>

      {/* Finance + Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Finance summary */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-green-400" />
              ملخص مالي
            </CardTitle>
          </CardHeader>
          <CardContent>
            {!s.finance_access ? (
              <div className="py-4 text-center text-sm text-slate-500">
                البيانات المالية متاحة للمالك أو المدير فقط
              </div>
            ) : (s.recorded_revenue_egp ?? 0) === 0 && (s.recorded_expenses_egp ?? 0) === 0 ? (
              <div className="py-4 text-center text-sm text-slate-600">
                لا توجد معاملات مسجلة بعد
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">الإيرادات المسجلة</span>
                  <span className="text-sm font-semibold text-green-400">
                    {formatCurrency(s.recorded_revenue_egp ?? 0)}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-400">المصروفات المسجلة</span>
                  <span className="text-sm font-semibold text-red-400">
                    {formatCurrency(s.recorded_expenses_egp ?? 0)}
                  </span>
                </div>
                <div className="border-t border-slate-800 pt-3 flex items-center justify-between">
                  <span className="text-sm text-slate-300 font-medium">الصافي</span>
                  <span className={`text-sm font-bold ${
                    (s.recorded_revenue_egp ?? 0) - (s.recorded_expenses_egp ?? 0) >= 0
                      ? 'text-green-400' : 'text-red-400'
                  }`}>
                    {formatCurrency((s.recorded_revenue_egp ?? 0) - (s.recorded_expenses_egp ?? 0))}
                  </span>
                </div>
              </div>
            )}
            {s.finance_access && (
              <Link href="/finance" className="mt-3 flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 transition-colors">
                عرض التقرير المالي <ArrowRight className="h-3 w-3" />
              </Link>
            )}
          </CardContent>
        </Card>

        {/* Recent activity */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-cyan-400" />
              النشاط الأخير
            </CardTitle>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <div className="py-8 text-center text-sm text-slate-600">
                لا يوجد نشاط مسجل بعد. ابدأ بإضافة عملاء محتملين أو مشاريع.
              </div>
            ) : (
              <div className="space-y-3">
                {activities.slice(0, 6).map((activity) => (
                  <div key={activity.id} className="flex items-start gap-3">
                    <div className="mt-0.5 h-2 w-2 rounded-full bg-cyan-500 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-slate-300 truncate">{activity.description}</p>
                      <p className="text-xs text-slate-600 mt-0.5">{timeAgo(activity.time)}</p>
                    </div>
                    {activity.status && (
                      <Badge variant="cyan" className="flex-shrink-0 text-[10px]">
                        {activity.status}
                      </Badge>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Quick links */}
      <div>
        <h3 className="text-sm font-semibold text-slate-400 mb-3">وصول سريع</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: 'إضافة عميل محتمل', href: '/crm', icon: Users, color: 'text-cyan-400' },
            { label: 'مشروع جديد', href: '/projects', icon: FolderKanban, color: 'text-violet-400' },
            { label: 'مراجعة الموافقات', href: '/approvals', icon: Bell, color: 'text-yellow-400' },
            { label: 'تسجيل معاملة', href: '/finance', icon: Wallet, color: 'text-green-400' },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/50 p-4 hover:border-slate-700 hover:bg-slate-800/50 transition-all group"
            >
              <link.icon className={`h-5 w-5 ${link.color} group-hover:scale-110 transition-transform`} />
              <span className="text-sm text-slate-300 group-hover:text-slate-100 transition-colors">{link.label}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  )
}
