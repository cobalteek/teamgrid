import { createError, getRouterParam, readBody } from 'h3'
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
  const id = getRouterParam(event, 'id')
  const body = await readBody(event)

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'error.personalShift.notFound' })
  }

  const existing = await prisma.personalShift.findFirst({ where: { id, userId } })
  if (!existing) {
    throw createError({ statusCode: 404, statusMessage: 'error.personalShift.notFound' })
  }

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

  const shift = await prisma.personalShift.update({
    where: { id },
    data: {
      date,
      title,
      note,
      allDay,
      startTime: allDay ? null : body.startTime,
      endTime: allDay ? null : body.endTime,
      unpaidBreakMinutes,
    },
  })

  return shift
})
