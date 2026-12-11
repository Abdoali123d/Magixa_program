import { describe, expect, it } from 'vitest'
import {
  getLeadFollowUpCutoff,
  getLeadFollowUpEventKey,
  isLeadFollowUpCandidate,
  type FollowUpLead,
} from './rules'

const cutoff = new Date('2026-12-10T10:00:00.000Z')

function lead(overrides: Partial<FollowUpLead> = {}): FollowUpLead {
  return {
    id: 'lead-1',
    business_name: 'MAGIXA prospect',
    status: 'CONTACTED',
    last_contacted_at: '2026-12-07T09:00:00.000Z',
    is_blocked: false,
    deleted_at: null,
    ...overrides,
  }
}

describe('lead follow-up automation rules', () => {
  it('uses the configured 72-hour stale window exactly', () => {
    const now = new Date('2026-12-10T10:00:00.000Z')
    expect(getLeadFollowUpCutoff(now).toISOString()).toBe('2026-12-07T10:00:00.000Z')
    expect(getLeadFollowUpCutoff(now, 48).toISOString()).toBe('2026-12-08T10:00:00.000Z')
  })

  it('rejects invalid cutoff inputs rather than silently disabling follow-ups', () => {
    expect(() => getLeadFollowUpCutoff(new Date(Number.NaN))).toThrow(RangeError)
    expect(() => getLeadFollowUpCutoff(cutoff, 0)).toThrow(RangeError)
    expect(() => getLeadFollowUpCutoff(cutoff, Number.NaN)).toThrow(RangeError)
  })
  it('selects a contacted lead whose last contact is older than the cutoff', () => {
    expect(isLeadFollowUpCandidate(lead(), cutoff)).toBe(true)
  })

  it('does not select blocked, deleted, or recently contacted leads', () => {
    expect(isLeadFollowUpCandidate(lead({ is_blocked: true }), cutoff)).toBe(false)
    expect(isLeadFollowUpCandidate(lead({ deleted_at: '2026-12-08T00:00:00.000Z' }), cutoff)).toBe(false)
    expect(isLeadFollowUpCandidate(lead({ last_contacted_at: '2026-12-10T10:01:00.000Z' }), cutoff)).toBe(false)
  })

  it('treats the cutoff instant as eligible and anything after it as recent', () => {
    expect(isLeadFollowUpCandidate(lead({ last_contacted_at: cutoff.toISOString() }), cutoff)).toBe(true)
    expect(isLeadFollowUpCandidate(lead({ last_contacted_at: '2026-12-10T10:00:00.001Z' }), cutoff)).toBe(false)
  })

  it('does not select leads with missing or invalid contact dates', () => {
    expect(isLeadFollowUpCandidate(lead({ last_contacted_at: null }), cutoff)).toBe(false)
    expect(isLeadFollowUpCandidate(lead({ last_contacted_at: 'not-a-date' }), cutoff)).toBe(false)
  })

  it('only selects statuses that represent a real prior conversation', () => {
    for (const status of ['NEW', 'RESEARCHED', 'QUALIFIED', 'WON', 'LOST', 'NOT_INTERESTED']) {
      expect(isLeadFollowUpCandidate(lead({ status }), cutoff)).toBe(false)
    }
    for (const status of ['CONTACTED', 'REPLIED', 'INTERESTED', 'MEETING_REQUESTED', 'PROPOSAL_SENT', 'NEGOTIATION', 'FOLLOW_UP_LATER']) {
      expect(isLeadFollowUpCandidate(lead({ status }), cutoff)).toBe(true)
    }
  })

  it('creates a stable event key for an unchanged last-contact timestamp', () => {
    const candidate = lead()
    expect(getLeadFollowUpEventKey(candidate)).toBe(getLeadFollowUpEventKey(candidate))
    expect(getLeadFollowUpEventKey(candidate)).toBe(
      'lead-follow-up:lead-1:2026-12-07T09:00:00.000Z'
    )
  })

  it('creates a new event key after the lead is contacted again', () => {
    const first = lead()
    const second = lead({ last_contacted_at: '2026-12-09T09:00:00.000Z' })
    expect(getLeadFollowUpEventKey(first)).not.toBe(getLeadFollowUpEventKey(second))
  })
})
