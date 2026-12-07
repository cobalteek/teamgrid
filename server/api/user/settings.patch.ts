import { prisma } from '~~/server/utils/prisma'
import { requireAuthenticatedUser } from '~~/server/utils/auth'
import { parseUserSettings } from '~~/server/utils/user-settings'

export default defineEventHandler(async (event) => {
  const { userId } = await requireAuthenticatedUser(event)
  const body = await readBody<Record<string, unknown>>(event)
  const settings = parseUserSettings(body || {})

  if (settings.organizationShiftOrganizationIds !== undefined) {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId },
      select: { organizationId: true },
    })
    const organizationIds = new Set(memberships.map(({ organizationId }) => organizationId))
    settings.organizationShiftOrganizationIds = settings.organizationShiftOrganizationIds.filter(
      (organizationId) => organizationIds.has(organizationId),
    )
  }

  const user = await prisma.user.update({
    where: { id: userId },
    data: settings,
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
