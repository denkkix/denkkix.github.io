import { seedProducts } from '../src/data/seedProducts.ts'
import { mergeSettings } from '../src/domain/settings.ts'
import type { OrderPayment, OrderStatus, ShippingOption } from '../src/domain/types.ts'
import { randomDigits, randomToken } from '../crypto.ts'
import { MeError, MpError } from '../errors.ts'
import type {
  Db, Deps, MeClient, MeOption, MpClient, MpPayment, NewOrder, PaymentRecord, QuoteRow,
} from '../types.ts'

export const SITE = 'https://loja.test'
export const SECRET = 'segredo-de-teste'
export const NOW = new Date('2026-12-10T12:00:00.000Z')

export class FakeDb implements Db {
  orders = new Map<string, NewOrder>()
  payments: PaymentRecord[] = []
  quotes = new Map<string, QuoteRow>()
  webhooks: { mp_payment_id: number | null; action: string | null; outcome: string; detail?: string }[] = []
  settingsOverrides = {}
  private seq = 0

  getCatalog() {
    return Promise.resolve({ settings: mergeSettings(this.settingsOverrides), products: structuredClone(seedProducts) })
  }
  findQuote(id: string) { return Promise.resolve(this.quotes.get(id) ?? null) }
  findRecentQuote(cartKey: string, cep: string, nowIso: string) {
    const found = [...this.quotes.values()].find((q) => q.cart_key === cartKey && q.cep === cep && q.expires_at > nowIso)
    return Promise.resolve(found ?? null)
  }
  insertQuote(quote: Pick<QuoteRow, 'cart_key' | 'cep' | 'source' | 'options'>) {
    const row: QuoteRow = { ...quote, id: `quote-${++this.seq}`, expires_at: new Date(NOW.getTime() + 30 * 60_000).toISOString() }
    this.quotes.set(row.id, row)
    return Promise.resolve(row)
  }
  insertOrder(order: NewOrder) {
    const all = [...this.orders.values()]
    if (all.some((o) => o.code === order.code)) return Promise.resolve('duplicate_code' as const)
    if (order.client_request_id && all.some((o) => o.client_request_id === order.client_request_id)) {
      return Promise.resolve('duplicate_request' as const)
    }
    this.orders.set(order.id, structuredClone(order))
    return Promise.resolve('ok' as const)
  }
  getOrder(id: string) {
    const o = this.orders.get(id)
    return Promise.resolve(o ? { id: o.id, code: o.code, status: o.status, total: o.total, payment_method: o.payment_method, access_token_hash: o.access_token_hash } : null)
  }
  setOrderPayment(id: string, payment: OrderPayment) { this.orders.get(id)!.payment = payment; return Promise.resolve() }
  transitionOrder(id: string, to: OrderStatus, from: OrderStatus[]) {
    const o = this.orders.get(id)
    if (!o || !from.includes(o.status)) return Promise.resolve(false)
    o.status = to
    return Promise.resolve(true)
  }
  upsertPayment(p: PaymentRecord) {
    const i = this.payments.findIndex((x) => x.mp_payment_id !== null && x.mp_payment_id === p.mp_payment_id)
    if (i >= 0) this.payments[i] = p
    else this.payments.push(p)
    return Promise.resolve()
  }
  recordWebhook(e: { mp_payment_id: number | null; action: string | null; outcome: string; detail?: string }) {
    this.webhooks.push(e)
    return Promise.resolve()
  }
  /** Tudo o que o banco guardaria, para varreduras de segredo. */
  dump() { return JSON.stringify([...this.orders.values(), ...this.payments, ...this.quotes.values(), ...this.webhooks]) }
  only() { return [...this.orders.values()][0] }
}

export class FakeMp implements MpClient {
  created: { body: Record<string, unknown>; key: string }[] = []
  payments = new Map<string, MpPayment>()
  next: (body: Record<string, unknown>) => MpPayment = (body) => ({
    id: 1001,
    status: body.payment_method_id === 'pix' ? 'pending' : 'approved',
    status_detail: body.payment_method_id === 'pix' ? 'pending_waiting_transfer' : 'accredited',
    transaction_amount: Number(body.transaction_amount),
    external_reference: String(body.external_reference),
    date_of_expiration: String(body.date_of_expiration ?? ''),
    point_of_interaction: body.payment_method_id === 'pix'
      ? { transaction_data: { qr_code: '00020126PIXCOPIAECOLA', qr_code_base64: 'QUJD', ticket_url: 'https://mp.test/ticket' } }
      : undefined,
  })
  failWith: unknown = null
  createPayment(body: Record<string, unknown>, key: string) {
    this.created.push({ body, key })
    if (this.failWith) return Promise.reject(this.failWith)
    const payment = this.next(body)
    this.payments.set(String(payment.id), payment)
    return Promise.resolve(payment)
  }
  getFails = false
  getPayment(id: string) {
    if (this.getFails) return Promise.reject(new MpError(503, null))
    return Promise.resolve(this.payments.get(id) ?? null)
  }
}

export class FakeMe implements MeClient {
  calls: Parameters<MeClient['calculate']>[0][] = []
  responses: (MeOption[] | Error)[] = []
  fallback: MeOption[] = [
    { id: '2', name: 'SEDEX', company: 'Correios', price: 42.5, deliveryDays: 3 },
    { id: '1', name: 'PAC', company: 'Correios', price: 24.9, deliveryDays: 7 },
  ]
  calculate(input: Parameters<MeClient['calculate']>[0]) {
    this.calls.push(input)
    const next = this.responses.shift() ?? this.fallback
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next)
  }
}

export function makeDeps(overrides: Partial<Deps> = {}) {
  const db = new FakeDb()
  const mp = new FakeMp()
  const me = new FakeMe()
  const logs: string[] = []
  let n = 0
  const deps: Deps = {
    db, mp, me,
    env: { siteUrls: [SITE], handlingFee: 0, mpWebhookSecret: SECRET },
    now: () => NOW,
    uuid: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
    randomToken: () => randomToken(),
    randomDigits,
    sleep: () => Promise.resolve(),
    log: (m) => logs.push(m),
    ...overrides,
  }
  return { deps, db, mp, me, logs }
}

export const customer = { name: 'Ana Souza', email: 'ana@exemplo.com', cpf: '529.982.247-25', phone: '(11) 98888-7777' }
export const address = {
  cep: '30140-071', street: 'Av. Afonso Pena', number: '100', complement: '', district: 'Centro', city: 'Belo Horizonte', state: 'MG',
}
/** Vaso (49,90) em PLA+ Azul (1,05×), tamanho M (+25%), padrão: R$ 65,49. */
export const vase = { productId: 'prd-vaso', filamentId: 'pla-azul', scaleId: 'm', finishId: 'padrao', note: '', quantity: 1 }

export const post = (url: string, body: unknown, headers: Record<string, string> = {}) =>
  new Request(`https://x.supabase.co/functions/v1/${url}`, {
    method: 'POST',
    headers: { origin: SITE, 'content-type': 'application/json', ...headers },
    body: JSON.stringify(body),
  })

export const meError = (kind: ConstructorParameters<typeof MeError>[0], status?: number, detail?: string) => new MeError(kind, status, detail)
export const option = (o: Partial<ShippingOption> = {}): ShippingOption => ({ id: '1', name: 'PAC', company: 'Correios', price: 24.9, deliveryDays: 7, ...o })
