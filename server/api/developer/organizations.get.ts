import { prisma } from '~~/server/utils/prisma'
import { requireDeveloperAdmin } from '~~/server/utils/developer'

export default defineEventHandler(async (event) => {
  await requireDeveloperAdmin(event)

  return prisma.organization.findMany({
    select: {
      id: true,
      name: true,
      description: true,
      _count: { select: { members: true } },
    },
    orderBy: { name: 'asc' },
  })
})
