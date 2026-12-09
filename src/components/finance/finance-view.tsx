'use client'

import { useState, useEffect, useCallback } from 'react'
import { Plus, Wallet, TrendingUp, TrendingDown, AlertCircle, Search, Download, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/ui/stat-card'
import { formatCurrency, formatDate, cn } from '@/lib/utils'
import { TransactionModal } from './transaction-modal'

interface Transaction {
  id: string
  type: 'income' | 'expense'
  amount_egp: number
  category: string
  description: string
  transaction_date: string
  reference?: string
  project?: { name: string }
  recorder?: { full_name: string }
}

interface Summary { income: number; expense: number; net: number }

const INCOME_CATEGORIES = ['مشروع برمجي', 'صيانة', 'استشارة', 'تدريب', 'أخرى']
const EXPENSE_CATEGORIES = ['راتب', 'استضافة', 'أدوات ومكتبات', 'تسويق', 'معدات', 'مصاريف إدارية', 'أخرى']

export function FinanceView() {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [summary, setSummary] = useState<Summary>({ income: 0, expense: 0, net: 0 })
  const [loading, setLoading] = useState(true)
  const [isAdmin, setIsAdmin] = useState(false)
  const [accessDenied, setAccessDenied] = useState(false)
  const [showModal, setShowModal] = useState(false)
  const [filterType, setFilterType] = useState<'all' | 'income' | 'expense'>('all')
  const [search, setSearch] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch('/api/finance')
      if (res.status === 403) { setAccessDenied(true); return }
      if (res.ok) {
        const d = await res.json()
        setTransactions(d.transactions ?? [])
        setSummary(d.summary ?? { income: 0, expense: 0, net: 0 })
        setIsAdmin(true)
      }
    } finally { setLoading(false) }
  }, [])

  useEffect(() => { load() }, [load])

  async function handleDelete(id: string) {
    if (!confirm('هل تريد حذف هذه المعاملة؟')) return
    setDeleting(id)
    await fetch(`/api/finance/${id}`, { method: 'DELETE' })
    setDeleting(null)
    load()
  }

  function exportCSV() {
    const rows = [
      ['التاريخ', 'النوع', 'الفئة', 'الوصف', 'المبلغ (ج.م)', 'المرجع', 'المشروع'],
      ...transactions.map(t => [
        t.transaction_date, t.type === 'income' ? 'إيراد' : 'مصروف',
        t.category, t.description, String(t.amount_egp),
        t.reference ?? '', t.project?.name ?? '',
      ]),
    ]
    const csv = rows.map(r => r.map(c => `"${c}"`).join(',')).join('\n')
    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = `magixa-finance-${new Date().toISOString().slice(0,10)}.csv`
    a.click(); URL.revokeObjectURL(url)
  }

  const filtered = transactions.filter(t => {
    const matchType = filterType === 'all' || t.type === filterType
    const q = search.toLowerCase()
    const matchSearch = !q || t.description.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
    return matchType && matchSearch
  })

  if (accessDenied) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <div className="h-16 w-16 rounded-2xl bg-red-500/10 border border-red-500/30 flex items-center justify-center">
          <AlertCircle className="h-8 w-8 text-red-400" />
        </div>
        <div className="text-center">
          <p className="text-slate-300 font-semibold">صلاحيات غير كافية</p>
          <p className="text-slate-500 text-sm mt-1">الوصول للبيانات المالية يتطلب دور مدير أو مالك</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5 animate-fade-in">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-lg font-bold text-slate-100">الإدارة المالية</h2>
          <p className="text-sm text-slate-500">البيانات المُدخلة يدوياً فقط — لا ربط تلقائي بالحسابات البنكية</p>
        </div>
        <div className="flex gap-2">
          {transactions.length > 0 && (
            <Button size="sm" variant="secondary" onClick={exportCSV}>
              <Download className="h-4 w-4" /> تصدير CSV
            </Button>
          )}
          <Button size="sm" onClick={() => setShowModal(true)}>
            <Plus className="h-4 w-4" /> تسجيل معاملة
          </Button>
        </div>
      </div>

      {/* Disclaimer */}
      <div className="flex items-start gap-3 rounded-xl border border-blue-500/20 bg-blue-500/5 p-4">
        <AlertCircle className="h-4 w-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="text-xs text-slate-400">
          الأرقام تعكس ما سجّله الفريق يدوياً. الإيرادات المُسجلة ≠ المبالغ المحصّلة بالضرورة.
          لا يوجد ربط تلقائي بأي بوابة دفع أو حساب بنكي.
        </p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard title="إيرادات مسجلة" value={formatCurrency(summary.income)} icon={TrendingUp} color="green" />
        <StatCard title="مصروفات مسجلة" value={formatCurrency(summary.expense)} icon={TrendingDown} color="red" />
        <StatCard
          title="الصافي"
          value={formatCurrency(summary.net)}
          icon={Wallet}
          color={summary.net >= 0 ? 'cyan' : 'red'}
        />
      </div>

      {/* Controls */}
      <div className="flex gap-3 flex-wrap">
        {/* Type filter */}
        <div className="flex rounded-lg border border-slate-700 overflow-hidden">
          {(['all','income','expense'] as const).map(t => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={cn('px-3 py-1.5 text-xs font-medium transition-colors',
                filterType === t ? 'bg-slate-700 text-slate-100' : 'text-slate-500 hover:text-slate-300'
              )}
            >
              {t === 'all' ? 'الكل' : t === 'income' ? 'الإيرادات' : 'المصروفات'}
            </button>
          ))}
        </div>
        <div className="relative flex-1 min-w-48 max-w-xs">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500" />
          <input
            value={search} onChange={e => setSearch(e.target.value)}
            placeholder="بحث..."
            className="h-9 w-full rounded-lg border border-slate-700 bg-slate-900 pr-9 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Table */}
      {loading ? (
        <div className="h-48 rounded-xl border border-slate-800 bg-slate-900/50 animate-pulse" />
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="h-16 w-16 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
            <Wallet className="h-8 w-8 text-slate-700" />
          </div>
          <div className="text-center">
            <p className="text-slate-400 font-medium">
              {transactions.length === 0 ? 'لا توجد معاملات مسجلة' : 'لا توجد نتائج'}
            </p>
            <p className="text-slate-600 text-sm mt-1">ابدأ بتسجيل الإيرادات والمصروفات</p>
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-800 overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-900/50">
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">التاريخ</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">النوع</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">الفئة</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">الوصف</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500">المبلغ</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-slate-500 hidden md:table-cell">المشروع</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {filtered.map(tx => (
                <tr key={tx.id} className="border-b border-slate-800/50 hover:bg-slate-900/30 transition-colors">
                  <td className="px-4 py-3 text-xs text-slate-500">{formatDate(tx.transaction_date)}</td>
                  <td className="px-4 py-3">
                    <span className={cn(
                      'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-medium border',
                      tx.type === 'income'
                        ? 'bg-green-500/15 text-green-300 border-green-500/30'
                        : 'bg-red-500/15 text-red-300 border-red-500/30'
                    )}>
                      {tx.type === 'income' ? <TrendingUp className="h-3 w-3" /> : <TrendingDown className="h-3 w-3" />}
                      {tx.type === 'income' ? 'إيراد' : 'مصروف'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-400">{tx.category}</td>
                  <td className="px-4 py-3 text-xs text-slate-300 max-w-xs truncate">{tx.description}</td>
                  <td className="px-4 py-3">
                    <span className={cn('text-sm font-semibold', tx.type === 'income' ? 'text-green-400' : 'text-red-400')}>
                      {tx.type === 'income' ? '+' : '-'}{formatCurrency(tx.amount_egp)}
                    </span>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell text-xs text-slate-500">
                    {tx.project?.name ?? '—'}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => handleDelete(tx.id)}
                      disabled={deleting === tx.id}
                      className="text-slate-700 hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <TransactionModal
          onClose={() => setShowModal(false)}
          onSaved={() => { setShowModal(false); load() }}
          incomeCategories={INCOME_CATEGORIES}
          expenseCategories={EXPENSE_CATEGORIES}
        />
      )}
    </div>
  )
}
