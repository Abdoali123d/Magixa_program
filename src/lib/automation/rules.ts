export const FOLLOW_UP_LEAD_STATUSES = [
  'CONTACTED',
  'REPLIED',
  'INTERESTED',
  'MEETING_REQUESTED',
  'PROPOSAL_SENT',
  'NEGOTIATION',
  'FOLLOW_UP_LATER',
] as const

export interface FollowUpLead {
  id: string
  business_name: string
  status: string
  last_contacted_at: string | null
  is_blocked: boolean
  deleted_at?: string | null
}

export function getLeadFollowUpCutoff(now: Date, staleAfterHours = 72): Date {
  if (!Number.isFinite(now.getTime())) {
    throw new RangeError('now must be a valid date')
  }
  if (!Number.isFinite(staleAfterHours) || staleAfterHours <= 0) {
    throw new RangeError('staleAfterHours must be a positive finite number')
  }
  return new Date(now.getTime() - staleAfterHours * 60 * 60 * 1000)
}

export function isLeadFollowUpCandidate(
  lead: FollowUpLead,
  cutoff: Date
): boolean {
  if (lead.is_blocked || lead.deleted_at) return false
  if (!FOLLOW_UP_LEAD_STATUSES.includes(lead.status as (typeof FOLLOW_UP_LEAD_STATUSES)[number])) {
    return false
  }

  if (!lead.last_contacted_at) return false
  const contactedAt = new Date(lead.last_contacted_at)
  if (!Number.isFinite(contactedAt.getTime())) return false

  return contactedAt.getTime() <= cutoff.getTime()
}

export function getLeadFollowUpEventKey(lead: FollowUpLead): string | null {
  if (!lead.last_contacted_at) return null
  const contactedAt = new Date(lead.last_contacted_at)
  if (!Number.isFinite(contactedAt.getTime())) return null
  return `lead-follow-up:${lead.id}:${contactedAt.toISOString()}`
}
