import { createError, getQuery, getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const personalShiftId = getRouterParam(event, 'id')
  const groupId = parseGroupId(getQuery(event).groupId)

  if (!personalShiftId) {
    throw createError({ statusCode: 400, statusMessage: 'error.personalShift.notFound' })
  }

  await requireGroupRole(userId, groupId, ['owner', 'admin', 'member'])
  const shift = await prisma.personalShift.findFirst({
    where: { id: personalShiftId, userId },
  })

  if (!shift) {
    throw createError({ statusCode: 404, statusMessage: 'error.personalShift.notFound' })
  }

  await prisma.groupShiftShare.deleteMany({
    where: { groupId, personalShiftId },
  })

  return { success: true }
})
