import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/**
 * Public, non-sensitive readiness endpoint.
 * Reports configuration presence only; it never returns secrets or tests
 * external credentials. Use Vercel deployment status for build readiness.
 */
export async function GET() {
  const databaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  )
  const aiConfigured = Boolean(
    process.env.OPENAI_API_KEY || process.env.GROQ_API_KEY
  )

  return NextResponse.json(
    {
      service: 'MAGIXA AI',
      status: databaseConfigured ? 'configured' : 'needs_configuration',
      checks: {
        database: databaseConfigured ? 'configuration_present' : 'missing_configuration',
        ai: aiConfigured ? 'configuration_present' : 'not_configured',
      },
      checkedAt: new Date().toISOString(),
      note: 'This endpoint checks environment configuration, not live provider authentication.',
    },
    {
      status: databaseConfigured ? 200 : 503,
      headers: { 'Cache-Control': 'no-store, max-age=0' },
    }
  )
}
