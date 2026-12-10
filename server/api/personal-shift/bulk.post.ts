import { createError, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'
import {
  normalizePersonalShiftNote,
  normalizePersonalShiftTitle,
  parsePersonalShiftDate,
  parsePersonalShiftUnpaidBreak,
  validatePersonalShiftTimes,
} from '~~/server/utils/personal-shift'
import type { PersonalShiftBulkPayload } from '~~/types/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody<Partial<PersonalShiftBulkPayload>>(event)

  if (!Array.isArray(body?.shifts) || body.shifts.length === 0 || body.shifts.length > 366) {
    throw createError({ statusCode: 400, statusMessage: 'error.personalShift.invalidData' })
  }

  const rawGroupIds = Array.isArray(body.groupIds) ? body.groupIds : []
  const groupIds = [...new Set(rawGroupIds.map((groupId) => parseGroupId(groupId)))]

  await Promise.all(
    groupIds.map((groupId) => requireGroupRole(userId, groupId, ['owner', 'admin', 'member'])),
  )

  const shifts = body.shifts.map((payload) => {
    const allDay = payload?.allDay !== false
    const date = parsePersonalShiftDate(payload?.date)
    const title = normalizePersonalShiftTitle(payload?.title)
    const note = normalizePersonalShiftNote(payload?.note)
    validatePersonalShiftTimes(allDay, payload?.startTime, payload?.endTime)
    const unpaidBreakMinutes = parsePersonalShiftUnpaidBreak(
      payload?.unpaidBreakMinutes,
      allDay,
      payload?.startTime,
      payload?.endTime,
    )

    return {
      date,
      title,
      note,
      allDay,
      startTime: allDay ? null : payload.startTime,
      endTime: allDay ? null : payload.endTime,
      unpaidBreakMinutes,
    }
  })

  const created = await prisma.$transaction(async (transaction) => {
    const result = []

    for (const shift of shifts) {
      const createdShift = await transaction.personalShift.create({
        data: {
          userId,
          ...shift,
          shares: groupIds.length
            ? { create: groupIds.map((groupId) => ({ groupId })) }
            : undefined,
        },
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

      result.push(createdShift)
    }

    return result
  })

  return created.map((shift) => ({
    ...shift,
    shares: shift.shares.map((share) => ({
      groupId: share.groupId,
      groupName: share.group.name,
    })),
  }))
})
