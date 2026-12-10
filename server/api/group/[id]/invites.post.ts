import { getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { createGroupInviteToken, parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  await requireGroupRole(userId, groupId, ['owner', 'admin'], 'error.group.onlyManager')

  const { token, tokenHash } = createGroupInviteToken()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)

  await prisma.groupInvite.create({
    data: {
      groupId,
      createdById: userId,
      tokenHash,
      expiresAt,
    },
  })

  return {
    token,
    expiresAt,
  }
})
