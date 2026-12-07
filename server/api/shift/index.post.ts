import { prisma } from '~~/server/utils/prisma'
import { defineEventHandler, createError } from 'h3'
import { requireOrganizationRole } from '~~/server/utils/member'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const t = await useTranslation(event)
  const body = await readBody(event)
  const query = getQuery(event)
  const organizationId = query.organizationId ? Number(query.organizationId) : undefined

  const { date, employeeId, positionId } = body
  const allDay = body.allDay !== false
  const startTime = allDay ? null : body.startTime
  const endTime = allDay ? null : body.endTime
  const unpaidBreakMinutes = parseUnpaidBreakMinutes(body.unpaidBreakMinutes)

  if (isUnpaidBreakValueProvided(body.unpaidBreakMinutes) && unpaidBreakMinutes === null) {
    throw createError({ statusCode: 400, statusMessage: t('error.shift.invalidUnpaidBreak') })
  }

  if (!date) {
    throw createError({
      statusCode: 400,
      statusMessage: t('validation.shift.requiredFields'),
    })
  }

  if (
    !allDay &&
    (!Number.isInteger(startTime) ||
      !Number.isInteger(endTime) ||
      startTime < 0 ||
      startTime > 1439 ||
      endTime < 0 ||
      endTime > 1439 ||
      startTime >= endTime)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: t('validation.shift.invalidTime'),
    })
  }

  if (!organizationId) {
    throw createError({
      statusCode: 400,
      statusMessage: t('error.organization.get'),
    })
  }

  await requireOrganizationRole(userId, organizationId, ['owner', 'admin'], t('error.onlyManager'))

  if (employeeId) {
    const employee = await prisma.employee.findUnique({
      where: { id: employeeId, organizationId },
    })

    if (!employee) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.employee.notFound'),
      })
    }
  }

  if (positionId) {
    const position = await prisma.position.findUnique({
      where: { id: positionId, organizationId },
    })

    if (!position) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.position.notFound'),
      })
    }
  }

  try {
    const shift = await prisma.shift.create({
      data: {
        date,
        employeeId: employeeId || null,
        positionId: positionId || null,
        organizationId,
        allDay,
        startTime,
        endTime,
        unpaidBreakMinutes,
      },
      include: {
        employee: true,
        position: true,
        organization: true,
      },
    })

    return shift
  } catch (error) {
    console.error(error)

    throw error
  }
})
