import { describe, expect, it } from 'vitest'
import { canManageMarketingCampaign } from './marketing-permissions'

describe('marketing campaign permissions', () => {
  it('allows a creator to manage their own campaign', () => {
    expect(canManageMarketingCampaign('user-a', 'user-a', 'member')).toBe(true)
  })

  it('prevents a regular member from managing another member campaign', () => {
    expect(canManageMarketingCampaign('user-a', 'user-b', 'member')).toBe(false)
  })

  it('allows organization admins to manage any campaign in their organization', () => {
    expect(canManageMarketingCampaign('user-a', 'user-b', 'admin')).toBe(true)
    expect(canManageMarketingCampaign('user-a', 'user-b', 'owner')).toBe(true)
  })

  it('does not grant access for unknown roles unless the caller is the creator', () => {
    expect(canManageMarketingCampaign('user-a', 'user-b', 'unknown')).toBe(false)
    expect(canManageMarketingCampaign('user-a', 'user-a', 'unknown')).toBe(true)
  })
})
