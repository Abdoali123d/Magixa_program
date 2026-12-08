import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'

export async function GET() {
  const supabase = await createClient()

  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // All counts return 0 until Supabase is configured and seeded.
  // This prevents fake data on the dashboard.
  const stats = {
    total_leads: 0,
    qualified_leads: 0,
    active_customers: 0,
    open_opportunities: 0,
    pending_approvals: 0,
    active_projects: 0,
    overdue_tasks: 0,
    upcoming_deadlines: 0,
    recorded_revenue_egp: 0,
    recorded_expenses_egp: 0,
  }

  const activities: unknown[] = []

  // When Supabase schema is applied, replace the above with:
  // const { data: leads } = await supabase.from('leads').select('status', { count: 'exact', head: true })
  // etc.

  return NextResponse.json({ stats, activities })
}
