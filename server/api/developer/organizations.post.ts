import { prisma } from '~~/server/utils/prisma'
import { requireDeveloperAdmin } from '~~/server/utils/developer'
import { isValidName } from '~~/shared/utils/validation'
import { Prisma } from '@prisma/client'

export default defineEventHandler(async (event) => {
  await requireDeveloperAdmin(event)
  const body = await readBody(event)
  const name = typeof body?.name === 'string' ? body.name.trim() : ''
  const description = typeof body?.description === 'string' ? body.description.trim() : ''
  const userId = typeof body?.userId === 'string' ? body.userId : ''

  if (!isValidName(name) || !userId) {
    throw createError({ statusCode: 400, statusMessage: 'error.developer.invalidOrganization' })
  }

  const [targetUser, ownerRole] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, emailVerifiedAt: true },
    }),
    prisma.role.findUnique({ where: { name: 'owner' }, select: { id: true } }),
  ])

  if (!targetUser?.emailVerifiedAt) {
    throw createError({ statusCode: 404, statusMessage: 'error.user.notFound' })
  }

  if (!ownerRole) {
    throw createError({ statusCode: 500, statusMessage: 'error.role.notFound' })
  }

  try {
    return await prisma.organization.create({
      data: {
        name,
        description,
        members: { create: { userId: targetUser.id, roleId: ownerRole.id } },
      },
      select: { id: true, name: true, description: true },
    })
  } catch (error: unknown) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
      throw createError({ statusCode: 409, statusMessage: 'error.developer.organizationExists' })
    }
    throw error
  }
})
