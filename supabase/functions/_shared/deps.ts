import { randomDigits, randomToken } from './crypto.ts'
import { createDb, createServiceClient } from './db.ts'
import { createMeClient } from './melhorenvio.ts'
import { createMpClient } from './mercadopago.ts'
import type { Deps } from './types.ts'

let cached: Deps | null = null

/**
 * Segredos vêm de `supabase secrets set`. Nada aqui chega ao navegador.
 *   MP_ACCESS_TOKEN, MP_WEBHOOK_SECRET, ME_TOKEN, ME_BASE_URL, ME_USER_AGENT,
 *   SITE_URL (origens permitidas no CORS, separadas por vírgula), SHIPPING_HANDLING_FEE
 */
export function buildDeps(): Deps {
  if (cached) return cached
  const env = (name: string) => Deno.env.get(name) ?? ''
  cached = {
    db: createDb(createServiceClient()),
    mp: createMpClient(env('MP_ACCESS_TOKEN')),
    me: createMeClient({
      token: env('ME_TOKEN'),
      baseUrl: env('ME_BASE_URL') || 'https://sandbox.melhorenvio.com.br/api/v2',
      userAgent: env('ME_USER_AGENT'),
    }),
    env: {
      siteUrls: env('SITE_URL').split(',').map((s) => s.trim()).filter(Boolean),
      handlingFee: Number(env('SHIPPING_HANDLING_FEE') || 0) || 0,
      mpWebhookSecret: env('MP_WEBHOOK_SECRET'),
    },
    now: () => new Date(),
    uuid: () => crypto.randomUUID(),
    randomToken: () => randomToken(),
    randomDigits,
    sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    log: (message) => console.error(message),
  }
  return cached
}
