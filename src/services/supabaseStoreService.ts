/**
 * Implementação do StoreService sobre o Supabase.
 *   catálogo, configurações, orçamentos  -> tabelas com RLS (leitura pública / escrita do admin)
 *   pedidos, pagamento, frete            -> Edge Functions (preço e total recalculados no servidor)
 *   admin                                -> Supabase Auth + tabela admins
 *   imagens                              -> Storage (bucket product-images)
 * O carrinho continua no navegador (só guarda escolhas, nunca preços).
 */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { diffSettings } from '../domain/settings'
import { productToRow, rowToOrder, rowToProduct, type OrderRow, type ProductRow } from '../domain/mappers'
import { ORDER_STATUS } from '../domain/orderStatus'
import { sanitizeText } from '../domain/sanitize'
import type {
  Order, OrderStatus, PlacedOrder, Product, Quote, ShippingQuoteResult, SettingsOverrides,
} from '../domain/types'
import { fileToDataUrl } from '../utils/image'
import { createId } from '../utils/id'
import type { StoreService } from './storeService'
import { supabaseAnonKey, supabaseUrl } from './supabaseEnv'

/** Extrai a mensagem em português que as Edge Functions devolvem em `{ error }`. */
async function functionError(error: unknown): Promise<Error> {
  const context = (error as { context?: Response })?.context
  if (context && typeof context.json === 'function') {
    try {
      const body = await context.json()
      if (typeof body?.error === 'string') return Object.assign(new Error(body.error), { code: body.code })
    } catch {
      /* corpo sem JSON */
    }
  }
  return new Error('Não foi possível concluir agora. Confira sua conexão e tente novamente.')
}

export function createSupabaseStoreService(local: StoreService): StoreService {
  const supabase: SupabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  })

  async function call<T>(name: string, body: Record<string, unknown>): Promise<T> {
    const { data, error } = await supabase.functions.invoke(name, { body })
    if (error) throw await functionError(error)
    return data as T
  }

  const check = <T>(result: { data: T; error: { message: string } | null }): T => {
    if (result.error) throw new Error(result.error.message)
    return result.data
  }

  // Cada checkout tem um id: um duplo clique não cria dois pedidos.
  let requestId = createId('req')

  return {
    products: {
      async list() {
        const rows = check(await supabase.from('products').select('*').order('created_at', { ascending: false }))
        return (rows as ProductRow[]).map(rowToProduct)
      },
      async save(input) {
        const product: Product = {
          ...input,
          id: input.id ?? createId('prd'),
          createdAt: input.createdAt ?? new Date().toISOString(),
        }
        check(await supabase.from('products').upsert(productToRow(product)))
        return product
      },
      async remove(id) {
        check(await supabase.from('products').delete().eq('id', id))
      },
    },

    orders: {
      async list() {
        const rows = check(await supabase.from('orders').select('*').order('created_at', { ascending: false }))
        return (rows as OrderRow[]).map(rowToOrder)
      },

      async create(input) {
        const { payment } = input
        const data = await (async () => {
          try {
            return await call<{
              order: { id: string; code: string; status: OrderStatus }
              accessToken: string
              pix?: PlacedOrder['pix']
              totals: Order['totals']
              delivery: Order['delivery']
              shipping: Order['shipping'] | null
              items: Order['items']
              createdAt: string
            }>('create-payment', {
              requestId,
              customer: input.customer,
              address: input.address,
              items: input.items,
              // Cartão: só o token do Mercado Pago. O servidor ignora qualquer outro campo.
              payment: payment.method === 'card' && 'token' in payment
                ? { method: 'card', installments: payment.installments, token: payment.token, paymentMethodId: payment.paymentMethodId, issuerId: payment.issuerId }
                : { method: 'pix' },
              shippingQuote: input.shippingQuote,
              expectedTotal: input.expectedTotal,
            })
          } catch (error) {
            requestId = createId('req') // nova tentativa = novo pedido
            throw error
          }
        })()
        requestId = createId('req')
        return {
          id: data.order.id,
          number: data.order.code,
          createdAt: data.createdAt,
          status: data.order.status,
          customer: input.customer,
          address: input.address,
          items: data.items,
          totals: data.totals,
          // Só ids de pagamento; o cartão nunca aparece aqui.
          payment: payment.method === 'pix' ? { method: 'pix', chargeId: '' } : { method: 'card', installments: 'installments' in payment ? payment.installments : 1, authorizationId: '' },
          delivery: data.delivery,
          ...(data.shipping ? { shipping: data.shipping } : {}),
          pix: data.pix,
          accessToken: data.accessToken,
        }
      },

      async updateStatus(id, status) {
        if (!ORDER_STATUS.includes(status)) throw new Error('Status inválido.')
        check(await supabase.from('orders').update({ status }).eq('id', id))
      },

      async checkStatus(id, accessToken) {
        const data = await call<{ status: OrderStatus }>('order-status', { orderId: id, accessToken })
        return data.status
      },
    },

    shipping: {
      quote: (cep, items) =>
        call<ShippingQuoteResult>('quote-shipping', {
          cep,
          items: items.map(({ productId, filamentId, scaleId, finishId, note, quantity }) => ({
            productId, filamentId, scaleId, finishId, note, quantity,
          })),
        }),
    },

    quotes: {
      async list() {
        const rows = check(await supabase.from('quotes').select('*').order('created_at', { ascending: false }))
        return (rows as Quote[]).map((q) => ({ ...q, createdAt: (q as unknown as { created_at: string }).created_at }))
      },
      async create(input) {
        const quote = {
          name: sanitizeText(input.name, 100),
          phone: sanitizeText(input.phone, 16),
          idea: sanitizeText(input.idea, 600),
          filament: sanitizeText(input.filament, 60),
          size: sanitizeText(input.size, 60),
        }
        // Sem .select(): visitantes podem inserir, mas não ler orçamentos.
        check(await supabase.from('quotes').insert(quote))
        return { ...quote, id: createId('quote'), createdAt: new Date().toISOString() }
      },
      async remove(id) {
        check(await supabase.from('quotes').delete().eq('id', id))
      },
    },

    settings: {
      async get() {
        const row = check(await supabase.from('settings').select('data').eq('id', 1).maybeSingle())
        return ((row as { data?: SettingsOverrides } | null)?.data ?? {}) as SettingsOverrides
      },
      async save(settings) {
        check(await supabase.from('settings').upsert({ id: 1, data: diffSettings(settings), updated_at: new Date().toISOString() }))
      },
      async reset() {
        check(await supabase.from('settings').upsert({ id: 1, data: {}, updated_at: new Date().toISOString() }))
      },
    },

    cart: local.cart,

    auth: {
      async isSignedIn() {
        const { data } = await supabase.auth.getSession()
        if (!data.session) return false
        const { data: admin } = await supabase.rpc('is_admin')
        return admin === true
      },
      async signIn(password, email = '') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) return false
        const { data: admin } = await supabase.rpc('is_admin')
        if (admin !== true) {
          await supabase.auth.signOut() // conta comum não entra no painel
          return false
        }
        return true
      },
      async signOut() {
        await supabase.auth.signOut()
      },
    },

    media: {
      async uploadImage(file, maxSize) {
        const dataUrl = await fileToDataUrl(file, maxSize)
        const blob = await (await fetch(dataUrl)).blob()
        const path = `${createId('img')}.webp`
        const { error } = await supabase.storage.from('product-images').upload(path, blob, {
          contentType: 'image/webp',
          cacheControl: '31536000',
        })
        if (error) throw new Error('Não foi possível enviar a imagem. Confira se você entrou como administrador.')
        return supabase.storage.from('product-images').getPublicUrl(path).data.publicUrl
      },
    },

    subscribe(onChange) {
      const channel = supabase
        .channel('loja-3d')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'products' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'settings' }, onChange)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
        .subscribe()
      return () => {
        supabase.removeChannel(channel)
      }
    },
  }
}
