import { prisma } from '~~/server/utils/prisma'
import { requireDeveloperAdmin } from '~~/server/utils/developer'

export default defineEventHandler(async (event) => {
  await requireDeveloperAdmin(event)

  return prisma.user.findMany({
    where: { emailVerifiedAt: { not: null } },
    select: {
      id: true,
      name: true,
      email: true,
      memberships: {
        select: {
          organizationId: true,
          organization: { select: { name: true } },
          role: { select: { name: true } },
        },
      },
    },
    orderBy: [{ name: 'asc' }, { email: 'asc' }],
  })
})
