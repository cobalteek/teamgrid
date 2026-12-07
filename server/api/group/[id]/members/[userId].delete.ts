import { createError, getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId: actorId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  const targetUserId = getRouterParam(event, 'userId')

  if (!targetUserId) {
    throw createError({ statusCode: 400, statusMessage: 'error.user.idRequired' })
  }

  const actor = await requireGroupRole(actorId, groupId, ['owner', 'admin'], 'error.group.onlyManager')
  const target = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  })

  if (!target) {
    throw createError({ statusCode: 404, statusMessage: 'error.group.memberNotFound' })
  }
  if (target.role === 'owner') {
    throw createError({ statusCode: 403, statusMessage: 'error.group.ownerProtected' })
  }
  if (actor.role === 'admin' && target.role === 'admin') {
    throw createError({ statusCode: 403, statusMessage: 'error.group.onlyOwner' })
  }

  await prisma.$transaction([
    prisma.groupShiftShare.deleteMany({
      where: {
        groupId,
        personalShift: { userId: targetUserId },
      },
    }),
    prisma.groupMember.delete({
      where: { groupId_userId: { groupId, userId: targetUserId } },
    }),
  ])

  return { success: true }
})
