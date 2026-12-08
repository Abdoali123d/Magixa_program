'use client'

import { useState } from 'react'
import { Plus, Wallet, TrendingUp, TrendingDown, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/ui/stat-card'
import { formatCurrency } from '@/lib/utils'

export function FinanceView() {
  const [transactions] = useState<unknown[]>([])

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-100">الإدارة المالية</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            البيانات المُدخلة يدوياً فقط — لا ربط تلقائي بالحسابات
          </p>
        </div>
        <Button size="sm">
          <Plus className="h-4 w-4" /> تسجيل معاملة
        </Button>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <AlertCircle className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400">
          هذه الوحدة تسجل البيانات المُدخلة يدوياً فقط. لا تتصل بأي حسابات بنكية أو بوابات دفع تلقائياً. 
          الأرقام تعكس ما سجّله فريق MAGIXA فعلياً.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="إيرادات مسجلة" value={formatCurrency(0)} icon={TrendingUp} color="green" />
        <StatCard title="مصروفات مسجلة" value={formatCurrency(0)} icon={TrendingDown} color="red" />
        <StatCard title="الصافي" value={formatCurrency(0)} icon={Wallet} color="cyan" />
      </div>

      {/* Empty state */}
      {transactions.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Wallet className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">لا توجد معاملات مسجلة</p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بتسجيل الإيرادات والمصروفات</p>
          </div>
        </div>
      )}
    </div>
  )
}
