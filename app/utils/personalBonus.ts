import type { BonusVariables } from '~~/types/bonus'

export type SavedPersonalBonus = {
  formula: string
  months: Record<string, BonusVariables>
}

export const defaultPersonalBonusFormula = 'salary * percent / 100'

export function personalBonusStorageKey(userId: string) {
  return `teamgrid-personal-bonus:${userId}`
}

export function readPersonalBonus(userId: string): SavedPersonalBonus {
  try {
    const saved = JSON.parse(localStorage.getItem(personalBonusStorageKey(userId)) ?? 'null')
    if (typeof saved?.formula === 'string' && saved.months && typeof saved.months === 'object') {
      return saved
    }
  } catch {
    // The calculator still works when storage is unavailable.
  }
  return { formula: defaultPersonalBonusFormula, months: {} }
}
