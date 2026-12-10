import type { BonusVariables } from '~~/types/bonus'

type FormulaToken =
  | { type: 'number'; value: number }
  | { type: 'identifier'; value: string }
  | { type: 'operator'; value: '+' | '-' | '*' | '/' }
  | { type: 'parenthesis'; value: '(' | ')' }

function tokenizeFormula(formula: string) {
  if (formula.length === 0 || formula.length > 500) {
    throw new Error('Formula length is invalid')
  }

  const tokens: FormulaToken[] = []
  let index = 0

  while (index < formula.length) {
    const character = formula[index]

    if (!character) break
    if (/\s/.test(character)) {
      index += 1
      continue
    }

    const numberMatch = formula.slice(index).match(/^(?:\d+(?:\.\d*)?|\.\d+)/)
    if (numberMatch?.[0]) {
      const value = Number(numberMatch[0])
      if (!Number.isFinite(value)) throw new Error('Number is invalid')
      tokens.push({ type: 'number', value })
      index += numberMatch[0].length
      continue
    }

    const identifierMatch = formula.slice(index).match(/^[A-Za-z_][A-Za-z0-9_]*/)
    if (identifierMatch?.[0]) {
      tokens.push({ type: 'identifier', value: identifierMatch[0] })
      index += identifierMatch[0].length
      continue
    }

    if ('+-*/'.includes(character)) {
      tokens.push({ type: 'operator', value: character as '+' | '-' | '*' | '/' })
      index += 1
      continue
    }

    if (character === '(' || character === ')') {
      tokens.push({ type: 'parenthesis', value: character })
      index += 1
      continue
    }

    throw new Error('Formula contains an unsupported character')
  }

  if (!tokens.length || tokens.length > 100) throw new Error('Formula tokens are invalid')
  return tokens
}

export function getFormulaVariables(formula: string) {
  const variables = new Set<string>()

  const tokens = tokenizeFormula(formula)
  evaluateTokens(tokens)

  for (const token of tokens) {
    if (token.type === 'identifier') variables.add(token.value)
  }

  return [...variables]
}

function evaluateTokens(tokens: FormulaToken[], variables?: BonusVariables) {
  let index = 0

  function parseExpression(): number {
    let value = parseTerm()

    while (true) {
      const token = tokens[index]
      if (!token || token.type !== 'operator' || !['+', '-'].includes(token.value)) break
      const operator = token.value
      index += 1
      const nextValue = parseTerm()
      value = operator === '+' ? value + nextValue : value - nextValue
    }

    return value
  }

  function parseTerm(): number {
    let value = parseFactor()

    while (true) {
      const token = tokens[index]
      if (!token || token.type !== 'operator' || !['*', '/'].includes(token.value)) break
      const operator = token.value
      index += 1
      const nextValue = parseFactor()
      if (variables && operator === '/' && nextValue === 0) throw new Error('Division by zero')
      value = operator === '*' ? value * nextValue : value / nextValue
    }

    return value
  }

  function parseFactor(): number {
    const token = tokens[index]
    if (!token) throw new Error('Unexpected end of formula')

    if (token.type === 'operator' && token.value === '-') {
      index += 1
      return -parseFactor()
    }

    if (token.type === 'number') {
      index += 1
      return token.value
    }

    if (token.type === 'identifier') {
      index += 1
      if (!variables) return 1
      const value = variables[token.value]
      if (!Object.hasOwn(variables, token.value) || typeof value !== 'number')
        throw new Error(`Missing variable: ${token.value}`)
      return value
    }

    if (token.type === 'parenthesis' && token.value === '(') {
      index += 1
      const value = parseExpression()
      const closingToken = tokens[index]
      if (closingToken?.type !== 'parenthesis' || closingToken.value !== ')') {
        throw new Error('Parentheses are unbalanced')
      }
      index += 1
      return value
    }

    throw new Error('Unexpected formula token')
  }

  const result = parseExpression()
  if (index !== tokens.length || (variables && !Number.isFinite(result)))
    throw new Error('Formula result is invalid')
  return result
}

export function validateFormula(formula: unknown) {
  if (typeof formula !== 'string') throw new Error('Formula is required')
  const variables = getFormulaVariables(formula)

  evaluateTokens(tokenizeFormula(formula), {
    salary: 1,
    hours: 1,
    shifts: 1,
    days: 1,
    ...Object.fromEntries(variables.map((variable) => [variable, 1])),
  })

  return variables
}

export function evaluateFormula(formula: string, variables: BonusVariables) {
  return evaluateTokens(tokenizeFormula(formula), variables)
}
