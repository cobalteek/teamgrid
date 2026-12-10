import { evaluateFormula, getFormulaVariables } from '~~/shared/utils/bonusFormula'
import { builtInBonusVariables, isMonthKey } from '~~/types/bonus'

const builtIns = new Set<string>(builtInBonusVariables)

export function usePersonalBonus(
  month: MaybeRefOrGetter<string>,
  formula: MaybeRefOrGetter<string>,
  variables: MaybeRefOrGetter<Record<string, number | string> | undefined>,
  { monthShifts, monthHours, monthDays, salary }: ReturnType<typeof usePersonalPay>,
) {
  const variableNames = computed(() => {
    try {
      return getFormulaVariables(toValue(formula))
    } catch {
      return null
    }
  })
  const customNames = computed(
    () => variableNames.value?.filter((name) => !builtIns.has(name)) ?? [],
  )

  const customValues = computed(() =>
    Object.fromEntries(
      customNames.value.flatMap((name) => {
        const value = toValue(variables)?.[name]
        return typeof value === 'number' && Number.isFinite(value) ? [[name, value]] : []
      }),
    ),
  )

  const calculation = computed(() => {
    if (!isMonthKey(toValue(month)) || !variableNames.value) return { bonus: null, invalid: false }
    if (variableNames.value.includes('salary') && salary.value === null) {
      return { bonus: null, invalid: false }
    }
    if (customNames.value.some((name) => !Object.hasOwn(customValues.value, name))) {
      return { bonus: null, invalid: false }
    }

    try {
      const result = evaluateFormula(toValue(formula), {
        salary: salary.value ?? 0,
        hours: monthHours.value,
        shifts: monthShifts.value.length,
        days: monthDays.value,
        ...customValues.value,
      })
      const bonus = Math.max(0, Math.round(result * 100) / 100)
      if (!Number.isFinite(bonus) || !Number.isFinite((salary.value ?? 0) + bonus)) {
        return { bonus: null, invalid: true }
      }
      return { bonus, invalid: false }
    } catch {
      return { bonus: null, invalid: true }
    }
  })

  const total = computed(() =>
    salary.value === null || calculation.value.bonus === null
      ? null
      : salary.value + calculation.value.bonus,
  )

  return { variableNames, customNames, customValues, calculation, total }
}
