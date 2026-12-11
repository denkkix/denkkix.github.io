// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
/** Modelo de dados da loja. Cada interface pode virar uma tabela no Supabase. */

export type FilamentFinish = 'fosco' | 'brilho' | 'carbono'

export interface Filament {
  id: string
  name: string
  /** Rótulo técnico exibido nos selos: PLA+, PETG, Resina… */
  material: string
  hex: string
  multiplier: number
  finish: FilamentFinish
  inStock: boolean
}

export interface Scale {
  id: string
  label: string
  percent: number
  surchargePercent: number
}

export interface Finish {
  id: string
  label: string
  infill: number
  extra: number
}

export interface Product {
  id: string
  name: string
  description: string
  category: string
  basePrice: number
  printHours: number
  weightGrams: number
  /** Medidas da peça a 100%, em cm. Servem para montar a embalagem do frete. */
  dimensionsCm: { length: number; width: number; height: number }
  layerHeightMm: number
  images: string[]
  /** null = todos os filamentos em estoque */
  filamentIds: string[] | null
  defaultFilamentId: string
  scales: Scale[]
  customizable: boolean
  createdAt: string
}

export type ProductInput = Omit<Product, 'id' | 'createdAt'> & { id?: string; createdAt?: string }

export interface HeroContent {
  title: string
  subtitle: string
  primaryCta: string
  secondaryCta: string
  imageUrl: string
}

export interface Settings {
  name: string
  slogan: string
  logoUrl: string
  primaryColor: string
  secondaryColor: string
  fonts: { sans: string; mono: string; googleFontsUrl: string }
  whatsapp: string
  adminPassword: string
  shipping: {
    /** Frete fixo (modo demonstração) e valor de contingência quando a cotação falha. */
    flatFee: number
    freeAbove: number
    /** CEP de origem das encomendas (só dígitos). */
    originCep: string
    /** Folga somada a cada dimensão da caixa, em cm. */
    paddingCm: number
    /** Peso da caixa e do enchimento, em gramas. */
    boxTareG: number
  }
  pixDiscountPercent: number
  pixExpirationMinutes: number
  maxInstallments: number
  hero: HeroContent
  filaments: Filament[]
  defaultScales: Scale[]
  finishes: Finish[]
  categories: string[]
}

export type SettingsOverrides = Partial<Settings>

export interface Catalog {
  products: Product[]
  settings: Settings
}

/** O que o carrinho guarda: apenas escolhas, nunca preços. */
export interface CartSelection {
  productId: string
  filamentId: string
  scaleId: string
  finishId: string
  note: string
  quantity: number
}

export interface CartItem extends CartSelection {
  key: string
}

export type PaymentMethod = 'pix' | 'card'

export interface PriceStep {
  label: string
  amount: number
}

export interface PricedItem {
  selection: CartSelection
  product: Product
  filament: Filament
  scale: Scale
  finish: Finish
  unit: number
  total: number
}

export interface Totals {
  subtotal: number
  shipping: number
  discount: number
  total: number
}

export interface OrderPricing extends Totals {
  items: PricedItem[]
  printHours: number
}

export interface Customer {
  name: string
  email: string
  cpf: string
  phone: string
}

export interface Address {
  cep: string
  street: string
  number: string
  complement: string
  district: string
  city: string
  state: string
}

export type OrderStatus =
  | 'Aguardando Pagamento'
  | 'Na Fila de Impressão'
  | 'Imprimindo'
  | 'Acabamento'
  | 'Enviado'
  | 'Cancelado'

export interface OrderItem {
  productId: string
  name: string
  quantity: number
  unit: number
  total: number
  note: string
  filament: { name: string; material: string; hex: string }
  scale: { label: string; percent: number }
  finish: { label: string; infill: number }
  layerHeightMm: number
  printHours: number
  weightGrams: number
}

/** Nenhum dado de cartão entra aqui: só o identificador da autorização. */
export type OrderPayment =
  | { method: 'pix'; chargeId: string }
  | { method: 'card'; installments: number; authorizationId: string }

export interface Delivery {
  region: string
  days: number
}

/** Opção de entrega cotada no servidor. */
export interface ShippingOption {
  id: string
  name: string
  company: string
  price: number
  /** Dias úteis de transporte (sem a produção). */
  deliveryDays: number
}

export interface ShippingQuoteResult {
  quoteId: string
  /** fallback = a transportadora não respondeu e o valor é uma estimativa. */
  source: 'melhor_envio' | 'fallback'
  options: ShippingOption[]
}

export interface OrderShipping {
  service: string
  company: string
  source: ShippingQuoteResult['source']
}

/** Dados do PIX gerado no Mercado Pago. */
export interface PixInfo {
  qrCode: string
  qrCodeBase64: string
  ticketUrl: string
  expiresAt: string
}

export interface Order {
  id: string
  number: string
  createdAt: string
  status: OrderStatus
  customer: Customer
  address: Address
  items: OrderItem[]
  totals: Totals
  payment: OrderPayment
  delivery: Delivery | null
  shipping?: OrderShipping
}

/** Pedido recém-criado no servidor. O PIX e o token de acompanhamento só existem neste momento. */
export type PlacedOrder = Order & { pix?: PixInfo; accessToken?: string }

/**
 * Intenção de pagamento enviada ao servidor. O cartão chega só como token
 * gerado pelo Mercado Pago: número e CVV nunca passam por aqui.
 */
export type PaymentIntent =
  | { method: 'pix' }
  | { method: 'card'; installments: number; token: string; paymentMethodId: string; issuerId?: string }

export interface CreateOrderInput {
  customer: Customer
  address: Address
  items: CartSelection[]
  payment: OrderPayment | PaymentIntent
  /** Cotação escolhida (modo Supabase). */
  shippingQuote?: { quoteId: string; serviceId: string }
  /** Total que o cliente viu. Se o recálculo divergir, o pedido é recusado. */
  expectedTotal: number
}

export interface QuoteInput {
  name: string
  phone: string
  idea: string
  filament: string
  size: string
}

export interface Quote extends QuoteInput {
  id: string
  createdAt: string
}
