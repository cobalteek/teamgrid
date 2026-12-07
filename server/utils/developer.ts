import { createError } from 'h3'
import { prisma } from '~~/server/utils/prisma'
import { requireUser } from '~~/server/utils/auth'

function configuredDeveloperEmails() {
  return (process.env.DEVELOPER_ADMIN_EMAILS ?? process.env.NOTIFICATION_ADMIN_EMAILS ?? '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean)
}

export function isDeveloperAdminUser(user: { email: string; isDeveloperAdmin: boolean }) {
  return user.isDeveloperAdmin || configuredDeveloperEmails().includes(user.email.toLowerCase())
}

export async function requireDeveloperAdmin(event: Parameters<typeof requireUser>[0]) {
  const { userId } = await requireUser(event)
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, isDeveloperAdmin: true },
  })

  if (!user || !isDeveloperAdminUser(user)) {
    throw createError({
      statusCode: 403,
      statusMessage: 'error.developer.onlyAdmin',
    })
  }

  return user
}
