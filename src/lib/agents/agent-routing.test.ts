import { describe, expect, it } from 'vitest'
import { canRunAgent, selectAgentSlug } from './agent-routing'

describe('selectAgentSlug', () => {
  it('routes lead discovery requests to the lead research specialist', () => {
    expect(selectAgentSlug('ابحث عن عميل جديد في الإسكندرية')).toBe('lead-research')
  })

  it('routes WhatsApp copy requests to the sales message specialist', () => {
    expect(selectAgentSlug('اكتب رسالة واتساب طبيعية لمحل ملابس')).toBe('sales-msg')
  })

  it('routes financial questions to the finance specialist', () => {
    expect(selectAgentSlug('حلل المصروفات والإيرادات المسجلة')).toBe('finance')
  })

  it('defaults general planning to the business strategy specialist', () => {
    expect(selectAgentSlug('إيه أفضل خطوة نبدأ بيها؟')).toBe('strategy')
  })
})

describe('canRunAgent', () => {
  it('allows owner and admin to run admin agents', () => {
    expect(canRunAgent('owner', 'admin')).toBe(true)
    expect(canRunAgent('admin', 'admin')).toBe(true)
  })

  it('does not allow members to run admin agents', () => {
    expect(canRunAgent('member', 'admin')).toBe(false)
  })

  it('allows organization members to run member agents', () => {
    expect(canRunAgent('member', 'member')).toBe(true)
  })

  it('fails closed for unknown roles', () => {
    expect(canRunAgent('unknown', 'member')).toBe(false)
  })
})
