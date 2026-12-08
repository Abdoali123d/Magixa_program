'use client'

import { useState } from 'react'
import {
  CheckCircle2, XCircle, MessageSquare, Clock,
  AlertTriangle, Shield, Zap, Bell
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import type { RiskLevel } from '@/types'

const RISK_COLORS: Record<RiskLevel, string> = {
  low: 'text-green-400 bg-green-500/10 border-green-500/30',
  medium: 'text-yellow-400 bg-yellow-500/10 border-yellow-500/30',
  high: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
  critical: 'text-red-400 bg-red-500/10 border-red-500/30',
}

const RISK_LABELS: Record<RiskLevel, string> = {
  low: 'منخفض',
  medium: 'متوسط',
  high: 'مرتفع',
  critical: 'حرج',
}

// Demo structure to show UI — real data comes from Supabase when configured
const DEMO_PENDING: Array<{
  id: string
  action_type: string
  action_description: string
  parameters: Record<string, string>
  risk_level: RiskLevel
  reason: string
  expected_outcome: string
  external_service: string
  requesting_agent: string
  created_at: string
}> = []

export function ApprovalsCenter() {
  const [selected, setSelected] = useState<string | null>(null)
  const [decisionNote, setDecisionNote] = useState('')

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">قائمة الانتظار</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            كل إجراء خارجي من الوكلاء يتطلب موافقتك أولاً
          </p>
        </div>
        <Badge variant="green" className="text-xs">
          <Shield className="h-3.5 w-3.5" />
          نمط الموافقة مفعّل
        </Badge>
      </div>

      {/* Principle explanation */}
      <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4">
        <div className="flex items-start gap-3">
          <Zap className="h-5 w-5 text-cyan-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-cyan-300 mb-1">مبدأ الحكم البشري</p>
            <p className="text-xs text-slate-400 leading-relaxed">
              الوكلاء يقترحون، أنت تقرر. أي إجراء خارجي (إرسال رسائل، نشر محتوى، تغيير بيانات) يمر عبر هذا المركز أولاً.
              تغيير المعاملات بعد الموافقة يلغيها تلقائياً.
            </p>
          </div>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center">
          <p className="text-2xl font-bold text-yellow-400">0</p>
          <p className="text-xs text-slate-500 mt-1">معلقة</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center">
          <p className="text-2xl font-bold text-green-400">0</p>
          <p className="text-xs text-slate-500 mt-1">مكتملة اليوم</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 text-center">
          <p className="text-2xl font-bold text-red-400">0</p>
          <p className="text-xs text-slate-500 mt-1">مرفوضة</p>
        </div>
      </div>

      {/* Empty state */}
      {DEMO_PENDING.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Bell className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">لا توجد موافقات معلقة</p>
            <p className="text-slate-600 text-sm mt-1">
              عندما يطلب وكيل تنفيذ إجراء خارجي، سيظهر هنا للمراجعة
            </p>
          </div>
        </div>
      )}

      {/* Approval cards */}
      {DEMO_PENDING.map((item) => (
        <Card key={item.id} className={`border-l-4 ${
          item.risk_level === 'critical' ? 'border-l-red-500' :
          item.risk_level === 'high' ? 'border-l-orange-500' :
          item.risk_level === 'medium' ? 'border-l-yellow-500' : 'border-l-green-500'
        }`}>
          <CardContent className="p-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-2">
                  <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium ${RISK_COLORS[item.risk_level]}`}>
                    <AlertTriangle className="h-3 w-3" />
                    خطر {RISK_LABELS[item.risk_level]}
                  </span>
                  <Badge variant="default" className="text-[10px]">{item.requesting_agent}</Badge>
                  <Badge variant="violet" className="text-[10px]">{item.external_service}</Badge>
                </div>
                <h3 className="text-sm font-semibold text-slate-100">{item.action_description}</h3>
                <p className="text-xs text-slate-400 mt-1">{item.reason}</p>

                {/* Parameters */}
                <div className="mt-3 rounded-lg border border-slate-800 bg-slate-950 p-3">
                  <p className="text-xs text-slate-500 mb-2 font-mono">المعاملات:</p>
                  {Object.entries(item.parameters).map(([k, v]) => (
                    <div key={k} className="flex gap-2 text-xs mb-1">
                      <span className="text-slate-600 font-mono">{k}:</span>
                      <span className="text-slate-300">{v}</span>
                    </div>
                  ))}
                </div>

                <p className="text-xs text-slate-500 mt-2 flex items-center gap-1">
                  <Clock className="h-3 w-3" />
                  {item.created_at}
                </p>
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 flex-shrink-0">
                <Button size="sm" variant="primary" className="gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  موافقة
                </Button>
                <Button size="sm" variant="danger" className="gap-1.5">
                  <XCircle className="h-3.5 w-3.5" />
                  رفض
                </Button>
                <Button size="sm" variant="ghost" className="gap-1.5">
                  <MessageSquare className="h-3.5 w-3.5" />
                  تعديل
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
