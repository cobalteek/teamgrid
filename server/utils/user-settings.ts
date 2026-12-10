import {
  currencyOptions,
  personalSalaryTypes,
  dateFormats,
  timeFormats,
  userLocales,
  userThemes,
  weekStartOptions,
  type UserSettings,
} from '~~/types/user-settings'
import { normalizeSalaryAmount } from '~~/types/salary'

const settingsKeys = [
  'locale',
  'theme',
  'timeFormat',
  'dateFormat',
  'weekStartsOn',
  'currency',
] as const
const booleanSettingsKeys = [
  'excludeRussianFiveTwoHolidays',
  'sharePersonalShiftsByDefault',
  'showOrganizationShifts',
] as const

type SettingsKey = (typeof settingsKeys)[number]

const allowedValues: Record<SettingsKey, readonly string[]> = {
  locale: userLocales,
  theme: userThemes,
  timeFormat: timeFormats,
  dateFormat: dateFormats,
  weekStartsOn: weekStartOptions,
  currency: currencyOptions,
}

export function parseUserSettings(body: Record<string, unknown>) {
  const update: Partial<UserSettings> = {}

  for (const key of settingsKeys) {
    if (body[key] === undefined) continue

    if (typeof body[key] !== 'string' || !allowedValues[key].includes(body[key])) {
      throw createError({
        statusCode: 400,
        statusMessage: 'error.user.settingsInvalid',
      })
    }

    update[key] = body[key] as never
  }

  for (const key of booleanSettingsKeys) {
    if (body[key] === undefined) continue

    if (typeof body[key] !== 'boolean') {
      throw createError({
        statusCode: 400,
        statusMessage: 'error.user.settingsInvalid',
      })
    }

    update[key] = body[key]
  }

  if (body.salaryType !== undefined) {
    if (
      typeof body.salaryType !== 'string' ||
      !personalSalaryTypes.includes(body.salaryType as never)
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'error.user.settingsInvalid',
      })
    }

    update.salaryType = body.salaryType as UserSettings['salaryType']
  }

  if (body.salaryAmount !== undefined) {
    const salaryAmount = normalizeSalaryAmount(body.salaryAmount)
    if (body.salaryAmount !== null && salaryAmount === null) {
      throw createError({
        statusCode: 400,
        statusMessage: 'error.user.settingsInvalid',
      })
    }

    update.salaryAmount = salaryAmount
  }

  if (body.organizationShiftOrganizationIds !== undefined) {
    if (
      !Array.isArray(body.organizationShiftOrganizationIds) ||
      body.organizationShiftOrganizationIds.some(
        (organizationId) => !Number.isInteger(organizationId) || organizationId <= 0,
      )
    ) {
      throw createError({
        statusCode: 400,
        statusMessage: 'error.user.settingsInvalid',
      })
    }

    update.organizationShiftOrganizationIds = [
      ...new Set(body.organizationShiftOrganizationIds as number[]),
    ]
  }

  return update
}
