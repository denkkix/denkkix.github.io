/**
 * CAMADA DE DADOS DA LOJA
 * ------------------------------------------------------------------
 * As telas só conhecem a interface StoreService. Há duas implementações:
 *   localStoreService     -> localStorage (modo demonstração, este arquivo)
 *   supabaseStoreService  -> Supabase (ativa quando VITE_SUPABASE_URL e
 *                            VITE_SUPABASE_ANON_KEY estão definidas)
 *
 * IMPORTANTE: no modo demonstração a "validação de servidor" roda no
 * navegador. Ela mostra a regra correta, mas só protege de verdade no
 * modo Supabase, onde as Edge Functions recalculam tudo.
 */
import { storeConfig } from '../config/storeConfig'
import { seedProducts } from '../data/seedProducts'
import { ORDER_STATUS } from '../domain/orderStatus'
import { priceItems, round2 } from '../domain/pricing'
import { cleanAddress, cleanCustomer } from '../domain/clean'
import { toOrderItems } from '../domain/orderItems'
import { sanitizeText } from '../domain/sanitize'
import { diffSettings, mergeSettings } from '../domain/settings'
import { estimateDelivery } from '../domain/shipping'
import type {
  CartItem, CartSelection, Catalog, CreateOrderInput, Order, OrderPayment,
  OrderPricing, OrderStatus, PaymentMethod, PlacedOrder, Product, ProductInput, Quote, QuoteInput,
  Settings, SettingsOverrides, ShippingQuoteResult,
} from '../domain/types'
import { validateAddress, validateCustomer } from '../domain/validators'
import { createId, createOrderNumber } from '../utils/id'
import { fileToDataUrl } from '../utils/image'

export interface StoreService {
  products: {
    list(): Promise<Product[]>
    save(product: ProductInput): Promise<Product>
    remove(id: string): Promise<void>
  }
  orders: {
    list(): Promise<Order[]>
    create(input: CreateOrderInput): Promise<PlacedOrder>
    updateStatus(id: string, status: OrderStatus): Promise<void>
    /** Consulta o status de um pedido recém-criado (acompanhamento do PIX). */
    checkStatus(id: string, accessToken: string): Promise<OrderStatus>
  }
  shipping: {
    /** null = modo demonstração: vale o frete fixo das configurações. */
    quote(cep: string, items: CartSelection[]): Promise<ShippingQuoteResult | null>
  }
  quotes: {
    list(): Promise<Quote[]>
    create(quote: QuoteInput): Promise<Quote>
    remove(id: string): Promise<void>
  }
  settings: {
    get(): Promise<SettingsOverrides>
    save(settings: Settings): Promise<void>
    reset(): Promise<void>
  }
  cart: {
    get(): Promise<CartItem[]>
    save(items: CartItem[]): Promise<void>
  }
  auth: {
    isSignedIn(): Promise<boolean>
    signIn(password: string, email?: string): Promise<boolean>
    signOut(): Promise<void>
  }
  media: {
    uploadImage(file: File, maxSize?: number): Promise<string>
  }
  /** Avisa quando outra aba altera os dados (no Supabase: Realtime). */
  subscribe(onChange: () => void): () => void
}

/* ------------------------------ Armazenamento ------------------------------ */

const PREFIX = 'loja3d:v2:'
const SESSION_KEY = 'loja3d:admin'
const memory = new Map<string, unknown>() // reserva se o navegador bloquear o armazenamento

async function read<T>(key: string): Promise<T | null> {
  if (memory.has(key)) return memory.get(key) as T
  try {
    const raw = window.localStorage.getItem(PREFIX + key)
    return raw === null ? null : (JSON.parse(raw) as T)
  } catch {
    return null
  }
}

async function write(key: string, value: unknown): Promise<void> {
  try {
    window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
    memory.delete(key)
  } catch (error) {
    if ((error as Error)?.name === 'QuotaExceededError') {
      throw new Error('Armazenamento do navegador cheio. Use imagens menores ou links (URL).')
    }
    memory.set(key, value)
  }
}

async function readList<T>(key: string, seed: T[] = []): Promise<T[]> {
  const items = await read<T[]>(key)
  if (Array.isArray(items)) return items
  await write(key, seed)
  return seed
}

/* --------------------------- Preço "de servidor" --------------------------- */

async function getCatalog(): Promise<Catalog> {
  const [products, overrides] = await Promise.all([
    readList<Product>('products', seedProducts),
    read<SettingsOverrides>('settings'),
  ])
  return { products, settings: mergeSettings(overrides ?? {}) }
}

/**
 * Recalcula o pedido a partir das tabelas oficiais de produtos e filamentos.
 * Recebe apenas escolhas (ids e quantidades): qualquer preço vindo do
 * carrinho é ignorado.
 */
export async function calculateOrderPricing(
  items: CartSelection[],
  paymentMethod: PaymentMethod,
): Promise<OrderPricing> {
  return priceItems(items, await getCatalog(), paymentMethod)
}

/* --------------------------------- Pedidos --------------------------------- */

/** Copia campo a campo: nada além disto chega ao pedido salvo. */
function cleanPayment(payment: OrderPayment, maxInstallments: number): OrderPayment {
  if (payment.method === 'pix') return { method: 'pix', chargeId: payment.chargeId }
  const { installments, authorizationId } = payment
  if (!Number.isInteger(installments) || installments < 1 || installments > maxInstallments) {
    throw new Error('Número de parcelas inválido.')
  }
  if (!authorizationId) throw new Error('Pagamento não autorizado.')
  return { method: 'card', installments, authorizationId }
}

async function createOrder(input: CreateOrderInput): Promise<PlacedOrder> {
  if (!('chargeId' in input.payment) && !('authorizationId' in input.payment)) {
    throw new Error('Pagamento incompatível com o modo de demonstração.')
  }
  const payment = input.payment as OrderPayment
  const customer = cleanCustomer(input.customer)
  const address = cleanAddress(input.address)
  if (Object.keys(validateCustomer(customer)).length || Object.keys(validateAddress(address)).length) {
    throw new Error('Revise os dados do cliente e o endereço.')
  }

  const selections = input.items.map((i) => ({ ...i, note: sanitizeText(i.note) }))
  const pricing = await calculateOrderPricing(selections, payment.method)
  if (Math.abs(pricing.total - input.expectedTotal) >= 0.005) {
    throw new Error('Os preços foram atualizados. Confira o novo total antes de finalizar.')
  }

  const settings = (await getCatalog()).settings
  const orders = await readList<Order>('orders')
  const order: Order = {
    id: createId('order'),
    number: createOrderNumber(new Set(orders.map((o) => o.number))),
    createdAt: new Date().toISOString(),
    // PIX fica pendente até o lojista confirmar; o cartão simulado já vem aprovado.
    status: payment.method === 'pix' ? 'Aguardando Pagamento' : 'Na Fila de Impressão',
    customer,
    address,
    payment: cleanPayment(payment, settings.maxInstallments),
    totals: {
      subtotal: pricing.subtotal,
      shipping: pricing.shipping,
      discount: pricing.discount,
      total: round2(pricing.total),
    },
    delivery: estimateDelivery(address.cep, pricing.printHours),
    items: toOrderItems(pricing),
  }
  await write('orders', [order, ...orders])
  return order
}

/* ------------------------------ Implementação ------------------------------ */

const localStoreService: StoreService = {
  products: {
    list: () => readList<Product>('products', seedProducts),
    async save(input) {
      const products = await this.list()
      const product: Product = {
        ...input,
        id: input.id ?? createId('prd'),
        createdAt: input.createdAt ?? new Date().toISOString(),
      }
      const exists = products.some((p) => p.id === product.id)
      await write('products', exists ? products.map((p) => (p.id === product.id ? product : p)) : [product, ...products])
      return product
    },
    async remove(id) {
      await write('products', (await this.list()).filter((p) => p.id !== id))
    },
  },

  orders: {
    list: () => readList<Order>('orders'),
    create: createOrder,
    async updateStatus(id, status) {
      if (!ORDER_STATUS.includes(status)) throw new Error('Status inválido.')
      const orders = await readList<Order>('orders')
      await write('orders', orders.map((o) => (o.id === id ? { ...o, status } : o)))
    },
    async checkStatus(id) {
      const order = (await readList<Order>('orders')).find((o) => o.id === id)
      if (!order) throw new Error('Pedido não encontrado.')
      return order.status
    },
  },

  shipping: {
    quote: async () => null,
  },

  quotes: {
    list: () => readList<Quote>('quotes'),
    async create(input) {
      const quote: Quote = {
        id: createId('quote'),
        createdAt: new Date().toISOString(),
        name: sanitizeText(input.name, 100),
        phone: sanitizeText(input.phone, 16),
        idea: sanitizeText(input.idea, 600),
        filament: sanitizeText(input.filament, 60),
        size: sanitizeText(input.size, 60),
      }
      await write('quotes', [quote, ...(await this.list())])
      return quote
    },
    async remove(id) {
      await write('quotes', (await this.list()).filter((q) => q.id !== id))
    },
  },

  settings: {
    get: async () => (await read<SettingsOverrides>('settings')) ?? {},
    save: (settings) => write('settings', diffSettings(settings)),
    async reset() {
      memory.delete('settings')
      try {
        window.localStorage.removeItem(PREFIX + 'settings')
      } catch {
        /* armazenamento indisponível */
      }
    },
  },

  cart: {
    async get() {
      const items = await read<CartItem[]>('cart')
      if (!Array.isArray(items)) return []
      return items.map((i) => ({ ...i, note: sanitizeText(i.note) }))
    },
    // Lista explícita de campos: o carrinho nunca persiste preços.
    save: (items) =>
      write('cart', items.map(({ key, productId, filamentId, scaleId, finishId, note, quantity }) => ({
        key, productId, filamentId, scaleId, finishId, note, quantity,
      }))),
  },

  auth: {
    async isSignedIn() {
      try {
        return window.sessionStorage.getItem(SESSION_KEY) === '1' || memory.has(SESSION_KEY)
      } catch {
        return memory.has(SESSION_KEY)
      }
    },
    async signIn(password) {
      if (password !== storeConfig.adminPassword) return false
      try {
        window.sessionStorage.setItem(SESSION_KEY, '1')
      } catch {
        memory.set(SESSION_KEY, true)
      }
      return true
    },
    async signOut() {
      memory.delete(SESSION_KEY)
      try {
        window.sessionStorage.removeItem(SESSION_KEY)
      } catch {
        /* sessão não persistida */
      }
    },
  },

  media: {
    uploadImage: (file, maxSize) => fileToDataUrl(file, maxSize),
  },

  subscribe(onChange) {
    const listener = (event: StorageEvent) => {
      if (event.key?.startsWith(PREFIX)) onChange()
    }
    window.addEventListener('storage', listener)
    return () => window.removeEventListener('storage', listener)
  },
}

/* ------------------------- Escolha da implementação ------------------------- */

/**
 * Com as variáveis do Supabase definidas no build, o módulo do Supabase é
 * carregado sob demanda. Sem elas, esse ramo é removido do pacote final.
 */
function lazyService(load: Promise<StoreService>): StoreService {
  const call = (path: string[]) => async (...args: unknown[]) => {
    const service = await load
    const target = path.reduce<any>((object, key) => object[key], service)
    return target(...args)
  }
  let unsubscribe = () => {}
  let cancelled = false
  return {
    products: { list: call(['products', 'list']), save: call(['products', 'save']), remove: call(['products', 'remove']) },
    orders: {
      list: call(['orders', 'list']), create: call(['orders', 'create']),
      updateStatus: call(['orders', 'updateStatus']), checkStatus: call(['orders', 'checkStatus']),
    },
    shipping: { quote: call(['shipping', 'quote']) },
    quotes: { list: call(['quotes', 'list']), create: call(['quotes', 'create']), remove: call(['quotes', 'remove']) },
    settings: { get: call(['settings', 'get']), save: call(['settings', 'save']), reset: call(['settings', 'reset']) },
    cart: localStoreService.cart,
    auth: { isSignedIn: call(['auth', 'isSignedIn']), signIn: call(['auth', 'signIn']), signOut: call(['auth', 'signOut']) },
    media: { uploadImage: call(['media', 'uploadImage']) },
    subscribe(onChange) {
      load.then((service) => {
        if (!cancelled) unsubscribe = service.subscribe(onChange)
      })
      return () => {
        cancelled = true
        unsubscribe()
      }
    },
  } as StoreService
}

// A condição fica inline (valores fixados pelo vite.config) para o bundle de demonstração descartar o adaptador.
export const storeService: StoreService = import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY
  ? lazyService(import('./supabaseStoreService').then((m) => m.createSupabaseStoreService(localStoreService)))
  : localStoreService
