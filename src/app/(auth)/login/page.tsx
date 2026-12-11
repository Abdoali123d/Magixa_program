'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Zap, Mail, Lock, AlertCircle } from 'lucide-react'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      const supabase = createClient()
      const { error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (authError) {
        if (authError.status === 400 || authError.message === 'Invalid login credentials') {
          setError('البريد الإلكتروني أو كلمة المرور غير صحيحة')
        } else if (authError.status === 429) {
          setError('محاولات تسجيل دخول كثيرة — انتظر قليلًا ثم حاول مجددًا')
        } else {
          setError(`تعذّر تسجيل الدخول (${authError.message}) — تحقق من الاتصال ثم أعد المحاولة`)
        }
        return
      }

      // Honor a same-origin return path (for example, accepting a team invitation).
      // Never allow an external URL or protocol-relative redirect from the query string.
      let destination = '/dashboard'
      const requestedNext = new URLSearchParams(window.location.search).get('next')
      if (requestedNext?.startsWith('/') && !requestedNext.startsWith('//') && !requestedNext.includes('\\\\')) {
        try {
          const candidate = new URL(requestedNext, window.location.origin)
          if (candidate.origin === window.location.origin) {
            destination = candidate.pathname + candidate.search + candidate.hash
          }
        } catch {
          // Keep the safe dashboard fallback for malformed return paths.
        }
      }

      router.push(destination)
      router.refresh()
    } catch (err) {
      setError(`حدث خطأ غير متوقع: ${err instanceof Error ? err.message : 'network error'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="w-full max-w-sm animate-fade-in">
      {/* Logo */}
      <div className="flex flex-col items-center gap-3 mb-8">
        <div className="h-12 w-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-violet-600 flex items-center justify-center shadow-lg shadow-cyan-500/20">
          <Zap className="h-6 w-6 text-white" />
        </div>
        <div className="text-center">
          <h1 className="text-2xl font-bold text-slate-100">
            MAGIXA <span className="text-cyan-400">AI</span>
          </h1>
          <p className="text-sm text-slate-500 mt-1">نظام التشغيل الذكي</p>
        </div>
      </div>

      {/* Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 backdrop-blur-sm p-6">
        <div className="mb-5">
          <h2 className="text-base font-semibold text-slate-100">تسجيل الدخول</h2>
          <p className="text-sm text-slate-500 mt-0.5">أدخل بياناتك للمتابعة</p>
        </div>

        {/* Config warning */}
        {(!process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL === 'https://your-project.supabase.co') && (
          <div className="mb-4 flex items-start gap-2 rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-3 py-2.5 text-xs text-yellow-300">
            <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
            <span>Supabase غير مُعد. أضف بيانات المشروع في <code>.env.local</code></span>
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-4">
          {error && (
            <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2.5 text-sm text-red-400">
              <AlertCircle className="h-4 w-4 flex-shrink-0" />
              {error}
            </div>
          )}

          <div className="relative">
            <Mail className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
            <input
              type="email"
              required
              placeholder="البريد الإلكتروني"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 pr-10 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition-colors"
            />
          </div>

          <div className="relative">
            <Lock className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-500 pointer-events-none" />
            <input
              type="password"
              required
              placeholder="كلمة المرور"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-700 bg-slate-900 pr-10 pl-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-1 focus:ring-cyan-500 transition-colors"
            />
          </div>

          <Button type="submit" loading={loading} className="w-full h-10 mt-1">
            {loading ? 'جارٍ الدخول...' : 'دخول'}
          </Button>
        </form>

        <p className="text-xs text-slate-600 text-center mt-4">
          هذا النظام مخصص لفريق MAGIXA فقط
        </p>
      </div>
    </div>
  )
}
