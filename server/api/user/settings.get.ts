import { prisma } from '~~/server/utils/prisma'
import { requireAuthenticatedUser } from '~~/server/utils/auth'

export default defineEventHandler(async (event) => {
  const { userId } = await requireAuthenticatedUser(event)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      locale: true,
      theme: true,
      timeFormat: true,
      dateFormat: true,
      weekStartsOn: true,
      excludeRussianFiveTwoHolidays: true,
      sharePersonalShiftsByDefault: true,
      currency: true,
      salaryType: true,
      salaryAmount: true,
      showOrganizationShifts: true,
      organizationShiftOrganizationIds: true,
    },
  })

  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'error.auth.unAuth' })
  }

  const memberships = await prisma.organizationMember.findMany({
    where: { userId },
    select: { organizationId: true },
  })
  const organizationIds = new Set(memberships.map(({ organizationId }) => organizationId))

  return {
    ...user,
    organizationShiftOrganizationIds: Array.isArray(user.organizationShiftOrganizationIds)
      ? user.organizationShiftOrganizationIds.filter((organizationId): organizationId is number => {
          const numericId = typeof organizationId === 'number' ? organizationId : null
          return numericId !== null && Number.isInteger(numericId) && organizationIds.has(numericId)
        })
      : [],
  }
})
