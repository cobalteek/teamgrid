import { createError, getRouterParam } from 'h3'
import { prisma } from '~~/server/utils/prisma'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const id = getRouterParam(event, 'id')

  if (!id) {
    throw createError({ statusCode: 400, statusMessage: 'error.personalShift.notFound' })
  }

  const shift = await prisma.personalShift.findFirst({ where: { id, userId } })
  if (!shift) {
    throw createError({ statusCode: 404, statusMessage: 'error.personalShift.notFound' })
  }

  await prisma.personalShift.delete({ where: { id } })
  return { success: true }
})
