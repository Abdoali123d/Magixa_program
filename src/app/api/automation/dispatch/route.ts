import { NextResponse } from 'next/server'
import { runHourlyAutomation } from '@/lib/automation/engine'

// This route is attached to Vercel's schedule/v1beta private trigger in vercel.json.
// The platform exposes no public URL for the function; only Vercel Schedules can invoke it.
export const maxDuration = 240

export async function POST() {
  try {
    const summary = await runHourlyAutomation()
    return NextResponse.json({ ok: true, summary }, { headers: { 'Cache-Control': 'no-store' } })
  } catch (error) {
    console.error('MAGIXA scheduled automation failed:', error)
    return NextResponse.json(
      { ok: false, error: 'تعذر إكمال تشغيل الأتمتة. راجع سجلات التشغيل وحاول مجددًا.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    )
  }
}
