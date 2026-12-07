import { createError, getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  const eventId = getRouterParam(event, 'eventId')

  await requireGroupRole(userId, groupId, ['owner', 'admin'], 'error.group.onlyManager')

  if (!eventId) {
    throw createError({ statusCode: 400, statusMessage: 'error.group.eventNotFound' })
  }

  const groupEvent = await prisma.groupEvent.findFirst({
    where: { id: eventId, groupId },
    select: { id: true },
  })

  if (!groupEvent) {
    throw createError({ statusCode: 404, statusMessage: 'error.group.eventNotFound' })
  }

  await prisma.groupEvent.delete({ where: { id: eventId } })
  return { success: true }
})
