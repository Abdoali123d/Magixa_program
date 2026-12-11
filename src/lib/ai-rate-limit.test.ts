import { describe, expect, it } from 'vitest'
import { parseAIQuotaDecision } from './ai-rate-limit'

describe('AI quota decision parsing', () => {
  it('parses a table row returned by the Supabase RPC', () => {
    expect(parseAIQuotaDecision([{ allowed: true, retry_after_seconds: 0 }])).toEqual({
      allowed: true,
      retryAfterSeconds: 0,
    })
  })

  it('parses an object-shaped RPC response', () => {
    expect(parseAIQuotaDecision({ allowed: false, retry_after_seconds: 14.2 })).toEqual({
      allowed: false,
      retryAfterSeconds: 15,
    })
  })

  it('rejects missing and malformed decisions', () => {
    expect(parseAIQuotaDecision(null)).toBeNull()
    expect(parseAIQuotaDecision([])).toBeNull()
    expect(parseAIQuotaDecision({ allowed: 'false', retry_after_seconds: 30 })).toBeNull()
    expect(parseAIQuotaDecision({ allowed: false, retry_after_seconds: -1 })).toBeNull()
    expect(parseAIQuotaDecision({ allowed: false, retry_after_seconds: '20' })).toBeNull()
  })

  it('rejects non-finite retry times', () => {
    expect(parseAIQuotaDecision({ allowed: false, retry_after_seconds: Number.NaN })).toBeNull()
    expect(parseAIQuotaDecision({ allowed: false, retry_after_seconds: Number.POSITIVE_INFINITY })).toBeNull()
  })
})
