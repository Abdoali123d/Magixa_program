export interface OrganizationMembershipRow {
  organization_id: string
}

/** Return an organization only when the user has exactly one membership. */
export function getUniqueOrganizationId(
  memberships: readonly OrganizationMembershipRow[]
): string | null {
  if (memberships.length !== 1) return null
  const organizationId = memberships[0]?.organization_id
  return typeof organizationId === 'string' && organizationId.length > 0
    ? organizationId
    : null
}
