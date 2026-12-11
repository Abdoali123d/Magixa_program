import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const updateTaskSchema = z.object({
  title: z.string().min(2).max(300).trim().optional(),
  description: z.string().max(2000).nullable().optional(),
  project_id: z.string().uuid().nullable().optional(),
  parent_task_id: z.string().uuid().nullable().optional(),
  status: z.enum(['todo', 'in_progress', 'review', 'done', 'cancelled']).optional(),
  priority: z.enum(['low', 'medium', 'high', 'urgent']).optional(),
  assigned_to: z.string().uuid().nullable().optional(),
  due_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
  completed_at: z.string().datetime().nullable().optional(),
}).strict().refine(value => Object.keys(value).length > 0, {
  message: 'At least one field must be provided',
})

type Context = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try { body = await request.json() } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = updateTaskSchema.safeParse(body)
  if (!parsed.success) return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })

  const updates: Record<string, unknown> = { ...parsed.data }
  if (parsed.data.status === 'done' && !Object.prototype.hasOwnProperty.call(parsed.data, 'completed_at')) {
    updates.completed_at = new Date().toISOString()
  } else if (parsed.data.status && parsed.data.status !== 'done' && !Object.prototype.hasOwnProperty.call(parsed.data, 'completed_at')) {
    updates.completed_at = null
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select()
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to update task' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'update', 'task', id, {
    updated_fields: Object.keys(parsed.data),
    status: data.status,
    priority: data.priority,
  })
  return NextResponse.json({ task: data })
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: 'Invalid task ID' }, { status: 400 })

  const supabase = await createClient()
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const organizationId = await resolveOrgId(supabase, user.id)
  if (!organizationId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const { data, error } = await supabase
    .from('tasks')
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id)
    .eq('organization_id', organizationId)
    .is('deleted_at', null)
    .select('id,title')
    .maybeSingle()

  if (error) return NextResponse.json({ error: 'Unable to archive task' }, { status: 500 })
  if (!data) return NextResponse.json({ error: 'Task not found' }, { status: 404 })

  await writeAuditLog(supabase, organizationId, user.id, 'archive', 'task', id, { title: data.title })
  return NextResponse.json({ archived: true, id: data.id })
}
