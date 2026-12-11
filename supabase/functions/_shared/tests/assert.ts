/** Asserções mínimas (sem dependências), com a mesma API de node:assert/strict que os testes usam. */
const show = (value: unknown) => (typeof value === 'string' ? JSON.stringify(value) : JSON.stringify(value, null, 1) ?? String(value))

function fail(message: string | undefined, fallback: string): never {
  throw new Error(message ? `${message}\n${fallback}` : fallback)
}

const assert = {
  ok(value: unknown, message?: string): void {
    if (!value) fail(message, `esperava valor verdadeiro, veio ${show(value)}`)
  },
  equal(actual: unknown, expected: unknown, message?: string): void {
    if (!Object.is(actual, expected)) fail(message, `esperado ${show(expected)}\n     veio ${show(actual)}`)
  },
  notEqual(actual: unknown, expected: unknown, message?: string) {
    if (Object.is(actual, expected)) fail(message, `esperava valor diferente de ${show(expected)}`)
  },
  deepEqual(actual: unknown, expected: unknown, message?: string) {
    if (show(actual) !== show(expected)) fail(message, `esperado ${show(expected)}\n     veio ${show(actual)}`)
  },
  match(actual: string, pattern: RegExp, message?: string) {
    if (!pattern.test(actual)) fail(message, `${show(actual)} não casa com ${pattern}`)
  },
  doesNotMatch(actual: string, pattern: RegExp, message?: string) {
    if (pattern.test(actual)) fail(message, `${show(actual)} não deveria casar com ${pattern}`)
  },
}
export default assert
