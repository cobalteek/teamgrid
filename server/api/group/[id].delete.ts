import { getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  await requireGroupRole(userId, groupId, ['owner'], 'error.group.onlyOwner')

  await prisma.group.delete({ where: { id: groupId } })
  return { success: true }
})
