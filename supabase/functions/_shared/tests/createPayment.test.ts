import assert from './assert.ts'
import { handleCreatePayment } from '../handlers/createPayment.ts'
import { MpError } from '../errors.ts'
import { address, customer, makeDeps, post, vase, option } from './helpers.ts'
import type { QuoteRow } from '../types.ts'
import { NOW } from './helpers.ts'

// Vaso M azul: 65,49. PIX: desconto de 5% (3,27). Frete PAC: 24,90.
const PIX_TOTAL = 87.12
const CARD_TOTAL = 90.39
const CARD_TOKEN = 'a1b2c3d4e5f60718293a4b5c6d7e8f90'

function quoteFor(ctx: ReturnType<typeof makeDeps>, patch: Partial<QuoteRow> = {}) {
  const quote: QuoteRow = {
    id: 'q-1', cart_key: 'prd-vaso:pla-azul:m:padrao:1', cep: '30140071', source: 'melhor_envio',
    options: [option()], expires_at: new Date(NOW.getTime() + 10 * 60_000).toISOString(), ...patch,
  }
  ctx.db.quotes.set(quote.id, quote)
  return quote
}

const baseBody = (extra: Record<string, unknown> = {}) => ({
  requestId: 'req-abcdef12',
  customer, address, items: [vase],
  payment: { method: 'pix' },
  shippingQuote: { quoteId: 'q-1', serviceId: '1' },
  expectedTotal: PIX_TOTAL,
  ...extra,
})
const cardBody = (extra: Record<string, unknown> = {}) =>
  baseBody({ payment: { method: 'card', installments: 3, token: CARD_TOKEN, paymentMethodId: 'master', issuerId: '24' }, expectedTotal: CARD_TOTAL, ...extra })

const run = (ctx: ReturnType<typeof makeDeps>, body: unknown) => handleCreatePayment(post('create-payment', body), ctx.deps)

Deno.test('PIX: cobra o total do servidor, com desconto e frete cotado, e devolve o QR', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, baseBody())
  const data = await res.json()
  assert.equal(res.status, 201)
  assert.equal(data.order.status, 'Aguardando Pagamento')
  assert.match(data.order.code, /^#3D-\d{6}$/)
  assert.equal(data.pix.qrCode, '00020126PIXCOPIAECOLA')
  assert.deepEqual(data.totals, { subtotal: 65.49, shipping: 24.9, discount: 3.27, total: PIX_TOTAL })

  const sent = ctx.mp.created[0]
  assert.equal(sent.body.transaction_amount, PIX_TOTAL)
  assert.equal(sent.body.payment_method_id, 'pix')
  assert.equal(sent.key, data.order.id) // idempotência pelo id do pedido
  assert.equal(sent.body.external_reference, data.order.id)
  assert.match(String(sent.body.date_of_expiration), /-03:00$/)
  // O PIX do Mercado Pago vale no mínimo 30 minutos, mesmo com a configuração da loja em 15.
  const minutes = (new Date(String(sent.body.date_of_expiration)).getTime() - NOW.getTime()) / 60_000
  assert.equal(minutes, 30)

  const order = ctx.db.only()
  assert.equal(order.payment_method, 'pix')
  assert.deepEqual(order.payment, { method: 'pix', chargeId: '1001' })
  assert.equal(order.total, PIX_TOTAL)
  assert.deepEqual(order.shipping_info, { service: 'PAC', company: 'Correios', source: 'melhor_envio' })
  assert.equal(order.delivery?.days, 1 + 7) // 1 dia de produção + 7 do PAC
  assert.equal(ctx.db.payments.length, 1)
  assert.equal(ctx.db.payments[0].status, 'pending')
})

Deno.test('o token de acompanhamento só é guardado como hash', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const data = await (await run(ctx, baseBody())).json()
  assert.ok(data.accessToken.length >= 32)
  assert.ok(!ctx.db.dump().includes(data.accessToken))
  assert.equal(ctx.db.only().access_token_hash.length, 64)
})

Deno.test('preço adulterado: o total esperado menor é recusado e nada é gravado', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, baseBody({ expectedTotal: 0.01 }))
  assert.equal(res.status, 409)
  assert.equal((await res.json()).code, 'preco_mudou')
  assert.equal(ctx.db.orders.size, 0)
  assert.equal(ctx.mp.created.length, 0)
})

Deno.test('preços enviados dentro dos itens são ignorados', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, baseBody({ items: [{ ...vase, price: 0.01, unit: 0.01, total: 0.01, basePrice: 0 }] }))
  assert.equal(res.status, 201)
  assert.equal(ctx.mp.created[0].body.transaction_amount, PIX_TOTAL)
})

Deno.test('frete grátis acima do mínimo dispensa cotação', async () => {
  const ctx = makeDeps()
  // 3 vasos: 196,47, ainda abaixo; 4 vasos: 261,96 (>= 199), PIX: 261,96 - 13,10 = 248,86
  const res = await run(ctx, baseBody({ items: [{ ...vase, quantity: 4 }], shippingQuote: undefined, expectedTotal: 248.86 }))
  const data = await res.json()
  assert.equal(res.status, 201, JSON.stringify(data))
  assert.equal(data.totals.shipping, 0)
  assert.equal(ctx.db.only().shipping_info, null)
})

Deno.test('abaixo do mínimo, sem cotação: 409', async () => {
  const ctx = makeDeps()
  const res = await run(ctx, baseBody({ shippingQuote: undefined }))
  assert.equal(res.status, 409)
  assert.equal((await res.json()).code, 'frete_invalido')
  assert.equal(ctx.db.orders.size, 0)
})

Deno.test('cotação de outro CEP, de outro carrinho, vencida ou com serviço inexistente é recusada', async () => {
  const cases: [string, Partial<QuoteRow>, Record<string, unknown>][] = [
    ['outro CEP', { cep: '01001000' }, {}],
    ['outro carrinho', { cart_key: 'prd-vaso:pla-azul:g:padrao:1' }, {}],
    ['vencida', { expires_at: new Date(NOW.getTime() - 1000).toISOString() }, {}],
    ['serviço inexistente', {}, { shippingQuote: { quoteId: 'q-1', serviceId: '999' } }],
    ['cotação inexistente', {}, { shippingQuote: { quoteId: 'nao-existe', serviceId: '1' } }],
  ]
  for (const [label, patch, extra] of cases) {
    const ctx = makeDeps()
    quoteFor(ctx, patch)
    const res = await run(ctx, baseBody(extra))
    assert.equal(res.status, 409, label)
    assert.equal(ctx.db.orders.size, 0, label)
  }
})

Deno.test('o preço do frete vem da cotação do servidor, não do cliente', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, baseBody({ shippingQuote: { quoteId: 'q-1', serviceId: '1', price: 0 }, expectedTotal: 62.22 }))
  assert.equal(res.status, 409) // 65,49 - 3,27 sem frete = 62,22: o total do cliente não confere
})

Deno.test('cartão aprovado: pedido vai para a fila e o cartão chega ao Mercado Pago só como token', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, cardBody())
  const data = await res.json()
  assert.equal(res.status, 201)
  assert.equal(data.order.status, 'Na Fila de Impressão')
  assert.equal(data.pix, undefined)
  const sent = ctx.mp.created[0].body
  assert.equal(sent.transaction_amount, CARD_TOTAL)
  assert.equal(sent.token, CARD_TOKEN)
  assert.equal(sent.installments, 3)
  assert.equal(sent.payment_method_id, 'master')
  assert.equal(sent.issuer_id, 24)
  assert.deepEqual(ctx.db.only().payment, { method: 'card', installments: 3, authorizationId: '1001' })
  // Nada do cartão no banco, nem o token.
  assert.ok(!ctx.db.dump().includes(CARD_TOKEN))
  assert.doesNotMatch(ctx.db.dump(), /cvv|security_code|card_number|cardholder|expiration_(month|year)|4111/i)
})

Deno.test('cartão recusado: 402 e o pedido é cancelado', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  ctx.mp.next = (b) => ({ id: 2002, status: 'rejected', status_detail: 'cc_rejected_insufficient_amount', transaction_amount: Number(b.transaction_amount) })
  const res = await run(ctx, cardBody())
  assert.equal(res.status, 402)
  assert.equal((await res.json()).code, 'pagamento_recusado')
  assert.equal(ctx.db.only().status, 'Cancelado')
})

Deno.test('cartão em análise: continua aguardando e responde 201', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  ctx.mp.next = (b) => ({ id: 3003, status: 'in_process', status_detail: 'pending_contingency', transaction_amount: Number(b.transaction_amount) })
  const res = await run(ctx, cardBody())
  const data = await res.json()
  assert.equal(res.status, 201)
  assert.equal(data.order.status, 'Aguardando Pagamento')
  assert.equal(data.payment.status, 'in_process')
})

Deno.test('Mercado Pago fora do ar: 502 e pedido cancelado', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  ctx.mp.failWith = new MpError(503, null)
  const res = await run(ctx, baseBody())
  assert.equal(res.status, 502)
  assert.equal(ctx.db.only().status, 'Cancelado')
  assert.match(ctx.logs.join(' '), /503/)
})

Deno.test('erro 4xx do Mercado Pago (token de cartão recusado): 402, sem repassar o corpo ao log', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  ctx.mp.failWith = new MpError(400, { message: 'invalid token', cause: [{ code: 2006 }], secret: 'DADO-SENSIVEL' })
  const res = await run(ctx, cardBody())
  assert.equal(res.status, 402)
  assert.ok(!ctx.logs.join(' ').includes('DADO-SENSIVEL'))
  assert.ok(!(await res.text()).includes('DADO-SENSIVEL'))
})

Deno.test('o mesmo requestId não cria dois pedidos (duplo clique)', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  assert.equal((await run(ctx, baseBody())).status, 201)
  const second = await run(ctx, baseBody())
  assert.equal(second.status, 409)
  assert.equal((await second.json()).code, 'pedido_duplicado')
  assert.equal(ctx.db.orders.size, 1)
  assert.equal(ctx.mp.created.length, 1)
})

Deno.test('colisão de código do pedido: gera outro', async () => {
  let calls = 0
  const ctx = makeDeps({ randomDigits: () => (++calls <= 1 ? '111111' : '222222') })
  quoteFor(ctx)
  ctx.db.orders.set('x', { id: 'x', code: '#3D-111111', client_request_id: null } as never)
  const res = await run(ctx, baseBody())
  assert.equal(res.status, 201)
  assert.equal((await res.json()).order.code, '#3D-222222')
})

Deno.test('parcelas, token, bandeira e emissor inválidos: 422 sem criar pedido', async () => {
  const bad: Record<string, unknown>[] = [
    { method: 'card', installments: 13, token: CARD_TOKEN, paymentMethodId: 'master' },
    { method: 'card', installments: 0, token: CARD_TOKEN, paymentMethodId: 'master' },
    { method: 'card', installments: 1.5, token: CARD_TOKEN, paymentMethodId: 'master' },
    { method: 'card', installments: 1, token: '', paymentMethodId: 'master' },
    { method: 'card', installments: 1, token: '4111111111111111', paymentMethodId: 'MASTER CARD' },
    { method: 'card', installments: 1, token: CARD_TOKEN, paymentMethodId: 'master', issuerId: 'abc' },
    { method: 'boleto' },
    {},
  ]
  for (const payment of bad) {
    const ctx = makeDeps()
    quoteFor(ctx)
    const res = await run(ctx, baseBody({ payment, expectedTotal: CARD_TOTAL }))
    assert.equal(res.status, 422, JSON.stringify(payment))
    assert.equal(ctx.db.orders.size, 0)
  }
})

Deno.test('CPF, e-mail e endereço inválidos: 422', async () => {
  for (const patch of [{ customer: { ...customer, cpf: '111.111.111-11' } }, { customer: { ...customer, email: 'sem-arroba' } }, { address: { ...address, state: 'XX' } }, { address: { ...address, cep: '123' } }]) {
    const ctx = makeDeps()
    quoteFor(ctx)
    const res = await run(ctx, baseBody(patch))
    assert.equal(res.status, 422, JSON.stringify(patch))
  }
})

Deno.test('a personalização é limpa e limitada a 60 caracteres no pedido gravado', async () => {
  const ctx = makeDeps()
  quoteFor(ctx, { cart_key: 'prd-vaso:pla-azul:m:padrao:1' })
  const note = `<script>alert(1)</script>${'A'.repeat(100)}`
  const res = await run(ctx, baseBody({ items: [{ ...vase, note }] }))
  assert.equal(res.status, 201)
  const saved = ctx.db.only().items[0].note
  assert.ok(saved.length <= 60)
  assert.doesNotMatch(saved, /[<>]/)
})

Deno.test('produto removido do catálogo: 422', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const res = await run(ctx, baseBody({ items: [{ ...vase, productId: 'sumiu' }] }))
  assert.equal(res.status, 422)
})

Deno.test('PIX sem QR na resposta do Mercado Pago: 502', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  ctx.mp.next = (b) => ({ id: 4004, status: 'pending', transaction_amount: Number(b.transaction_amount) })
  const res = await run(ctx, baseBody())
  assert.equal(res.status, 502)
})

Deno.test('a resposta ao navegador não contém hash de token nem dados internos', async () => {
  const ctx = makeDeps()
  quoteFor(ctx)
  const text = await (await run(ctx, baseBody())).text()
  assert.doesNotMatch(text, /access_token_hash|APP_USR|service_role/)
})


