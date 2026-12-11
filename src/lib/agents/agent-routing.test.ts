import { describe, expect, it } from 'vitest'
import { canRunAgent, requestsTaskCreation, selectAgentSlug } from './agent-routing'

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

describe('requestsTaskCreation', () => {
  it('requires an explicit Arabic task creation request', () => {
    expect(requestsTaskCreation('عايز أضيف مهمة لمتابعة العميل')).toBe(true)
    expect(requestsTaskCreation('اعمل لي مهمة مراجعة العرض')).toBe(true)
    expect(requestsTaskCreation('إيه المهام المتأخرة عندنا؟')).toBe(false)
    expect(requestsTaskCreation('حلل حالة المهام في المشروع')).toBe(false)
  })

  it('recognizes explicit English task creation requests', () => {
    expect(requestsTaskCreation('Create a task to review the proposal')).toBe(true)
    expect(requestsTaskCreation('Can you add task follow up customer?')).toBe(true)
    expect(requestsTaskCreation('Show me the overdue tasks')).toBe(false)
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
