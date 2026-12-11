import { MpError } from '../errors.ts'
import { corsFor, errorResponse, HttpError, json, readJson } from '../http.ts'
import { parseAddress, parseCustomer, parseSelections } from '../parse.ts'
import { sha256Hex } from '../crypto.ts'
import { cleanAddress, cleanCustomer } from '../src/domain/clean.ts'
import { decideOrderStatus } from '../src/domain/mpStatus.ts'
import { toOrderItems } from '../src/domain/orderItems.ts'
import { cartKey } from '../src/domain/parcel.ts'
import { priceItems } from '../src/domain/pricing.ts'
import { estimateDelivery } from '../src/domain/shipping.ts'
import type { OrderPricing, OrderShipping, PaymentMethod, PixInfo, ShippingOption } from '../src/domain/types.ts'
import { validateAddress, validateCustomer } from '../src/domain/validators.ts'
import { onlyDigits } from '../src/utils/format.ts'
import type { Deps, MpPayment } from '../types.ts'

interface CardIntent {
  installments: number
  token: string
  paymentMethodId: string
  issuerId?: string
}

/** ISO 8601 em horário de Brasília (UTC-3, sem horário de verão). */
function brasiliaIso(date: Date): string {
  return `${new Date(date.getTime() - 3 * 3_600_000).toISOString().slice(0, -1)}-03:00`
}

const declinedMessage = (method: PaymentMethod) =>
  method === 'card'
    ? 'Pagamento recusado. Revise os dados do cartão ou escolha outra forma de pagamento.'
    : 'Não foi possível gerar o PIX com estes dados. Revise o CPF e o e-mail.'

function parsePayment(raw: unknown, maxInstallments: number): { method: PaymentMethod; card?: CardIntent } {
  const p = (raw ?? {}) as Record<string, unknown>
  if (p.method === 'pix') return { method: 'pix' }
  if (p.method !== 'card') throw new HttpError(422, 'pagamento_invalido', 'Escolha PIX ou cartão.')
  const installments = p.installments
  if (typeof installments !== 'number' || !Number.isInteger(installments) || installments < 1 || installments > maxInstallments) {
    throw new HttpError(422, 'parcelas_invalidas', 'Número de parcelas inválido.')
  }
  const token = typeof p.token === 'string' ? p.token : ''
  const paymentMethodId = typeof p.paymentMethodId === 'string' ? p.paymentMethodId : ''
  const issuerId = typeof p.issuerId === 'string' || typeof p.issuerId === 'number' ? String(p.issuerId) : undefined
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(token)) throw new HttpError(422, 'cartao_invalido', 'Não foi possível validar o cartão.')
  if (!/^[a-z0-9_]{2,30}$/.test(paymentMethodId)) throw new HttpError(422, 'cartao_invalido', 'Bandeira do cartão inválida.')
  if (issuerId && !/^\d{1,10}$/.test(issuerId)) throw new HttpError(422, 'cartao_invalido', 'Emissor do cartão inválido.')
  return { method: 'card', card: { installments, token, paymentMethodId, issuerId } }
}

/**
 * Cria o pedido e a cobrança. O navegador envia escolhas (ids, quantidades), o token do cartão
 * e a cotação escolhida; preço, desconto, frete e total são recalculados aqui.
 */
export async function handleCreatePayment(req: Request, deps: Deps): Promise<Response> {
  const cors = corsFor(req, deps.env.siteUrls)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'metodo', 'Método não permitido.')
    const body = await readJson(req)

    const catalog = await deps.db.getCatalog()
    const { settings } = catalog

    const customer = cleanCustomer(parseCustomer(body.customer))
    const address = cleanAddress(parseAddress(body.address))
    if (Object.keys(validateCustomer(customer)).length || Object.keys(validateAddress(address)).length) {
      throw new HttpError(422, 'dados_invalidos', 'Revise os dados do cliente e o endereço.')
    }
    const selections = parseSelections(body.items)
    const { method, card } = parsePayment(body.payment, settings.maxInstallments)
    const expectedTotal = body.expectedTotal
    if (typeof expectedTotal !== 'number' || !Number.isFinite(expectedTotal)) {
      throw new HttpError(422, 'total_invalido', 'Total inválido.')
    }
    const requestId = typeof body.requestId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(body.requestId) ? body.requestId : null

    // Preço e produtos: só o catálogo do banco vale.
    let base: OrderPricing
    try {
      base = priceItems(selections, catalog, method)
    } catch (error) {
      throw new HttpError(422, 'item_invalido', (error as Error).message)
    }

    // Frete: grátis acima do mínimo; senão exige uma cotação válida deste carrinho e deste CEP.
    const free = settings.shipping.freeAbove > 0 && base.subtotal >= settings.shipping.freeAbove
    let option: ShippingOption | null = null
    let quoteSource: OrderShipping['source'] | null = null
    const q = (body.shippingQuote ?? {}) as Record<string, unknown>
    if (typeof q.quoteId === 'string' && typeof q.serviceId === 'string') {
      const quote = await deps.db.findQuote(q.quoteId)
      const valid =
        quote &&
        new Date(quote.expires_at).getTime() > deps.now().getTime() &&
        quote.cep === onlyDigits(address.cep) &&
        quote.cart_key === cartKey(selections)
      option = valid ? (quote.options.find((o) => o.id === q.serviceId) ?? null) : null
      quoteSource = valid ? quote.source : null
    }
    if (!free && !option) {
      throw new HttpError(409, 'frete_invalido', 'O frete expirou ou não confere com o carrinho. Calcule o frete de novo.')
    }

    const pricing = priceItems(selections, catalog, method, option?.price)
    if (Math.abs(pricing.total - expectedTotal) >= 0.005) {
      throw new HttpError(409, 'preco_mudou', 'Os preços foram atualizados. Confira o novo total antes de finalizar.')
    }

    // Pedido gravado antes da cobrança: o webhook sempre encontra o pedido.
    const orderId = deps.uuid()
    const accessToken = deps.randomToken()
    const productionDays = Math.max(1, Math.ceil(pricing.printHours / 16))
    const region = estimateDelivery(address.cep, pricing.printHours)?.region ?? 'Brasil'
    const delivery = { region, days: productionDays + (option ? option.deliveryDays : (estimateDelivery(address.cep, 0)?.days ?? 7) - 1) }
    const shippingInfo: OrderShipping | null = option && quoteSource
      ? { service: option.name, company: option.company, source: quoteSource }
      : null
    const tokenHash = await sha256Hex(accessToken)

    let code = ''
    for (let attempt = 0; attempt < 6; attempt += 1) {
      code = `#3D-${deps.randomDigits(6)}`
      const result = await deps.db.insertOrder({
        id: orderId, code, status: 'Aguardando Pagamento', customer, address,
        items: toOrderItems(pricing),
        subtotal: pricing.subtotal, shipping: pricing.shipping, discount: pricing.discount, total: pricing.total,
        payment_method: method,
        payment: method === 'pix' ? { method: 'pix', chargeId: '' } : { method: 'card', installments: card!.installments, authorizationId: '' },
        delivery, shipping_info: shippingInfo, access_token_hash: tokenHash, client_request_id: requestId,
      })
      if (result === 'ok') break
      if (result === 'duplicate_request') throw new HttpError(409, 'pedido_duplicado', 'Este pedido já foi enviado.')
      if (attempt === 5) throw new HttpError(500, 'codigo_pedido', 'Não foi possível gerar o código do pedido.')
    }

    // Cobrança no Mercado Pago. A chave de idempotência é o id do pedido.
    const payer = {
      email: customer.email,
      first_name: customer.name.split(' ')[0],
      identification: { type: 'CPF', number: onlyDigits(customer.cpf) },
    }
    const common = {
      transaction_amount: pricing.total,
      description: `Pedido ${code}`,
      external_reference: orderId,
      payer,
    }
    const payload = method === 'pix'
      ? {
          ...common,
          payment_method_id: 'pix',
          // O Mercado Pago aceita PIX a partir de 30 minutos de validade.
          date_of_expiration: brasiliaIso(new Date(deps.now().getTime() + Math.max(30, settings.pixExpirationMinutes) * 60_000)),
        }
      : {
          ...common,
          token: card!.token,
          installments: card!.installments,
          payment_method_id: card!.paymentMethodId,
          ...(card!.issuerId ? { issuer_id: Number(card!.issuerId) } : {}),
        }

    let payment: MpPayment
    try {
      payment = await deps.mp.createPayment(payload, orderId)
    } catch (error) {
      // O corpo da resposta pode conter dados do pagamento: não vai para o log.
      deps.log(`create-payment: falha no Mercado Pago (${error instanceof MpError ? error.status : 'rede'})`)
      await deps.db.transitionOrder(orderId, 'Cancelado', ['Aguardando Pagamento'])
      const client = error instanceof MpError && error.status >= 400 && error.status < 500
      throw new HttpError(client ? 402 : 502, client ? 'pagamento_recusado' : 'mp_indisponivel',
        client ? declinedMessage(method) : 'Não foi possível falar com o Mercado Pago. Tente novamente em instantes.')
    }

    await deps.db.setOrderPayment(
      orderId,
      method === 'pix'
        ? { method: 'pix', chargeId: String(payment.id) }
        : { method: 'card', installments: card!.installments, authorizationId: String(payment.id) },
    )
    await deps.db.upsertPayment({
      order_id: orderId, mp_payment_id: payment.id, method, status: payment.status,
      status_detail: payment.status_detail ?? null, amount: pricing.total,
      installments: card?.installments ?? null,
      expires_at: payment.date_of_expiration ?? null,
    })

    // A resposta direta da API (autenticada) já é prova suficiente para o cartão; o webhook repete a mesma regra.
    const decision = decideOrderStatus(payment.status, 'Aguardando Pagamento')
    let status = 'Aguardando Pagamento'
    if (decision.to && (await deps.db.transitionOrder(orderId, decision.to, decision.from))) status = decision.to

    if (method === 'card' && status === 'Cancelado') {
      throw new HttpError(402, 'pagamento_recusado', declinedMessage(method))
    }

    let pix: PixInfo | undefined
    if (method === 'pix') {
      const data = payment.point_of_interaction?.transaction_data
      if (!data?.qr_code) throw new HttpError(502, 'pix_indisponivel', 'Não foi possível gerar o PIX. Tente novamente.')
      pix = {
        qrCode: data.qr_code,
        qrCodeBase64: data.qr_code_base64 ?? '',
        ticketUrl: data.ticket_url ?? '',
        expiresAt: payment.date_of_expiration ?? '',
      }
    }

    return json({
      order: { id: orderId, code, status },
      accessToken,
      payment: { status: payment.status, statusDetail: payment.status_detail ?? null },
      pix,
      totals: { subtotal: pricing.subtotal, shipping: pricing.shipping, discount: pricing.discount, total: pricing.total },
      delivery,
      shipping: shippingInfo,
      items: toOrderItems(pricing),
      createdAt: deps.now().toISOString(),
    }, 201, cors)
  } catch (error) {
    return errorResponse(error, cors, deps.log)
  }
}
