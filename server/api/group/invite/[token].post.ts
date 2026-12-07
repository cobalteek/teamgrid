import { createError, getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { hashGroupInviteToken } from '~~/server/utils/group'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const token = getRouterParam(event, 'token')

  if (!token) {
    throw createError({ statusCode: 400, statusMessage: 'error.group.invalidInvite' })
  }

  const invite = await prisma.groupInvite.findUnique({
    where: { tokenHash: hashGroupInviteToken(token) },
    select: { id: true, groupId: true, expiresAt: true, acceptedAt: true },
  })

  if (!invite || invite.expiresAt <= new Date()) {
    throw createError({ statusCode: 410, statusMessage: 'error.group.inviteExpired' })
  }

  const membership = await prisma.$transaction(async (tx) => {
    const existing = await tx.groupMember.findUnique({
      where: { groupId_userId: { groupId: invite.groupId, userId } },
    })

    const result =
      existing ??
      (await tx.groupMember.create({
        data: { groupId: invite.groupId, userId, role: 'member' },
      }))

    if (!invite.acceptedAt) {
      await tx.groupInvite.update({
        where: { id: invite.id },
        data: { acceptedAt: new Date() },
      })
    }

    return result
  })

  return { groupId: membership.groupId }
})
