import { getRouterParam, readBody } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'
import {
  normalizePersonalShiftNote,
  normalizePersonalShiftTitle,
  parsePersonalShiftDate,
  validatePersonalShiftTimes,
} from '~~/server/utils/personal-shift'
import type { GroupEventPayload } from '~~/types/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  await requireGroupRole(userId, groupId, ['owner', 'admin'], 'error.group.onlyManager')

  const body = await readBody<Partial<GroupEventPayload>>(event)
  const allDay = body?.allDay !== false
  const date = parsePersonalShiftDate(body?.date)
  const title = normalizePersonalShiftTitle(body?.title)
  const note = normalizePersonalShiftNote(body?.note)
  validatePersonalShiftTimes(allDay, body?.startTime, body?.endTime)

  const created = await prisma.groupEvent.create({
    data: {
      groupId,
      createdById: userId,
      date,
      title,
      note,
      allDay,
      startTime: allDay ? null : body.startTime,
      endTime: allDay ? null : body.endTime,
    },
    select: {
      id: true,
      date: true,
      title: true,
      note: true,
      allDay: true,
      startTime: true,
      endTime: true,
    },
  })

  return { ...created, kind: 'groupEvent' as const }
})
