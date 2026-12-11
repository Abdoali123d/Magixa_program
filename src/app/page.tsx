import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

function SessionFallback() {
  return (
    <div
      className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-400"
      dir="rtl"
      aria-live="polite"
    >
      جاري التحقق من الجلسة...
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={<SessionFallback />}>
      <HomeRedirect />
    </Suspense>
  )
}

async function HomeRedirect(): Promise<React.ReactNode> {
  // Auth SDKs may read the current time while loading a session.
  // Opt this request-bound work out of the static prerender.
  await connection()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return redirect(user ? '/dashboard' : '/login')
}
