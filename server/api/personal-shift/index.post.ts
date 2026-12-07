import { readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import {
  normalizePersonalShiftNote,
  normalizePersonalShiftTitle,
  parsePersonalShiftDate,
  parsePersonalShiftUnpaidBreak,
  validatePersonalShiftTimes,
} from '~~/server/utils/personal-shift'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody(event)
  const allDay = body?.allDay !== false
  const date = parsePersonalShiftDate(body?.date)
  const title = normalizePersonalShiftTitle(body?.title)
  const note = normalizePersonalShiftNote(body?.note)
  validatePersonalShiftTimes(allDay, body?.startTime, body?.endTime)
  const unpaidBreakMinutes = parsePersonalShiftUnpaidBreak(
    body?.unpaidBreakMinutes,
    allDay,
    body?.startTime,
    body?.endTime,
  )

  const shift = await prisma.personalShift.create({
    data: {
      userId,
      date,
      title,
      note,
      allDay,
      startTime: allDay ? null : body.startTime,
      endTime: allDay ? null : body.endTime,
      unpaidBreakMinutes,
    },
  })

  return { ...shift, shares: [] }
})
