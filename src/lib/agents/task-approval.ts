import { createHash } from 'node:crypto'
import { z } from 'zod'
import { stableStringify } from '@/lib/utils'

export const taskApprovalInputSchema = z.object({
  title: z.string().trim().min(2).max(300),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).default('medium'),
  due_date: z.string().regex(/^\\d{4}-\\d{2}-\\d{2}$/).nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
}).strict()

export type TaskApprovalInput = z.infer<typeof taskApprovalInputSchema>

export function isValidCalendarDate(value: string): boolean {
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export function buildTaskApprovalParameters(
  input: TaskApprovalInput,
  assignedTo: string
): Record<string, unknown> {
  return {
    action: 'create_task',
    source: 'ai_agent',
    payload: {
      title: input.title,
      description: input.description?.trim() || null,
      priority: input.priority,
      due_date: input.due_date || null,
      assigned_to: assignedTo,
      project_id: input.project_id || null,
    },
  }
}

export function hashTaskApprovalParameters(parameters: Record<string, unknown>): string {
  return createHash('sha256').update(stableStringify(parameters)).digest('hex')
}
