import { prisma } from '~~/server/utils/prisma'
import { requireDeveloperAdmin } from '~~/server/utils/developer'
import type { OrganizationRole } from '~~/types/organization'

const roles: readonly OrganizationRole[] = ['owner', 'admin', 'user']

export default defineEventHandler(async (event) => {
  await requireDeveloperAdmin(event)
  const body = await readBody(event)
  const organizationId = Number(body?.organizationId)
  const userId = typeof body?.userId === 'string' ? body.userId : ''
  const roleName = typeof body?.role === 'string' ? body.role : 'user'

  if (!Number.isInteger(organizationId) || !userId || !roles.includes(roleName as OrganizationRole)) {
    throw createError({ statusCode: 400, statusMessage: 'error.developer.invalidAssignment' })
  }

  const [organization, user, role] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } }),
    prisma.user.findUnique({ where: { id: userId }, select: { id: true, emailVerifiedAt: true } }),
    prisma.role.findUnique({ where: { name: roleName }, select: { id: true, name: true } }),
  ])

  if (!organization || !user?.emailVerifiedAt || !role) {
    throw createError({ statusCode: 404, statusMessage: 'error.developer.targetNotFound' })
  }

  return prisma.organizationMember.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: organization.id } },
    create: { userId: user.id, organizationId: organization.id, roleId: role.id },
    update: { roleId: role.id },
    select: {
      userId: true,
      organizationId: true,
      role: { select: { name: true } },
    },
  })
})
