import type { MeErrorKind } from './types.ts'

export class MpError extends Error {
  /** `body` pode ter dados da requisição: nunca vai para log. */
  constructor(public status: number, public body: unknown) {
    super(`Mercado Pago respondeu ${status}`)
  }
}

export class MeError extends Error {
  constructor(public kind: MeErrorKind, public status?: number, public detail = '') {
    super(`Melhor Envio: ${kind}${status ? ` (${status})` : ''}`)
  }
}
