import { prisma } from '~~/server/utils/prisma'
import { defineEventHandler, createError } from 'h3'
import { requireDeveloperAdmin } from '~~/server/utils/developer'

export default defineEventHandler(async (event) => {
  const t = await useTranslation(event)
  await requireDeveloperAdmin(event)
  const body = await readBody(event)
  const { name, description, userId: targetUserId } = body

  if (!name) {
    throw createError({
      statusCode: 400,
      statusMessage: t('validation.organization.requiredFields'),
    })
  }

  if (!isValidName(name)) {
    throw createError({
      statusCode: 400,
      statusMessage: t('error.auth.nameLength'),
    })
  }

  if (typeof targetUserId !== 'string' || !targetUserId) {
    throw createError({
      statusCode: 400,
      statusMessage: t('error.user.notFound'),
    })
  }

  try {
    const ownerRole = await prisma.role.findUnique({
      where: { name: 'owner' },
      select: { id: true },
    })

    if (!ownerRole) {
      throw createError({
        statusCode: 500,
        statusMessage: 'error.role.notFound',
      })
    }

    const targetUser = await prisma.user.findUnique({
      where: { id: targetUserId },
      select: { id: true, emailVerifiedAt: true },
    })

    if (!targetUser || !targetUser.emailVerifiedAt) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.user.notFound'),
      })
    }

    const newOrganization = await prisma.organization.create({
      data: {
        name,
        description: typeof description === 'string' ? description : '',
        members: {
          create: {
            userId: targetUser.id,
            roleId: ownerRole.id,
          },
        },
      },
    })

    if (!newOrganization) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.organization.notCreate'),
      })
    }

    return newOrganization
  } catch (error) {
    console.error(error)
    throw error
  }
})
