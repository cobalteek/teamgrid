import { createError, defineEventHandler, getQuery, getRouterParam, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { requireOrganizationRole } from '~~/server/utils/member'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const t = await useTranslation(event)
  const organizationId = Number(getQuery(event).organizationId)
  const shiftId = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!Number.isInteger(organizationId) || organizationId <= 0 || !shiftId) {
    throw createError({ statusCode: 400, statusMessage: t('error.shift.notFound') })
  }

  await requireOrganizationRole(userId, organizationId, ['owner', 'admin'], t('error.onlyManager'))

  const existingShift = await prisma.shift.findUnique({
    where: { id: shiftId, organizationId },
  })

  if (!existingShift) {
    throw createError({ statusCode: 404, statusMessage: t('error.shift.notFound') })
  }

  const date = body?.date
  const allDay = body?.allDay === true
  const startTime = allDay ? null : body?.startTime
  const endTime = allDay ? null : body?.endTime
  const employeeId = body?.employeeId || null
  const positionId = body?.positionId || null
  const unpaidBreakMinutes = parseUnpaidBreakMinutes(body?.unpaidBreakMinutes)

  if (!date || Number.isNaN(new Date(`${date}T00:00:00Z`).getTime())) {
    throw createError({ statusCode: 400, statusMessage: t('validation.shift.requiredFields') })
  }

  if (
    (!allDay &&
      (!Number.isInteger(startTime) ||
        !Number.isInteger(endTime) ||
        startTime < 0 ||
        startTime > 1439 ||
        endTime < 0 ||
        endTime > 1439 ||
        startTime >= endTime)) ||
    (isUnpaidBreakValueProvided(body?.unpaidBreakMinutes) && unpaidBreakMinutes === null)
  ) {
    throw createError({ statusCode: 400, statusMessage: t('validation.shift.invalidTime') })
  }

  if (employeeId) {
    const employee = await prisma.employee.findUnique({ where: { id: employeeId, organizationId } })
    if (!employee)
      throw createError({ statusCode: 404, statusMessage: t('error.employee.notFound') })
  }

  if (positionId) {
    const position = await prisma.position.findUnique({ where: { id: positionId, organizationId } })
    if (!position)
      throw createError({ statusCode: 404, statusMessage: t('error.position.notFound') })
  }

  return prisma.shift.update({
    where: { id: shiftId, organizationId },
    data: {
      date: new Date(`${date}T00:00:00Z`),
      employeeId,
      positionId,
      allDay,
      startTime,
      endTime,
      unpaidBreakMinutes,
    },
    include: { employee: true, position: true, organization: true },
  })
})
