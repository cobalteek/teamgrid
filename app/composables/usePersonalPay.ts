import type { PersonalShift } from '~~/types/group'
import type { UserSettings } from '~~/types/user-settings'

export function usePersonalPay(
  month: MaybeRefOrGetter<string>,
  shifts: MaybeRefOrGetter<PersonalShift[]>,
  settings: MaybeRefOrGetter<Pick<UserSettings, 'salaryType' | 'salaryAmount'>>,
) {
  const monthShifts = computed(() =>
    toValue(shifts).filter((shift) => shift.date.slice(0, 7) === toValue(month)),
  )
  const monthHours = computed(
    () =>
      monthShifts.value.reduce((total, shift) => {
        if (shift.allDay || shift.startTime === null || shift.endTime === null) return total
        return (
          total + Math.max(0, shift.endTime - shift.startTime - (shift.unpaidBreakMinutes ?? 0))
        )
      }, 0) / 60,
  )
  const monthDays = computed(
    () => new Set(monthShifts.value.map((shift) => shift.date.slice(0, 10))).size,
  )
  const salary = computed(() => {
    const { salaryAmount: amount, salaryType } = toValue(settings)
    if (salaryType === 'none' || amount === null) return null
    if (salaryType === 'monthly') return monthShifts.value.length ? amount : 0
    if (salaryType === 'hourly') return monthHours.value * amount
    return monthShifts.value.length * amount
  })

  return { monthShifts, monthHours, monthDays, salary }
}
