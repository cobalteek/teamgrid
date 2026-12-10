import { createError, getQuery } from 'h3'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const query = getQuery(event)
  const startDate = query.startDate ? new Date(`${String(query.startDate)}T00:00:00Z`) : undefined
  const endDate = query.endDate ? new Date(`${String(query.endDate)}T00:00:00Z`) : undefined

  if (
    (startDate && Number.isNaN(startDate.getTime())) ||
    (endDate && Number.isNaN(endDate.getTime())) ||
    (startDate && endDate && startDate >= endDate)
  ) {
    throw createError({ statusCode: 400, statusMessage: 'error.shift.notFound' })
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { email: true },
  })
  if (!user) {
    throw createError({ statusCode: 401, statusMessage: 'error.auth.unAuth' })
  }

  const memberships = await prisma.organizationMember.findMany({
    where: { userId },
    select: {
      organization: {
        select: { id: true, name: true },
      },
    },
  })
  const organizations = new Map(
    memberships.map(({ organization }) => [organization.id, organization]),
  )

  if (!organizations.size) return []

  const shifts = await prisma.shift.findMany({
    where: {
      organizationId: { in: [...organizations.keys()] },
      employee: { email: user.email },
      ...((startDate || endDate) && {
        date: {
          ...(startDate && { gte: startDate }),
          ...(endDate && { lt: endDate }),
        },
      }),
    },
    orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    select: {
      id: true,
      date: true,
      allDay: true,
      startTime: true,
      endTime: true,
      unpaidBreakMinutes: true,
      organizationId: true,
      position: { select: { name: true } },
      organization: { select: { name: true } },
    },
  })

  return shifts.map((shift) => ({
    id: shift.id,
    date: shift.date,
    title: shift.position?.name ?? 'Shift',
    note: null,
    allDay: shift.allDay,
    startTime: shift.startTime,
    endTime: shift.endTime,
    unpaidBreakMinutes: shift.unpaidBreakMinutes,
    organizationId: shift.organizationId,
    organizationName: shift.organization.name,
    kind: 'organizationShift' as const,
  }))
})
