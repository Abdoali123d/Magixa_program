'use client'

import { useState, useEffect, useCallback } from 'react'
import { ShieldCheck, AlertTriangle, CheckCircle2, XCircle, Loader2, RefreshCw, Lock, Zap, Bug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

interface CheckResult {
  name: string
  status: 'pass' | 'fail' | 'warn' | 'skip'
  detail: string
}

interface CheckCategory {
  title: string
  iconName: string
  color: string
  checks: CheckResult[]
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  lock:     Lock,
  database: ShieldCheck,
  zap:      Zap,
  code:     Bug,
  settings: ShieldCheck,
}

export function QAView() {
  const [running, setRunning] = useState(false)
  const [results, setResults] = useState<CheckCategory[] | null>(null)
  const [lastRun, setLastRun] = useState<string | null>(null)

  async function runChecks() {
    setRunning(true)
    setResults(null)

    try {
      const res = await fetch('/api/qa/run-checks', { method: 'POST' })
      if (res.ok) {
        const d = await res.json()
        setResults(d.categories)
        setLastRun(new Date().toLocaleTimeString('ar-EG'))
      }
    } finally {
      setRunning(false)
    }
  }

  const totalPass = results?.flatMap(c => c.checks).filter(c => c.status === 'pass').length ?? 0
  const totalFail = results?.flatMap(c => c.checks).filter(c => c.status === 'fail').length ?? 0
  const totalWarn = results?.flatMap(c => c.checks).filter(c => c.status === 'warn').length ?? 0
  const totalAll = results?.flatMap(c => c.checks).length ?? 0

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-100">الجودة والأمان</h2>
          <p className="text-sm text-slate-500">فحص الأمان، الصلاحيات، وسلامة النظام</p>
        </div>
        <div className="flex items-center gap-3">
          {lastRun && <span className="text-xs text-slate-500">آخر فحص: {lastRun}</span>}
          <Button size="sm" onClick={runChecks} loading={running} className="gap-2">
            <RefreshCw className="h-4 w-4" />
            {running ? 'جارٍ الفحص...' : 'تشغيل الفحص'}
          </Button>
        </div>
      </div>

      {/* Summary */}
      {results && (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-xl border border-green-500/30 bg-green-500/5 p-4 text-center">
            <p className="text-2xl font-bold text-green-400">{totalPass}</p>
            <p className="text-xs text-slate-500 mt-1">نجحت</p>
          </div>
          <div className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 text-center">
            <p className="text-2xl font-bold text-yellow-400">{totalWarn}</p>
            <p className="text-xs text-slate-500 mt-1">تحذيرات</p>
          </div>
          <div className="rounded-xl border border-red-500/30 bg-red-500/5 p-4 text-center">
            <p className="text-2xl font-bold text-red-400">{totalFail}</p>
            <p className="text-xs text-slate-500 mt-1">فشلت</p>
          </div>
        </div>
      )}

      {/* Loading */}
      {running && (
        <div className="flex flex-col items-center justify-center py-16 gap-4">
          <Loader2 className="h-10 w-10 animate-spin text-cyan-500" />
          <p className="text-sm text-slate-400">جارٍ فحص النظام...</p>
        </div>
      )}

      {/* Empty state */}
      {!running && !results && (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <ShieldCheck className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">فحص الجودة والأمان</p>
            <p className="text-slate-600 text-sm mt-1">اضغط "تشغيل الفحص" للتحقق من سلامة النظام</p>
          </div>
        </div>
      )}

      {/* Results */}
      {results && !running && (
        <div className="space-y-4">
          {results.map((category, ci) => (
            <div key={ci} className="rounded-xl border border-slate-800 overflow-hidden">
              <div className="flex items-center gap-2 px-5 py-3.5 border-b border-slate-800 bg-slate-900">
                {(() => { const Icon = ICON_MAP[category.iconName] ?? ShieldCheck; return <Icon className={cn('h-4 w-4', category.color)} /> })()}
                <h3 className="text-sm font-semibold text-slate-200">{category.title}</h3>
                <span className="mr-auto text-[10px] text-slate-500">
                  {category.checks.filter(c => c.status === 'pass').length}/{category.checks.length} نجح
                </span>
              </div>
              <div className="divide-y divide-slate-800/50">
                {category.checks.map((check, i) => (
                  <div key={i} className="flex items-start gap-3 px-5 py-3">
                    {check.status === 'pass'  && <CheckCircle2 className="h-4 w-4 text-green-400 flex-shrink-0 mt-0.5" />}
                    {check.status === 'fail'  && <XCircle       className="h-4 w-4 text-red-400 flex-shrink-0 mt-0.5" />}
                    {check.status === 'warn'  && <AlertTriangle className="h-4 w-4 text-yellow-400 flex-shrink-0 mt-0.5" />}
                    {check.status === 'skip'  && <span className="h-4 w-4 flex-shrink-0 mt-0.5 flex items-center justify-center text-slate-600 text-xs">–</span>}
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-slate-300">{check.name}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">{check.detail}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
