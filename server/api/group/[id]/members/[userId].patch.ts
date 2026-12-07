import { createError, getRouterParam, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId: actorId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  const targetUserId = getRouterParam(event, 'userId')
  const role = (await readBody(event))?.role

  if (!targetUserId || (role !== 'admin' && role !== 'member')) {
    throw createError({ statusCode: 400, statusMessage: 'error.group.invalidRole' })
  }

  await requireGroupRole(actorId, groupId, ['owner'], 'error.group.onlyOwner')
  const target = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId, userId: targetUserId } },
  })

  if (!target || target.role === 'owner') {
    throw createError({ statusCode: 404, statusMessage: 'error.group.memberNotFound' })
  }

  return prisma.groupMember.update({
    where: { groupId_userId: { groupId, userId: targetUserId } },
    data: { role },
    select: { groupId: true, userId: true, role: true },
  })
})
