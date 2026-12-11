import type {
  Address, Catalog, Customer, Delivery, OrderItem, OrderPayment, OrderShipping, OrderStatus,
  PaymentMethod, ShippingOption,
} from './src/domain/types.ts'
import type { Parcel } from './src/domain/parcel.ts'

export interface QuoteRow {
  id: string
  cart_key: string
  cep: string
  source: 'melhor_envio' | 'fallback'
  options: ShippingOption[]
  expires_at: string
}

export interface OrderRecord {
  id: string
  code: string
  status: OrderStatus
  total: number
  payment_method: PaymentMethod
  access_token_hash: string
}

export interface NewOrder {
  id: string
  code: string
  status: OrderStatus
  customer: Customer
  address: Address
  items: OrderItem[]
  subtotal: number
  shipping: number
  discount: number
  total: number
  payment_method: PaymentMethod
  payment: OrderPayment
  delivery: Delivery | null
  shipping_info: OrderShipping | null
  access_token_hash: string
  client_request_id: string | null
}

export interface PaymentRecord {
  order_id: string
  mp_payment_id: number | null
  method: PaymentMethod
  status: string
  status_detail: string | null
  amount: number
  installments: number | null
  expires_at: string | null
}

/** Tudo o que as funções precisam do banco. A implementação real usa a service_role. */
export interface Db {
  getCatalog(): Promise<Catalog>
  findQuote(id: string): Promise<QuoteRow | null>
  findRecentQuote(cartKey: string, cep: string, nowIso: string): Promise<QuoteRow | null>
  insertQuote(quote: Pick<QuoteRow, 'cart_key' | 'cep' | 'source' | 'options'>): Promise<QuoteRow>
  insertOrder(order: NewOrder): Promise<'ok' | 'duplicate_code' | 'duplicate_request'>
  getOrder(id: string): Promise<OrderRecord | null>
  setOrderPayment(id: string, payment: OrderPayment): Promise<void>
  /** Muda o status só se o pedido ainda estiver em um dos estados `from`. Devolve se mudou. */
  transitionOrder(id: string, to: OrderStatus, from: OrderStatus[]): Promise<boolean>
  upsertPayment(payment: PaymentRecord): Promise<void>
  recordWebhook(event: { mp_payment_id: number | null; action: string | null; outcome: string; detail?: string }): Promise<void>
}

export interface MpPayment {
  id: number
  status: string
  status_detail?: string
  transaction_amount: number
  external_reference?: string
  installments?: number
  date_of_expiration?: string
  point_of_interaction?: { transaction_data?: { qr_code?: string; qr_code_base64?: string; ticket_url?: string } }
}

export interface MpClient {
  createPayment(body: Record<string, unknown>, idempotencyKey: string): Promise<MpPayment>
  /** null = pagamento não existe */
  getPayment(id: string): Promise<MpPayment | null>
}

export interface MeOption {
  id: string
  name: string
  company: string
  price: number
  deliveryDays: number
  error?: string
}

export type MeErrorKind = 'auth' | 'rate_limit' | 'invalid' | 'server' | 'timeout' | 'network'

export interface MeClient {
  calculate(input: { fromCep: string; toCep: string; parcel: Parcel; insuranceValue: number }): Promise<MeOption[]>
}

export interface Env {
  siteUrls: string[]
  /** Taxa de manuseio somada a cada cotação (R$), nunca exposta ao navegador. */
  handlingFee: number
  mpWebhookSecret: string
}

export interface Deps {
  db: Db
  mp: MpClient
  me: MeClient
  env: Env
  now(): Date
  uuid(): string
  randomToken(): string
  randomDigits(length: number): string
  sleep(ms: number): Promise<void>
  log(message: string): void
}
