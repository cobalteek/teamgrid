import { createError } from 'h3'
import {
  builtInBonusVariables,
  isBonusScope,
  type BonusScope,
  type BonusVariables,
} from '~~/types/bonus'

import { validateFormula } from '~~/shared/utils/bonusFormula'

const automaticVariables = new Set<string>(builtInBonusVariables)

export function parseBonusRule(body: Record<string, unknown>) {
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const formula = typeof body.formula === 'string' ? body.formula.trim() : ''
  const scope = body.scope

  if (name.length < 1 || name.length > 120 || !isBonusScope(scope)) {
    throw createError({ statusCode: 400, statusMessage: 'error.bonus.invalidRule' })
  }

  let variableNames: string[]
  try {
    variableNames = validateFormula(formula)
  } catch {
    throw createError({ statusCode: 400, statusMessage: 'error.bonus.invalidFormula' })
  }

  const positionId =
    body.positionId === null || body.positionId === undefined ? null : Number(body.positionId)
  const employeeId =
    body.employeeId === null || body.employeeId === undefined ? null : String(body.employeeId)

  if (
    scope === 'position' &&
    (positionId === null || !Number.isInteger(positionId) || positionId <= 0)
  ) {
    throw createError({ statusCode: 400, statusMessage: 'error.bonus.targetRequired' })
  }
  if (scope === 'employee' && !employeeId) {
    throw createError({ statusCode: 400, statusMessage: 'error.bonus.targetRequired' })
  }

  return { name, formula, scope: scope as BonusScope, positionId, employeeId, variableNames }
}

export function parseBonusVariables(body: Record<string, unknown>, variableNames: string[]) {
  const input = body.variables
  if (input === null || typeof input !== 'object' || Array.isArray(input)) {
    throw createError({ statusCode: 400, statusMessage: 'error.bonus.invalidVariables' })
  }

  const variables: BonusVariables = {}
  for (const name of variableNames) {
    if (automaticVariables.has(name)) continue
    const rawValue = (input as Record<string, unknown>)[name]
    if (rawValue === '' || rawValue === null || rawValue === undefined) {
      throw createError({ statusCode: 400, statusMessage: 'error.bonus.invalidVariables' })
    }
    const value = Number(rawValue)
    if (!Number.isFinite(value)) {
      throw createError({ statusCode: 400, statusMessage: 'error.bonus.invalidVariables' })
    }
    variables[name] = Math.round(value * 100) / 100
  }

  return variables
}
