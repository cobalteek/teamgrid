import { createError } from 'h3'
import { isUnpaidBreakValueProvided, parseUnpaidBreakMinutes } from '~~/shared/utils/unpaidBreak'

export function parsePersonalShiftDate(value: unknown) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.personalShift.invalidDate',
    })
  }

  const date = new Date(`${value}T00:00:00.000Z`)
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.personalShift.invalidDate',
    })
  }

  return date
}

export function validatePersonalShiftTimes(allDay: boolean, startTime: unknown, endTime: unknown) {
  if (allDay) return

  if (
    !Number.isInteger(startTime) ||
    !Number.isInteger(endTime) ||
    (startTime as number) < 0 ||
    (startTime as number) > 1439 ||
    (endTime as number) < 0 ||
    (endTime as number) > 1439 ||
    (startTime as number) >= (endTime as number)
  ) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.personalShift.invalidTime',
    })
  }
}

export function parsePersonalShiftUnpaidBreak(
  value: unknown,
  allDay: boolean,
  startTime: unknown,
  endTime: unknown,
) {
  const unpaidBreakMinutes = parseUnpaidBreakMinutes(value)
  if (isUnpaidBreakValueProvided(value) && unpaidBreakMinutes === null) {
    throw createError({ statusCode: 400, statusMessage: 'error.shift.invalidUnpaidBreak' })
  }

  if (
    !allDay &&
    unpaidBreakMinutes !== null &&
    Number.isInteger(startTime) &&
    Number.isInteger(endTime) &&
    unpaidBreakMinutes > (endTime as number) - (startTime as number)
  ) {
    throw createError({ statusCode: 400, statusMessage: 'error.personalShift.invalidUnpaidBreak' })
  }

  return allDay ? null : unpaidBreakMinutes
}

export function normalizePersonalShiftTitle(value: unknown) {
  const title = typeof value === 'string' ? value.trim() : ''
  if (!title || title.length > 120) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.personalShift.invalidTitle',
    })
  }

  return title
}

export function normalizePersonalShiftNote(value: unknown) {
  if (value === undefined || value === null || value === '') return null
  if (typeof value !== 'string' || value.length > 500) {
    throw createError({
      statusCode: 400,
      statusMessage: 'error.personalShift.invalidNote',
    })
  }

  return value.trim() || null
}
