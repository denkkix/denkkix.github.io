import { MpError } from '../errors.ts'
import { errorResponse, HttpError, json } from '../http.ts'
import { validateMpSignature } from '../signature.ts'
import { decideOrderStatus } from '../src/domain/mpStatus.ts'
import type { Deps, MpPayment } from '../types.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * Notificação do Mercado Pago. Nunca confia no corpo: valida a assinatura, busca o
 * pagamento na API com o Access Token, confere pedido e valor, e só então avança o status.
 */
export async function handleMpWebhook(req: Request, deps: Deps): Promise<Response> {
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'metodo', 'Método não permitido.')
    const url = new URL(req.url)
    const dataId = url.searchParams.get('data.id')

    if (!deps.env.mpWebhookSecret) {
      deps.log('mp-webhook: MP_WEBHOOK_SECRET não configurado')
      throw new HttpError(500, 'configuracao', 'Webhook não configurado.')
    }
    const valid = await validateMpSignature({
      signature: req.headers.get('x-signature'),
      requestId: req.headers.get('x-request-id'),
      dataId,
      secret: deps.env.mpWebhookSecret,
    })
    if (!valid) {
      await deps.db.recordWebhook({ mp_payment_id: null, action: null, outcome: 'assinatura_invalida' })
      throw new HttpError(401, 'assinatura_invalida', 'Assinatura inválida.')
    }

    let action: string | null = null
    let type = url.searchParams.get('type')
    try {
      const body = (await req.json()) as { action?: string; type?: string }
      action = body.action ?? null
      type = type ?? body.type ?? null
    } catch {
      /* o tipo e o id também vêm na query */
    }
    if (type !== 'payment' || !dataId || !/^\d+$/.test(dataId)) {
      await deps.db.recordWebhook({ mp_payment_id: null, action, outcome: 'ignorado', detail: type ?? '' })
      return json({ ok: true })
    }
    const mpId = Number(dataId)

    let payment: MpPayment | null
    try {
      payment = await deps.mp.getPayment(dataId)
    } catch (error) {
      // 5xx/rede: responde erro para o Mercado Pago reenviar. Sem corpo nos logs.
      deps.log(`mp-webhook: falha ao consultar pagamento ${mpId} (${error instanceof MpError ? error.status : 'rede'})`)
      throw new HttpError(502, 'mp_indisponivel', 'Mercado Pago indisponível.')
    }
    if (!payment) {
      await deps.db.recordWebhook({ mp_payment_id: mpId, action, outcome: 'pagamento_nao_encontrado' })
      return json({ ok: true })
    }

    const reference = payment.external_reference ?? ''
    const order = UUID.test(reference) ? await deps.db.getOrder(reference) : null
    if (!order) {
      await deps.db.recordWebhook({ mp_payment_id: mpId, action, outcome: 'pedido_nao_encontrado' })
      return json({ ok: true })
    }
    if (Math.abs(Number(payment.transaction_amount) - order.total) >= 0.005) {
      await deps.db.recordWebhook({
        mp_payment_id: mpId, action, outcome: 'valor_divergente',
        detail: `pago ${payment.transaction_amount}, pedido ${order.total}`,
      })
      return json({ ok: true })
    }

    await deps.db.upsertPayment({
      order_id: order.id,
      mp_payment_id: mpId,
      method: order.payment_method,
      status: payment.status,
      status_detail: payment.status_detail ?? null,
      amount: order.total,
      installments: payment.installments ?? null,
      expires_at: payment.date_of_expiration ?? null,
    })

    const decision = decideOrderStatus(payment.status, order.status)
    let outcome = 'sem_mudanca'
    if (decision.to && (await deps.db.transitionOrder(order.id, decision.to, decision.from))) {
      outcome = `pedido_${decision.to}`
    }
    if (decision.review) outcome = `revisar_${decision.review}`
    await deps.db.recordWebhook({ mp_payment_id: mpId, action, outcome })
    return json({ ok: true })
  } catch (error) {
    return errorResponse(error, {}, deps.log)
  }
}
