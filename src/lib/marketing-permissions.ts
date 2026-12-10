export type OrganizationRole = 'owner' | 'admin' | 'member' | string

export function canManageMarketingCampaign(
  userId: string,
  creatorId: string,
  organizationRole: OrganizationRole
): boolean {
  return creatorId === userId || organizationRole === 'owner' || organizationRole === 'admin'
}
