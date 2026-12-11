import { hmacSha256Hex, timingSafeEqual } from './crypto.ts'

export interface SignatureInput {
  /** Header x-signature: "ts=1704908010,v1=<hash>" */
  signature: string | null
  /** Header x-request-id */
  requestId: string | null
  /** Parâmetro data.id da query string (não do corpo) */
  dataId: string | null
  /** Assinatura secreta do painel de Webhooks */
  secret: string
}

/**
 * Valida a origem de uma notificação do Mercado Pago.
 * Texto assinado: id:<data.id>;request-id:<x-request-id>;ts:<ts>;
 * (partes ausentes são omitidas), HMAC SHA-256 em hexadecimal com a assinatura secreta.
 * Ids alfanuméricos entram em minúsculas.
 */
export async function validateMpSignature({ signature, requestId, dataId, secret }: SignatureInput): Promise<boolean> {
  if (!signature || !secret) return false
  const parts = new Map<string, string>()
  for (const piece of signature.split(',')) {
    const [key, ...rest] = piece.trim().split('=')
    if (key) parts.set(key, rest.join('='))
  }
  const ts = parts.get('ts')
  const v1 = parts.get('v1')
  if (!ts || !v1 || !/^\d+$/.test(ts)) return false

  let manifest = ''
  if (dataId) manifest += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`
  if (requestId) manifest += `request-id:${requestId};`
  manifest += `ts:${ts};`

  return timingSafeEqual(await hmacSha256Hex(secret, manifest), v1.toLowerCase())
}
