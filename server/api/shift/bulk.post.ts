import { prisma } from '~~/server/utils/prisma'
import { defineEventHandler, createError, readBody } from 'h3'
import { requireOrganizationRole } from '~~/server/utils/member'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const t = await useTranslation(event)
  const body = await readBody(event)
  const shifts = body?.shifts
  const organizationId = Number(body?.organizationId)

  if (!Array.isArray(shifts) || shifts.length === 0) {
    throw createError({ statusCode: 400, statusMessage: t('error.bulk.notFound') })
  }
  if (!Number.isInteger(organizationId) || organizationId <= 0) {
    throw createError({ statusCode: 400, statusMessage: t('error.organization.get') })
  }

  await requireOrganizationRole(userId, organizationId, ['owner', 'admin'], t('error.onlyManager'))

  for (const shift of shifts) {
    if (
      !shift ||
      !shift.date ||
      (typeof shift.employeeId !== 'string' && shift.employeeId !== null) ||
      (!Number.isInteger(shift.positionId) && shift.positionId !== null)
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: t('validation.shift.requiredFields'),
      })
    }

    if (Number.isNaN(new Date(shift.date).getTime())) {
      throw createError({
        statusCode: 400,
        statusMessage: t('error.shift.notFound'),
      })
    }

    const allDay = shift.allDay !== false
    const unpaidBreakMinutes = parseUnpaidBreakMinutes(shift.unpaidBreakMinutes)
    if (isUnpaidBreakValueProvided(shift.unpaidBreakMinutes) && unpaidBreakMinutes === null) {
      throw createError({ statusCode: 400, statusMessage: t('error.shift.invalidUnpaidBreak') })
    }
    if (
      !allDay &&
      (!Number.isInteger(shift.startTime) ||
        !Number.isInteger(shift.endTime) ||
        shift.startTime < 0 ||
        shift.startTime > 1439 ||
        shift.endTime < 0 ||
        shift.endTime > 1439 ||
        shift.startTime >= shift.endTime)
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: t('validation.shift.invalidTime'),
      })
    }
  }

  const employeeIds = [
    ...new Set(
      shifts
        .map((shift) => shift.employeeId)
        .filter((employeeId): employeeId is string => Boolean(employeeId)),
    ),
  ]

  if (employeeIds.length > 0) {
    const employees = await prisma.employee.findMany({
      where: { id: { in: employeeIds }, organizationId },
    })
    if (employees.length !== employeeIds.length) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.employee.notFound'),
      })
    }
  }

  const positionIds = [
    ...new Set(
      shifts
        .map((shift) => shift.positionId)
        .filter((positionId): positionId is number => Number.isInteger(positionId)),
    ),
  ]

  if (positionIds.length > 0) {
    const positions = await prisma.position.findMany({
      where: { id: { in: positionIds }, organizationId },
    })
    if (positions.length !== positionIds.length) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.position.notFound'),
      })
    }
  }

  try {
    const createdShifts = await prisma.$transaction(
      shifts.map((shift) => {
        const allDay = shift.allDay !== false
        return prisma.shift.create({
          data: {
            date: shift.date,
            employeeId: shift.employeeId ?? null,
            positionId: shift.positionId ?? null,
            organizationId,
            allDay,
            startTime: allDay ? null : shift.startTime,
            endTime: allDay ? null : shift.endTime,
            unpaidBreakMinutes: parseUnpaidBreakMinutes(shift.unpaidBreakMinutes),
          },
          include: { employee: true, position: true, organization: true },
        })
      }),
    )
    return createdShifts
  } catch (error) {
    console.error(error)
    throw error
  }
})
