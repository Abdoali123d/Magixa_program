'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { CheckCircle2, AlertCircle, UsersRound, Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'

export function InvitationAcceptance({ token }: { token: string }) {
  const router = useRouter()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [accepted, setAccepted] = useState(false)

  async function acceptInvitation() {
    setLoading(true)
    setError(null)
    try {
      const response = await fetch('/api/team/invitations/accept', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
      const payload = await response.json().catch(() => ({}))
      if (response.status === 401) {
        router.push(`/login?next=${encodeURIComponent(`/invite/${token}`)}`)
        return
      }
      if (!response.ok) throw new Error(payload.error ?? 'تعذر قبول الدعوة')
      setAccepted(true)
      window.setTimeout(() => {
        router.push('/team')
        router.refresh()
      }, 900)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'حدث خطأ غير متوقع')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-[70vh] flex items-center justify-center p-5">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/80 p-6 text-center">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/20 bg-cyan-500/10">
          {accepted ? <CheckCircle2 className="h-7 w-7 text-green-400" /> : <UsersRound className="h-7 w-7 text-cyan-400" />}
        </div>
        <h1 className="text-xl font-bold text-slate-100">{accepted ? 'تم قبول الدعوة' : 'دعوة للانضمام إلى MAGIXA AI'}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-400">
          {accepted
            ? 'تم ربط حسابك بالمؤسسة. جارٍ فتح لوحة الفريق.'
            : 'اقبل الدعوة باستخدام الحساب الذي استقبل هذا البريد. يجب أن يطابق البريد الإلكتروني المسجل في الدعوة.'}
        </p>

        {error && (
          <div role="alert" className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-right text-sm text-red-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {!accepted && (
          <div className="mt-5 flex flex-col gap-3">
            <Button className="w-full" loading={loading} onClick={() => void acceptInvitation()}>
              <CheckCircle2 className="h-4 w-4" />
              قبول الدعوة
            </Button>
            <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-600">
              <Lock className="h-3 w-3" />
              الرمز صالح لمرة واحدة ومقيد بالبريد المدعو
            </div>
            <Link href={`/login?next=${encodeURIComponent(`/invite/${token}`)}`} className="text-xs text-cyan-400 hover:text-cyan-300">
              تسجيل الدخول بحسابك
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
