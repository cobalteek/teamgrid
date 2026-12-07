import { createError, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim() : ''

  if (!name || name.length > 100 || description.length > 500) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.group.invalidData',
    })
  }

  const group = await prisma.$transaction(async (tx) => {
    const created = await tx.group.create({
      data: {
        name,
        description,
        createdById: userId,
      },
    })

    await tx.groupMember.create({
      data: {
        groupId: created.id,
        userId,
        role: 'owner',
      },
    })

    return created
  })

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    createdAt: group.createdAt,
    role: 'owner',
    memberCount: 1,
  }
})
