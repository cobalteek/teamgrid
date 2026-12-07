import { getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { parseGroupId, requireGroupRole } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const groupId = parseGroupId(getRouterParam(event, 'id'))
  const membership = await requireGroupRole(userId, groupId, ['owner', 'admin', 'member'])

  const group = await prisma.group.findUnique({
    where: { id: groupId },
    select: {
      id: true,
      name: true,
      description: true,
      createdAt: true,
      _count: { select: { members: true } },
      members: {
        orderBy: [{ role: 'asc' }, { user: { name: 'asc' } }],
        select: {
          userId: true,
          role: true,
          joinedAt: true,
          user: { select: { name: true, email: true } },
        },
      },
      shiftShares: {
        orderBy: { personalShift: { date: 'asc' } },
        select: {
          personalShift: {
            select: {
              id: true,
              userId: true,
              date: true,
              title: true,
              note: true,
              allDay: true,
              startTime: true,
              endTime: true,
              unpaidBreakMinutes: true,
              user: { select: { name: true } },
            },
          },
        },
      },
      events: {
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        select: {
          id: true,
          date: true,
          title: true,
          note: true,
          allDay: true,
          startTime: true,
          endTime: true,
        },
      },
    },
  })

  if (!group) {
    throw createError({ statusCode: 404, statusMessage: 'error.group.notFound' })
  }

  return {
    id: group.id,
    name: group.name,
    description: group.description,
    createdAt: group.createdAt,
    role: membership.role,
    memberCount: group._count.members,
    members: group.members.map((member) => ({
      userId: member.userId,
      name: member.user.name,
      email: member.user.email,
      role: member.role,
      joinedAt: member.joinedAt,
    })),
    sharedShifts: group.shiftShares.map(({ personalShift }) => ({
      id: personalShift.id,
      userId: personalShift.userId,
      userName: personalShift.user.name,
      date: personalShift.date,
      title: personalShift.title,
      note: personalShift.note,
      allDay: personalShift.allDay,
      startTime: personalShift.startTime,
      endTime: personalShift.endTime,
      unpaidBreakMinutes: personalShift.unpaidBreakMinutes,
      shares: [],
    })),
    events: group.events.map((groupEvent) => ({
      ...groupEvent,
      kind: 'groupEvent' as const,
    })),
  }
})
