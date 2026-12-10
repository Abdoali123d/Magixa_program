import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'

export interface AIQuotaDecision {
  allowed: boolean
  retryAfterSeconds: number
}

export function parseAIQuotaDecision(data: unknown): AIQuotaDecision | null {
  const row = Array.isArray(data) ? data[0] : data
  if (!row || typeof row !== 'object') return null

  const candidate = row as Record<string, unknown>
  if (typeof candidate.allowed !== 'boolean') return null

  const retryAfter = candidate.retry_after_seconds
  if (typeof retryAfter !== 'number' || !Number.isFinite(retryAfter) || retryAfter < 0) {
    return null
  }

  return {
    allowed: candidate.allowed,
    retryAfterSeconds: Math.ceil(retryAfter),
  }
}

/**
 * Consume one persistent request allowance for the signed-in user.
 * The database RPC serializes concurrent requests by organization/user.
 */
export async function enforceAIQuota(supabase: SupabaseClient): Promise<NextResponse | null> {
  const { data, error } = await supabase.rpc('consume_ai_request')

  if (error) {
    console.error('AI quota check failed:', error.code)
    return NextResponse.json(
      { error: 'خدمة تحديد استخدام الذكاء الاصطناعي غير متاحة حاليًا. حاول لاحقًا.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  const decision = parseAIQuotaDecision(data)
  if (!decision) {
    console.error('AI quota check returned an invalid result')
    return NextResponse.json(
      { error: 'تعذر التحقق من حد استخدام الذكاء الاصطناعي.' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } }
    )
  }

  if (!decision.allowed) {
    return NextResponse.json(
      {
        error: 'وصلت للحد المؤقت لاستخدام الذكاء الاصطناعي. انتظر قليلًا ثم حاول مرة أخرى.',
        retry_after_seconds: decision.retryAfterSeconds,
      },
      {
        status: 429,
        headers: {
          'Retry-After': String(decision.retryAfterSeconds),
          'Cache-Control': 'no-store',
        },
      }
    )
  }

  return null
}
