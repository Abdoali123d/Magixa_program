import { createClient } from '@/lib/supabase/server'
import { Header } from '@/components/layout/header'
import { DashboardContent } from '@/components/dashboard/dashboard-content'

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  return (
    <div className="flex flex-col h-full">
      <Header
        pageTitle="نظرة عامة"
        pageDescription="لوحة تحكم MAGIXA AI"
      />
      <div className="flex-1 p-5">
        <DashboardContent userId={user?.id ?? ''} />
      </div>
    </div>
  )
}
