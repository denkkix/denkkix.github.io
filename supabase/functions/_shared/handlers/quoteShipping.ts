import { MeError } from '../errors.ts'
import { corsFor, errorResponse, HttpError, json, readJson } from '../http.ts'
import { parseSelections } from '../parse.ts'
import { buildParcel, cartKey } from '../src/domain/parcel.ts'
import { priceItems, round2 } from '../src/domain/pricing.ts'
import { estimateDelivery } from '../src/domain/shipping.ts'
import type { PricedItem, ShippingOption, ShippingQuoteResult } from '../src/domain/types.ts'
import { onlyDigits } from '../src/utils/format.ts'
import type { Deps, QuoteRow } from '../types.ts'

const toResult = (row: QuoteRow): ShippingQuoteResult => ({ quoteId: row.id, source: row.source, options: row.options })

/** O Melhor Envio devolve 422 para CEP inexistente e para medidas inválidas; só o primeiro vira "confira o CEP". */
const looksLikeCepError = (detail: string) => /postal|cep/i.test(detail)

export async function handleQuoteShipping(req: Request, deps: Deps): Promise<Response> {
  const cors = corsFor(req, deps.env.siteUrls)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'metodo', 'Método não permitido.')
    const body = await readJson(req)
    const cep = onlyDigits(body.cep)
    if (!/^\d{8}$/.test(cep)) throw new HttpError(422, 'cep_invalido', 'Confira o CEP.')

    const selections = parseSelections(body.items)
    const catalog = await deps.db.getCatalog()
    let pricing
    try {
      pricing = priceItems(selections, catalog)
    } catch (error) {
      throw new HttpError(422, 'item_invalido', (error as Error).message)
    }

    const key = cartKey(selections)
    const cached = await deps.db.findRecentQuote(key, cep, deps.now().toISOString())
    if (cached) return json(toResult(cached), 200, cors)

    const { shipping } = catalog.settings
    const lines = pricing.items as PricedItem[]
    const parcel = buildParcel(lines, shipping)

    let source: ShippingQuoteResult['source'] = 'melhor_envio'
    let options: ShippingOption[] = []
    let failure: MeError | null = null

    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const found = await deps.me.calculate({
          fromCep: shipping.originCep, toCep: cep, parcel, insuranceValue: pricing.subtotal,
        })
        options = found
          .filter((o) => !o.error && Number.isFinite(o.price) && o.price >= 0 && Number.isFinite(o.deliveryDays))
          .map((o) => ({
            id: o.id, name: o.name, company: o.company,
            price: round2(o.price + deps.env.handlingFee), deliveryDays: Math.max(1, Math.round(o.deliveryDays)),
          }))
          .sort((a, b) => a.price - b.price)
        failure = null
        break
      } catch (error) {
        failure = error instanceof MeError ? error : new MeError('network')
        if (failure.kind === 'rate_limit' && attempt === 0) {
          await deps.sleep(700)
          continue
        }
        break
      }
    }

    if (failure) {
      if (failure.kind === 'invalid' && looksLikeCepError(failure.detail)) {
        throw new HttpError(422, 'cep_invalido', 'Confira o CEP.')
      }
      // Sem log de corpo, token ou dados do cliente: só o tipo da falha.
      deps.log(`quote-shipping: usando frete estimado (${failure.kind}${failure.status ? ` ${failure.status}` : ''})`)
      source = 'fallback'
      const transit = Math.max(1, (estimateDelivery(cep, 0)?.days ?? 6) - 1)
      options = [{ id: 'estimado', name: 'Entrega estimada', company: '', price: shipping.flatFee, deliveryDays: transit }]
    }

    const row = await deps.db.insertQuote({ cart_key: key, cep, source, options })
    return json(toResult(row), 200, cors)
  } catch (error) {
    return errorResponse(error, cors, deps.log)
  }
}
