import { describe, expect, it } from 'vitest'
import { getUniqueOrganizationId } from './org-membership'

describe('getUniqueOrganizationId', () => {
  it('returns the only organization for a valid membership', () => {
    expect(getUniqueOrganizationId([{ organization_id: 'org-a' }])).toBe('org-a')
  })

  it('fails closed when the user has no memberships', () => {
    expect(getUniqueOrganizationId([])).toBeNull()
  })

  it('fails closed when memberships are ambiguous', () => {
    expect(getUniqueOrganizationId([
      { organization_id: 'org-a' },
      { organization_id: 'org-b' },
    ])).toBeNull()
  })

  it('fails closed when the organization identifier is empty', () => {
    expect(getUniqueOrganizationId([{ organization_id: '' }])).toBeNull()
  })
})
