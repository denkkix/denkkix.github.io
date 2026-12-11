import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import { mergeSettings } from './src/domain/settings.ts'
import { rowToProduct, type ProductRow } from './src/domain/mappers.ts'
import type { SettingsOverrides } from './src/domain/types.ts'
import type { Db, OrderRecord, QuoteRow } from './types.ts'

const fail = (context: string, error: { message: string } | null): never => {
  throw new Error(`${context}: ${error?.message ?? 'erro'}`)
}

/** Acesso ao banco com a service_role: ignora a RLS, por isso só existe dentro das Edge Functions. */
export function createDb(client: SupabaseClient): Db {
  return {
    async getCatalog() {
      const [settings, products] = await Promise.all([
        client.from('settings').select('data').eq('id', 1).maybeSingle(),
        client.from('products').select('*'),
      ])
      if (settings.error) fail('settings', settings.error)
      if (products.error) fail('products', products.error)
      return {
        settings: mergeSettings((settings.data?.data ?? {}) as SettingsOverrides),
        products: (products.data as ProductRow[]).map(rowToProduct),
      }
    },

    async findQuote(id) {
      const { data, error } = await client.from('shipping_quotes').select('*').eq('id', id).maybeSingle()
      if (error) fail('shipping_quotes', error)
      return (data as QuoteRow | null) ?? null
    },

    async findRecentQuote(cartKey, cep, nowIso) {
      const { data, error } = await client.from('shipping_quotes').select('*')
        .eq('cart_key', cartKey).eq('cep', cep).gt('expires_at', nowIso)
        .order('created_at', { ascending: false }).limit(1)
      if (error) fail('shipping_quotes', error)
      return (data?.[0] as QuoteRow | undefined) ?? null
    },

    async insertQuote(quote) {
      const { data, error } = await client.from('shipping_quotes').insert(quote).select('*').single()
      if (error) fail('shipping_quotes', error)
      return data as QuoteRow
    },

    async insertOrder(order) {
      const { error } = await client.from('orders').insert({ ...order, code: order.code })
      if (!error) return 'ok'
      if (error.code === '23505') return /client_request_id/.test(error.message) ? 'duplicate_request' : 'duplicate_code'
      return fail('orders', error)
    },

    async getOrder(id) {
      const { data, error } = await client.from('orders')
        .select('id, code, status, total, payment_method, access_token_hash').eq('id', id).maybeSingle()
      if (error) fail('orders', error)
      return data ? ({ ...data, total: Number(data.total) } as OrderRecord) : null
    },

    async setOrderPayment(id, payment) {
      const { error } = await client.from('orders').update({ payment }).eq('id', id)
      if (error) fail('orders', error)
    },

    async transitionOrder(id, to, from) {
      const { data, error } = await client.from('orders').update({ status: to }).eq('id', id).in('status', from).select('id')
      if (error) fail('orders', error)
      return (data?.length ?? 0) > 0
    },

    async upsertPayment(payment) {
      const { error } = await client.from('payments')
        .upsert({ ...payment, updated_at: new Date().toISOString() }, { onConflict: 'mp_payment_id' })
      if (error) fail('payments', error)
    },

    async recordWebhook(event) {
      const { error } = await client.from('webhook_events').insert(event)
      if (error) console.error('webhook_events:', error.message) // auditoria não pode derrubar a resposta
    },
  }
}

export const createServiceClient = () =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
