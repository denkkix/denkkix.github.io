import { MeError } from './errors.ts'
import type { MeClient, MeOption } from './types.ts'

export interface MeConfig {
  token: string
  /** Sandbox: https://sandbox.melhorenvio.com.br/api/v2 — produção: confirme a URL base na documentação. */
  baseUrl: string
  /** Obrigatório: nome da aplicação e e-mail técnico de contato. */
  userAgent: string
}

const num = (value: unknown): number => Number(value)

export function createMeClient(config: MeConfig, fetchFn: typeof fetch = fetch, timeoutMs = 8_000): MeClient {
  return {
    async calculate({ fromCep, toCep, parcel, insuranceValue }) {
      let res: Response
      try {
        res = await fetchFn(`${config.baseUrl.replace(/\/$/, '')}/me/shipment/calculate`, {
          method: 'POST',
          signal: AbortSignal.timeout(timeoutMs),
          headers: {
            Authorization: `Bearer ${config.token}`,
            Accept: 'application/json',
            'Content-Type': 'application/json',
            'User-Agent': config.userAgent,
          },
          body: JSON.stringify({
            from: { postal_code: fromCep },
            to: { postal_code: toCep },
            // Uma embalagem por pedido. insurance_value é por unidade, multiplicado por quantity.
            products: [{
              id: 'pedido', width: parcel.width, height: parcel.height, length: parcel.length,
              weight: parcel.weight, insurance_value: insuranceValue, quantity: 1,
            }],
          }),
        })
      } catch (error) {
        const name = (error as Error)?.name
        throw new MeError(name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'network')
      }

      if (res.status === 401 || res.status === 403) throw new MeError('auth', res.status)
      if (res.status === 429) throw new MeError('rate_limit', res.status)
      if (res.status >= 500) throw new MeError('server', res.status)
      const data = await res.json().catch(() => null)
      if (!res.ok) throw new MeError('invalid', res.status, JSON.stringify(data ?? '').slice(0, 300))
      if (!Array.isArray(data)) throw new MeError('invalid', res.status, 'resposta inesperada')

      // custom_price e custom_delivery_time refletem as tarifas e descontos da conta do lojista.
      return data.map((item: Record<string, any>): MeOption => ({
        id: String(item.id),
        name: String(item.name ?? ''),
        company: String(item.company?.name ?? ''),
        price: num(item.custom_price ?? item.price),
        deliveryDays: num(item.custom_delivery_time ?? item.delivery_time),
        ...(item.error ? { error: String(item.error) } : {}),
      }))
    },
  }
}
