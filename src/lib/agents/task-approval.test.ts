import { describe, expect, it } from 'vitest'
import {
  buildTaskApprovalParameters,
  hashTaskApprovalParameters,
  isValidCalendarDate,
  taskApprovalInputSchema,
} from './task-approval'

describe('AI task approval input', () => {
  it('accepts a bounded task proposal with an ISO calendar date', () => {
    const parsed = taskApprovalInputSchema.safeParse({
      title: 'متابعة عميل جديد',
      description: 'التواصل الداخلي لمراجعة احتياج العميل',
      priority: 'high',
      due_date: '2026-12-15',
    })
    expect(parsed.success).toBe(true)
    expect(isValidCalendarDate('2026-12-15')).toBe(true)
  })

  it('rejects malformed dates and out-of-range titles', () => {
    expect(taskApprovalInputSchema.safeParse({
      title: 'مهمة',
      due_date: '15/12/2026',
    }).success).toBe(false)
    expect(taskApprovalInputSchema.safeParse({
      title: 'x'.repeat(301),
    }).success).toBe(false)
    expect(isValidCalendarDate('2026-02-30')).toBe(false)
  })

  it('builds only the approved internal create-task action', () => {
    const input = taskApprovalInputSchema.parse({
      title: 'مراجعة العرض',
      priority: 'medium',
      project_id: null,
    })
    const parameters = buildTaskApprovalParameters(input, '00000000-0000-4000-8000-000000000001')
    expect(parameters).toEqual({
      action: 'create_task',
      source: 'ai_agent',
      payload: {
        title: 'مراجعة العرض',
        description: null,
        priority: 'medium',
        due_date: null,
        assigned_to: '00000000-0000-4000-8000-000000000001',
        project_id: null,
      },
    })
  })

  it('creates a deterministic SHA-256 hash independent of object key order', () => {
    const first = { action: 'create_task', payload: { title: 'Test', priority: 'low' } }
    const second = { payload: { priority: 'low', title: 'Test' }, action: 'create_task' }
    const hash = hashTaskApprovalParameters(first)
    expect(hash).toMatch(/^[a-f0-9]{64}$/)
    expect(hashTaskApprovalParameters(second)).toBe(hash)
  })
})
