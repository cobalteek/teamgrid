import { prisma } from '~~/server/utils/prisma'
import { requireUser } from '~~/server/utils/auth'
import { isValidEmail, isValidName } from '~~/shared/utils/validation'
import { EMPLOYEE_COLORS, POSITION_COLORS } from '~~/shared/utils/defaultColors'
import { requireOrganizationRole } from '~~/server/utils/member'
import { parseSalaryConfig } from '~~/server/utils/salary'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export default defineEventHandler(async (event) => {
  const { userId } = await requireUser(event)
  const body = await readBody(event)
  const t = await useTranslation(event)
  const { organizationId } = body

  try {
    await requireOrganizationRole(
      userId,
      organizationId,
      ['owner', 'admin'],
      t('error.user.onlyManager'),
    )

    const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : ''
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const surname = typeof body?.surname === 'string' ? body.surname.trim() : ''
    const middlename = typeof body?.middlename === 'string' ? body.middlename.trim() : ''
    const position = typeof body?.position === 'string' ? body.position.trim() : ''
    const salary = parseSalaryConfig(body, t('error.salary.invalid'), { preserveNone: true })
    const unpaidBreakMinutes = parseUnpaidBreakMinutes(body?.unpaidBreakMinutes)
    if (isUnpaidBreakValueProvided(body?.unpaidBreakMinutes) && unpaidBreakMinutes === null) {
      throw createError({ statusCode: 400, statusMessage: t('error.shift.invalidUnpaidBreak') })
    }

    if (!name || !email) {
      throw createError({
        statusCode: 400,
        statusMessage: t('validation.employee.requiredFields'),
      })
    }
    if (!isValidEmail(email)) {
      throw createError({ statusCode: 400, statusMessage: t('error.auth.invalidEmail') })
    }
    if (
      !isValidName(name) ||
      (surname.length > 0 && !isValidName(surname)) ||
      (middlename.length > 0 && !isValidName(middlename))
    ) {
      throw createError({ statusCode: 400, statusMessage: t('error.auth.nameLength') })
    }

    const exists = await prisma.employee.findUnique({
      where: { email_organizationId: { email, organizationId } },
    })

    if (exists) {
      throw createError({
        statusCode: 409,
        statusMessage: t('error.auth.emailExistAnEmployee'),
      })
    }

    const user = await prisma.user.findFirst({
      where: { email },
      select: {
        id: true,
        name: true,
        email: true,
        gender: true,
        emailVerifiedAt: true,
      },
    })

    if (user) {
      if (!user.emailVerifiedAt) {
        throw createError({
          statusCode: 403,
          statusMessage: t('error.auth.emailNotVerified'),
        })
      }

      const userRole = await prisma.role.findUnique({
        where: { name: 'user' },
        select: { id: true },
      })

      if (!userRole) {
        throw createError({
          statusCode: 500,
          statusMessage: 'error.role.notFound',
        })
      }

      await prisma.organizationMember.upsert({
        where: {
          userId_organizationId: {
            userId: user.id,
            organizationId,
          },
        },
        update: {},
        create: {
          userId: user.id,
          organizationId,
          roleId: userRole.id,
        },
      })
    }

    const positionsCount = await prisma.position.count({
      where: {
        organizationId,
      },
    })

    const colorIndexPosition = Math.min(positionsCount, POSITION_COLORS.length - 1)

    const colorPosition = POSITION_COLORS[colorIndexPosition]

    if (!colorPosition) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.color.notFound'),
      })
    }

    const positionRecord = await prisma.position.upsert({
      where: {
        organizationId_name: {
          organizationId,
          name: position,
        },
      },
      update: {},
      create: {
        name: position,
        fullName: `${t('ui.fullNamePosition')}_${position}`,
        organizationId: organizationId,
        color: colorPosition,
      },
    })

    const employeesCount = await prisma.employee.count({
      where: {
        organizationId,
      },
    })

    const colorIndexEmployee = Math.min(employeesCount, EMPLOYEE_COLORS.length - 1)

    const colorEmployee = EMPLOYEE_COLORS[colorIndexEmployee]

    if (!colorEmployee) {
      throw createError({
        statusCode: 404,
        statusMessage: t('error.color.notFound'),
      })
    }

    const lastEmployee = await prisma.employee.findFirst({
      where: { organizationId },
      orderBy: { sortOrder: 'desc' },
      select: { sortOrder: true },
    })

    const employee = await prisma.employee.create({
      data: {
        name,
        surname,
        middlename,
        email,
        positionId: positionRecord.id,
        organizationId: organizationId,
        color: colorEmployee,
        sortOrder: (lastEmployee?.sortOrder ?? -1) + 1,
        ...salary,
        unpaidBreakMinutes,
      },
    })

    return employee
  } catch (error) {
    console.log(error)
    throw error
  }
})
