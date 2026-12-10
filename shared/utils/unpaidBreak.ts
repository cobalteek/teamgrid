export function isUnpaidBreakValueProvided(value: unknown) {
  return value !== null && value !== undefined && value !== ''
}

export function parseUnpaidBreakMinutes(value: unknown) {
  if (!isUnpaidBreakValueProvided(value)) return null

  const minutes = typeof value === 'number' ? value : Number(value)

  if (!Number.isInteger(minutes) || minutes < 0 || minutes > 1440) return null

  return minutes
}

export function hoursToUnpaidBreakMinutes(value: unknown) {
  if (!isUnpaidBreakValueProvided(value)) return null

  const hours = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(hours) || hours < 0 || hours > 24) return null

  const minutes = Math.round(hours * 60)
  return Number.isInteger(minutes) ? minutes : null
}

export function unpaidBreakMinutesToHours(value: number | null | undefined) {
  return value === null || value === undefined ? '' : value / 60
}
