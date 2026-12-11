import assert from './assert.ts'
import { handleMpWebhook } from '../handlers/mpWebhook.ts'
import { handleOrderStatus } from '../handlers/orderStatus.ts'
import { handleCreatePayment } from '../handlers/createPayment.ts'
import { validateMpSignature } from '../signature.ts'
import { hmacSha256Hex, sha256Hex } from '../crypto.ts'
import { SECRET, address, customer, makeDeps, option, post, vase, NOW } from './helpers.ts'
import type { MpPayment, NewOrder } from '../types.ts'
import type { OrderStatus } from '../src/domain/types.ts'

const ORDER_ID = '11111111-2222-4333-8444-555555555555'

async function signedRequest(dataId: string, opts: { secret?: string; ts?: string; requestId?: string | null; body?: unknown; query?: string } = {}) {
  const ts = opts.ts ?? '1704908010'
  const requestId = opts.requestId === undefined ? 'req-0001' : opts.requestId
  const id = /^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId
  const manifest = `id:${id};${requestId ? `request-id:${requestId};` : ''}ts:${ts};`
  const v1 = await hmacSha256Hex(opts.secret ?? SECRET, manifest)
  const headers: Record<string, string> = { 'x-signature': `ts=${ts},v1=${v1}`, 'content-type': 'application/json' }
  if (requestId) headers['x-request-id'] = requestId
  return new Request(`https://x.supabase.co/functions/v1/mp-webhook?data.id=${dataId}&type=payment${opts.query ?? ''}`, {
    method: 'POST', headers,
    body: JSON.stringify(opts.body ?? { action: 'payment.updated', type: 'payment', data: { id: dataId } }),
  })
}

function seed(ctx: ReturnType<typeof makeDeps>, patch: Partial<NewOrder> = {}) {
  ctx.db.orders.set(ORDER_ID, {
    id: ORDER_ID, code: '#3D-123456', status: 'Aguardando Pagamento', customer, address, items: [],
    subtotal: 65.49, shipping: 24.9, discount: 3.27, total: 87.12, payment_method: 'pix',
    payment: { method: 'pix', chargeId: '1001' }, delivery: null, shipping_info: null,
    access_token_hash: 'h', client_request_id: null, ...patch,
  })
}
const mpPayment = (patch: Partial<MpPayment> = {}): MpPayment => ({
  id: 1001, status: 'approved', status_detail: 'accredited', transaction_amount: 87.12, external_reference: ORDER_ID, ...patch,
})

Deno.test('assinatura: confere com um cálculo independente (node:crypto) e com ids alfanuméricos em minúsculas', async () => {
  // Valor de referência calculado fora do código: printf 'id:abc123;request-id:req-1;ts:1704908010;' | openssl dgst -sha256 -hmac chave
  const expected = '2dd5eb52196a625e83c36be3f53e8703b9b6c5f3527b8023727da15055750f4d'
  const header = `ts=1704908010,v1=${expected}`
  assert.equal(await validateMpSignature({ signature: header, requestId: 'req-1', dataId: 'ABC123', secret: 'chave' }), true)
  assert.equal(await validateMpSignature({ signature: header, requestId: 'req-1', dataId: 'abc124', secret: 'chave' }), false)
  assert.equal(await validateMpSignature({ signature: header, requestId: 'outro', dataId: 'abc123', secret: 'chave' }), false)
  assert.equal(await validateMpSignature({ signature: header, requestId: 'req-1', dataId: 'abc123', secret: 'errada' }), false)
  assert.equal(await validateMpSignature({ signature: `ts=1704908011,v1=${expected}`, requestId: 'req-1', dataId: 'abc123', secret: 'chave' }), false)
})

Deno.test('assinatura: cabeçalhos ausentes ou malformados são recusados', async () => {
  for (const signature of [null, '', 'v1=abc', 'ts=1', 'ts=abc,v1=ff', 'lixo']) {
    assert.equal(await validateMpSignature({ signature, requestId: 'r', dataId: '1', secret: 'k' }), false, String(signature))
  }
  assert.equal(await validateMpSignature({ signature: 'ts=1,v1=ff', requestId: 'r', dataId: '1', secret: '' }), false)
})

Deno.test('webhook com assinatura errada: 401, pedido intocado, tentativa registrada', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.payments.set('1001', mpPayment())
  const res = await handleMpWebhook(await signedRequest('1001', { secret: 'outro-segredo' }), ctx.deps)
  assert.equal(res.status, 401)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Aguardando Pagamento')
  assert.equal(ctx.db.webhooks[0].outcome, 'assinatura_invalida')
})

Deno.test('webhook sem os cabeçalhos de assinatura: 401', async () => {
  const ctx = makeDeps()
  seed(ctx)
  const res = await handleMpWebhook(new Request('https://x/f?data.id=1001&type=payment', { method: 'POST', body: '{}' }), ctx.deps)
  assert.equal(res.status, 401)
})

Deno.test('assinatura válida de um data.id não vale para outro (replay com id trocado)', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.payments.set('1001', mpPayment())
  const original = await signedRequest('9999')
  const forged = new Request(original.url.replace('data.id=9999', 'data.id=1001'), { method: 'POST', headers: original.headers, body: '{}' })
  const res = await handleMpWebhook(forged, ctx.deps)
  assert.equal(res.status, 401)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Aguardando Pagamento')
})

Deno.test('segredo do webhook não configurado: 500 (nunca aceita sem validar)', async () => {
  const ctx = makeDeps()
  ctx.deps.env.mpWebhookSecret = ''
  const res = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(res.status, 500)
})

Deno.test('pagamento aprovado leva o pedido para a fila de impressão', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.payments.set('1001', mpPayment())
  const res = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(res.status, 200)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Na Fila de Impressão')
  assert.equal(ctx.db.payments[0].status, 'approved')
  assert.equal(ctx.db.payments[0].amount, 87.12)
  assert.equal(ctx.db.webhooks.at(-1)!.outcome, 'pedido_Na Fila de Impressão')
})

Deno.test('o mesmo webhook repetido muda o pedido uma única vez', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.payments.set('1001', mpPayment())
  await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  ctx.db.orders.get(ORDER_ID)!.status = 'Imprimindo' // o lojista avançou o pedido
  const again = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(again.status, 200)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Imprimindo') // não voltou para a fila
  assert.equal(ctx.db.payments.length, 1)
})

Deno.test('o status nunca retrocede: pendente ou recusado não mexe em pedido já em produção', async () => {
  for (const status of ['pending', 'in_process', 'rejected', 'cancelled'] as const) {
    for (const current of ['Na Fila de Impressão', 'Imprimindo', 'Acabamento', 'Enviado'] as OrderStatus[]) {
      const ctx = makeDeps()
      seed(ctx, { status: current })
      ctx.mp.payments.set('1001', mpPayment({ status }))
      await handleMpWebhook(await signedRequest('1001'), ctx.deps)
      assert.equal(ctx.db.orders.get(ORDER_ID)!.status, current, `${status} sobre ${current}`)
    }
  }
})

Deno.test('valor pago diferente do pedido: nada muda e a divergência fica registrada', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.payments.set('1001', mpPayment({ transaction_amount: 1 }))
  const res = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(res.status, 200)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Aguardando Pagamento')
  assert.equal(ctx.db.webhooks.at(-1)!.outcome, 'valor_divergente')
  assert.equal(ctx.db.payments.length, 0)
})

Deno.test('pedido inexistente ou referência inválida: 200 e registro, sem erro', async () => {
  for (const reference of ['11111111-0000-4000-8000-000000000000', 'nao-e-uuid', '']) {
    const ctx = makeDeps()
    ctx.mp.payments.set('1001', mpPayment({ external_reference: reference }))
    const res = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
    assert.equal(res.status, 200)
    assert.equal(ctx.db.webhooks.at(-1)!.outcome, 'pedido_nao_encontrado')
  }
})

Deno.test('notificação de outro tipo é ignorada', async () => {
  const ctx = makeDeps()
  seed(ctx)
  const req = await signedRequest('1001', { query: '' })
  const other = new Request(req.url.replace('type=payment', 'type=merchant_order'), { method: 'POST', headers: req.headers, body: JSON.stringify({ type: 'merchant_order' }) })
  const res = await handleMpWebhook(other, ctx.deps)
  assert.equal(res.status, 200)
  assert.equal(ctx.db.webhooks.at(-1)!.outcome, 'ignorado')
  assert.equal(ctx.mp.created.length, 0)
})

Deno.test('Mercado Pago indisponível ao consultar o pagamento: 502 para o reenvio automático', async () => {
  const ctx = makeDeps()
  seed(ctx)
  ctx.mp.getFails = true
  const res = await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(res.status, 502)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Aguardando Pagamento')
})

Deno.test('pagamento expirado ou recusado cancela um pedido que ainda aguardava', async () => {
  for (const status of ['expired', 'cancelled', 'rejected']) {
    const ctx = makeDeps()
    seed(ctx)
    ctx.mp.payments.set('1001', mpPayment({ status }))
    await handleMpWebhook(await signedRequest('1001'), ctx.deps)
    assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Cancelado', status)
  }
})

Deno.test('aprovado depois de cancelado: o pedido não muda e fica marcado para revisão', async () => {
  const ctx = makeDeps()
  seed(ctx, { status: 'Cancelado' })
  ctx.mp.payments.set('1001', mpPayment())
  await handleMpWebhook(await signedRequest('1001'), ctx.deps)
  assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Cancelado')
  assert.equal(ctx.db.webhooks.at(-1)!.outcome, 'revisar_approved_on_cancelled')
})

Deno.test('estorno e chargeback pedem revisão e não alteram o pedido', async () => {
  for (const status of ['refunded', 'charged_back']) {
    const ctx = makeDeps()
    seed(ctx, { status: 'Imprimindo' })
    ctx.mp.payments.set('1001', mpPayment({ status }))
    await handleMpWebhook(await signedRequest('1001'), ctx.deps)
    assert.equal(ctx.db.orders.get(ORDER_ID)!.status, 'Imprimindo')
    assert.equal(ctx.db.webhooks.at(-1)!.outcome, `revisar_${status}`)
  }
})

Deno.test('fluxo completo: PIX criado → webhook assinado → pedido na fila → acompanhamento pelo token', async () => {
  const ctx = makeDeps()
  ctx.db.quotes.set('q-1', {
    id: 'q-1', cart_key: 'prd-vaso:pla-azul:m:padrao:1', cep: '30140071', source: 'melhor_envio', options: [option()],
    expires_at: new Date(NOW.getTime() + 600_000).toISOString(),
  })
  const created = await (await handleCreatePayment(post('create-payment', {
    customer, address, items: [vase], payment: { method: 'pix' }, shippingQuote: { quoteId: 'q-1', serviceId: '1' }, expectedTotal: 87.12,
  }), ctx.deps)).json()
  const { id } = created.order
  assert.equal(created.order.status, 'Aguardando Pagamento')

  const status = async (accessToken: string, orderId = id) =>
    handleOrderStatus(post('order-status', { orderId, accessToken }), ctx.deps)
  assert.equal((await (await status(created.accessToken)).json()).status, 'Aguardando Pagamento')

  // O Mercado Pago confirma o PIX.
  ctx.mp.payments.set('1001', { ...ctx.mp.payments.get('1001')!, status: 'approved', status_detail: 'accredited' })
  assert.equal((await handleMpWebhook(await signedRequest('1001'), ctx.deps)).status, 200)
  assert.equal((await (await status(created.accessToken)).json()).status, 'Na Fila de Impressão')

  // Token errado e pedido inexistente respondem igual.
  const wrong = await status('0'.repeat(64))
  const missing = await status(created.accessToken, 'inexistente')
  assert.equal(wrong.status, 404)
  assert.equal(missing.status, 404)
  assert.equal(await wrong.text(), await missing.text())
})

Deno.test('hash do token é SHA-256 em hexadecimal', async () => {
  assert.equal(await sha256Hex('abc'), 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})
