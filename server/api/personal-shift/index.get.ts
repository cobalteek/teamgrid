import { getQuery } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parsePersonalShiftDate } from '~~/server/utils/personal-shift'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const query = getQuery(event)
  const startDate = query.startDate ? parsePersonalShiftDate(query.startDate) : undefined
  const endDate = query.endDate ? parsePersonalShiftDate(query.endDate) : undefined

  const shifts = await prisma.personalShift.findMany({
    where: {
      userId,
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
      title: true,
      note: true,
      allDay: true,
      startTime: true,
      endTime: true,
      unpaidBreakMinutes: true,
      shares: {
        select: {
          groupId: true,
          group: { select: { name: true } },
        },
      },
    },
  })

  return shifts.map((shift) => ({
    ...shift,
    shares: shift.shares.map((share) => ({
      groupId: share.groupId,
      groupName: share.group.name,
    })),
  }))
})
