export type DeveloperUser = {
  id: string
  name: string
  email: string
  memberships: Array<{
    organizationId: number
    organization: { name: string }
    role: { name: string }
  }>
}

export type DeveloperOrganization = {
  id: number
  name: string
  description: string
  _count: { members: number }
}
