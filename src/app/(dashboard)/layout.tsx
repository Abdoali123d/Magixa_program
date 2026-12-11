import { Suspense } from 'react'
import { connection } from 'next/server'
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { Sidebar } from '@/components/layout/sidebar'

function DashboardSessionFallback() {
  return (
    <div
      className="flex h-screen items-center justify-center bg-slate-950 text-slate-400"
      dir="rtl"
      aria-live="polite"
    >
      جاري تحميل لوحة التحكم...
    </div>
  )
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<DashboardSessionFallback />}>
      <AuthenticatedDashboardLayout>{children}</AuthenticatedDashboardLayout>
    </Suspense>
  )
}

async function AuthenticatedDashboardLayout({ children }: { children: React.ReactNode }) {
  // Auth SDKs may read the current time while loading a session.
  // This layout must resolve the session only during an actual request.
  await connection()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  return (
    <div className="flex h-screen overflow-hidden bg-slate-950" dir="rtl">
      <Sidebar />
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  )
}
