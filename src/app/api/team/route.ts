import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { resolveOrgId, getTeamMembers, writeAuditLog } from '@/lib/db'
import { z } from 'zod'

const inviteSchema = z.object({
  email: z.string().email().max(254),
  role: z.enum(['admin', 'member']).default('member'),
})

export async function GET() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const [membersResult, membershipResult] = await Promise.all([
    getTeamMembers(supabase, orgId),
    supabase
      .from('organization_members')
      .select('role')
      .eq('organization_id', orgId)
      .eq('user_id', user.id)
      .maybeSingle(),
  ])

  if (membersResult.error || membershipResult.error || !membershipResult.data) {
    return NextResponse.json({ error: 'تعذر تحميل بيانات الفريق.' }, { status: 500 })
  }

  const role = membershipResult.data.role as string
  const canManage = role === 'owner' || role === 'admin'
  let pendingInvitations = 0

  if (canManage) {
    const { count, error } = await supabase
      .from('invitations')
      .select('id', { count: 'exact', head: true })
      .eq('organization_id', orgId)
      .is('accepted_at', null)
      .gt('expires_at', new Date().toISOString())

    if (error) {
      console.error('Team invitation count failed:', error.code)
      return NextResponse.json({ error: 'تعذر تحميل الدعوات المعلقة.' }, { status: 500 })
    }
    pendingInvitations = count ?? 0
  }

  return NextResponse.json({
    members: membersResult.data ?? [],
    canManage,
    pendingInvitations,
  })
}

export async function POST(request: Request) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const orgId = await resolveOrgId(supabase, user.id)
  if (!orgId) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const parsed = inviteSchema.safeParse(body)
  if (!parsed.success) {
    return NextResponse.json({ error: 'Validation failed', details: parsed.error.flatten() }, { status: 422 })
  }

  // The SECURITY DEFINER RPC checks the caller's owner/admin role again and
  // reserves a seat under a per-organization advisory transaction lock.
  const { data, error } = await supabase.rpc('create_team_invitation', {
    p_email: parsed.data.email.trim().toLowerCase(),
    p_role: parsed.data.role,
  })

  if (error) {
    const message = error.message ?? ''
    if (message.includes('team_capacity_reached')) {
      return NextResponse.json({
        error: 'وصل الفريق إلى الحد الحالي البالغ 4 أعضاء، بما في ذلك الدعوات المعلقة.',
      }, { status: 409 })
    }
    if (message.includes('team_invitation_already_pending')) {
      return NextResponse.json({ error: 'هناك دعوة سارية بالفعل لهذا البريد الإلكتروني.' }, { status: 409 })
    }
    if (message.includes('team_invitation_user_already_member')) {
      return NextResponse.json({ error: 'هذا البريد الإلكتروني عضو بالفعل في الفريق.' }, { status: 409 })
    }
    if (message.includes('invitation_admin_required')) {
      return NextResponse.json({ error: 'إرسال الدعوات متاح للمالك والمدير فقط.' }, { status: 403 })
    }
    if (message.includes('invalid_invitation_email') || message.includes('invalid_invitation_role')) {
      return NextResponse.json({ error: 'بيانات الدعوة غير صالحة.' }, { status: 422 })
    }

    console.error('Atomic team invitation creation failed:', error.code)
    return NextResponse.json({ error: 'تعذر إنشاء الدعوة حاليًا.' }, { status: 500 })
  }

  const invitation = Array.isArray(data) ? data[0] : data
  if (!invitation?.invitation_id || !invitation?.invitation_token) {
    console.error('Atomic team invitation RPC returned no invitation row')
    return NextResponse.json({ error: 'تعذر تأكيد إنشاء الدعوة.' }, { status: 500 })
  }

  await writeAuditLog(supabase, orgId, user.id, 'invite', 'member', invitation.invitation_id, {
    email: invitation.invited_email,
    role: invitation.invited_role,
  })

  // No email provider is configured yet. Return a one-time, email-bound link
  // to the authenticated owner/admin so it can be shared manually.
  const invitationUrl = new URL(
    `/invite/${encodeURIComponent(invitation.invitation_token)}`,
    request.url
  ).toString()

  return NextResponse.json({
    invitation: {
      id: invitation.invitation_id,
      email: invitation.invited_email,
      role: invitation.invited_role,
      expiresAt: invitation.invitation_expires_at,
    },
    invitationUrl,
    emailSent: false,
  }, { status: 201 })
}
