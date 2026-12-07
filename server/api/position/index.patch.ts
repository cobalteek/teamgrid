import { prisma } from '~~/server/utils/prisma'
import { isValidName } from '~~/shared/utils/validation'
import { defineEventHandler, createError, getQuery } from 'h3'
import { requireOrganizationRole } from '~~/server/utils/member'
import { parseSalaryConfig } from '~~/server/utils/salary'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const t = await useTranslation(event)
  const query = getQuery(event)
  const organizationId = query.organizationId ? Number(query.organizationId) : undefined
  const positionId = query.positionId ? Number(query.positionId) : undefined
  const body = await readBody(event)
  const { name, fullName } = body
  const salary = parseSalaryConfig(body, t('error.salary.invalid'))
  const unpaidBreakMinutes = parseUnpaidBreakMinutes(body?.unpaidBreakMinutes)
  if (isUnpaidBreakValueProvided(body?.unpaidBreakMinutes) && unpaidBreakMinutes === null) {
    throw createError({ statusCode: 400, statusMessage: t('error.shift.invalidUnpaidBreak') })
  }
  if (!isValidName(name) || !isValidName(fullName)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.invalidName',
    })
  }
  if (!organizationId || Number.isNaN(organizationId)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.organization.get',
    })
  }
  await requireOrganizationRole(userId, organizationId, ['owner', 'admin'], 'error.onlyManager')

  const position = await prisma.position.findUnique({
    where: {
      id: positionId,
      organizationId,
    },
  })

  if (!position) {
    throw createError({
      statusCode: 404,
      statusMessage: 'error.position.notFound',
    })
  }
  const changePosition = await prisma.position.update({
    where: {
      id: position.id,
      organizationId,
    },
    data: {
      name,
      fullName,
      ...salary,
      unpaidBreakMinutes,
    },
  })

  return changePosition
})
