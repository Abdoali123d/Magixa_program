'use client'

import { useState } from 'react'
import { X, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface TransactionModalProps {
  onClose: () => void
  onSaved: () => void
  incomeCategories: string[]
  expenseCategories: string[]
}

export function TransactionModal({ onClose, onSaved, incomeCategories, expenseCategories }: TransactionModalProps) {
  const today = new Date().toISOString().split('T')[0]
  const [form, setForm] = useState({
    type: 'income' as 'income' | 'expense',
    amount_egp: '',
    category: '',
    description: '',
    reference: '',
    transaction_date: today,
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function set(key: string, val: string) { setForm(f => ({ ...f, [key]: val })) }

  const categories = form.type === 'income' ? incomeCategories : expenseCategories

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.amount_egp || Number(form.amount_egp) <= 0) { setError('المبلغ يجب أن يكون أكبر من صفر'); return }
    if (!form.category) { setError('اختر فئة المعاملة'); return }
    if (!form.description.trim()) { setError('الوصف مطلوب'); return }

    setLoading(true); setError(null)

    try {
      const res = await fetch('/api/finance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          amount_egp: Number(form.amount_egp),
          reference: form.reference || undefined,
        }),
      })
      if (!res.ok) {
        const d = await res.json()
        throw new Error(d.error ?? 'فشل الحفظ')
      }
      onSaved()
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'حدث خطأ')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl animate-fade-in">
        <div className="flex items-center justify-between p-5 border-b border-slate-800">
          <h2 className="text-base font-semibold text-slate-100">تسجيل معاملة مالية</h2>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-200 transition-colors">
            <X className="h-5 w-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4" /> {error}
            </div>
          )}

          {/* Type toggle */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-2">نوع المعاملة</label>
            <div className="grid grid-cols-2 gap-2">
              {(['income', 'expense'] as const).map(t => (
                <button
                  key={t} type="button"
                  onClick={() => { set('type', t); set('category', '') }}
                  className={`rounded-lg border py-2.5 text-sm font-medium transition-all ${
                    form.type === t
                      ? t === 'income'
                        ? 'bg-green-500/15 border-green-500/40 text-green-300'
                        : 'bg-red-500/15 border-red-500/40 text-red-300'
                      : 'border-slate-700 text-slate-500 hover:border-slate-600 hover:text-slate-300'
                  }`}
                >
                  {t === 'income' ? '+ إيراد' : '- مصروف'}
                </button>
              ))}
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">المبلغ (ج.م) *</label>
            <input
              type="number" required min="1" step="0.01"
              value={form.amount_egp} onChange={e => set('amount_egp', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="0"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الفئة *</label>
            <select
              required value={form.category} onChange={e => set('category', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none appearance-none"
            >
              <option value="">اختر الفئة...</option>
              {categories.map(c => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">الوصف *</label>
            <input
              required value={form.description} onChange={e => set('description', e.target.value)}
              className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              placeholder="وصف المعاملة..."
            />
          </div>

          {/* Date + Reference */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">التاريخ *</label>
              <input
                type="date" required value={form.transaction_date} onChange={e => set('transaction_date', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-1.5">المرجع</label>
              <input
                value={form.reference} onChange={e => set('reference', e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-700 bg-slate-800 px-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                placeholder="رقم فاتورة..."
              />
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <Button type="submit" loading={loading} className="flex-1">تسجيل</Button>
            <Button type="button" variant="secondary" onClick={onClose}>إلغاء</Button>
          </div>
        </form>
      </div>
    </div>
  )
}
