import { createError, getRouterParam, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  await requireGroupRole(userId, groupId, ['owner', 'admin'], 'error.group.onlyManager')

  const body = await readBody(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim() : ''

  if (!name || name.length > 100 || description.length > 500) {
    throw createError({ statusCode: 400, statusMessage: 'error.group.invalidData' })
  }

  return prisma.group.update({
    where: { id: groupId },
    data: { name, description },
    select: { id: true, name: true, description: true, createdAt: true },
  })
})
