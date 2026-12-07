import { createHash, randomBytes } from 'node:crypto'
import { createError } from 'h3'
import type { GroupRole } from '~~/types/group'
import { prisma } from './prisma'

export const groupRoles: readonly GroupRole[] = ['owner', 'admin', 'member']

export function hashGroupInviteToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}

export function createGroupInviteToken() {
  const token = randomBytes(32).toString('hex')
  return {
    token,
    tokenHash: hashGroupInviteToken(token),
  }
}

export async function getGroupMembership(userId: string, groupId: number) {
  return prisma.groupMember.findUnique({
    where: {
      groupId_userId: {
        groupId,
        userId,
      },
    },
  })
}

export async function requireGroupRole(
  userId: string,
  groupId: number,
  allowedRoles: readonly GroupRole[],
  statusMessage = 'error.group.onlyMember',
) {
  const membership = await getGroupMembership(userId, groupId)

  if (!membership || !allowedRoles.includes(membership.role as GroupRole)) {
    throw createError({
      statusCode: 403,
      statusMessage,
    })
  }

  return membership
}

export function parseGroupId(value: unknown) {
  const groupId = Number(value)
  if (!Number.isInteger(groupId) || groupId <= 0) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.group.invalidId',
    })
  }

  return groupId
}
