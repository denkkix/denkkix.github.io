import { MpError } from './errors.ts'
import type { MpClient, MpPayment } from './types.ts'

export function createMpClient(accessToken: string, fetchFn: typeof fetch = fetch): MpClient {
  const base = 'https://api.mercadopago.com'
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' }
  return {
    async createPayment(body, idempotencyKey) {
      const res = await fetchFn(`${base}/v1/payments`, {
        method: 'POST',
        signal: AbortSignal.timeout(15_000),
        headers: { ...headers, 'X-Idempotency-Key': idempotencyKey },
        body: JSON.stringify(body),
      })
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new MpError(res.status, data)
      return data as MpPayment
    },
    async getPayment(id) {
      const res = await fetchFn(`${base}/v1/payments/${encodeURIComponent(id)}`, {
        signal: AbortSignal.timeout(10_000),
        headers,
      })
      if (res.status === 404) return null
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new MpError(res.status, data)
      return data as MpPayment
    },
  }
}
