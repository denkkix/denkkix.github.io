export const createId = (prefix = 'id') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

/** Número no formato #3D-8492, sem repetir os já usados. */
export function createOrderNumber(existing: Set<string>): string {
  let number: string
  let digits = 4
  let attempts = 0
  do {
    const min = 10 ** (digits - 1)
    number = `#3D-${Math.floor(min + Math.random() * min * 9)}`
    attempts += 1
    if (attempts % 50 === 0) digits += 1
  } while (existing.has(number))
  return number
}
