import { prisma } from '~~/server/utils/prisma'
import { requireOrganizationRole } from '~~/server/utils/member'
import { defineEventHandler, createError, getQuery } from 'h3'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const t = await useTranslation(event)
  const query = getQuery(event)
  const positionId = query.positionId ? Number(query.positionId) : undefined
  const organizationId = query.organizationId ? Number(query.organizationId) : undefined

  if (!organizationId) {
    throw createError({
      statusCode: 400,
      statusMessage: t('error.organization.get'),
    })
  }

  await requireOrganizationRole(
    userId,
    organizationId,
    ['owner', 'admin', 'user'],
    t('error.onlyMember'),
  )

  const selectedFields = {
    id: true,
    name: true,
    fullName: true,
    salaryType: true,
    salaryAmount: true,
    unpaidBreakMinutes: true,
  }

  try {
    if (positionId) {
      const position = await prisma.position.findUnique({
        where: {
          id: positionId,
          organizationId: organizationId,
        },
        select: selectedFields,
      })

      if (!position) {
        throw createError({
          statusCode: 404,
          statusMessage: t('error.position.notFound'),
        })
      }

      return {
        id: position.id,
        name: position.name,
        fullName: position.fullName,
        salaryType: position.salaryType,
        salaryAmount: position.salaryAmount,
        unpaidBreakMinutes: position.unpaidBreakMinutes,
      }
    }

    const positions = await prisma.position.findMany({
      where: {
        organizationId: organizationId,
      },
      select: selectedFields,
    })

    if (!positions) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.position.notFound'),
      })
    }

    return positions.map((position) => ({
      id: position.id,
      name: position.name,
      fullName: position.fullName,
      organizationId: organizationId,
      salaryType: position.salaryType,
      salaryAmount: position.salaryAmount,
      unpaidBreakMinutes: position.unpaidBreakMinutes,
    }))
  } catch (error) {
    console.log(error)

    throw error
  }
})
