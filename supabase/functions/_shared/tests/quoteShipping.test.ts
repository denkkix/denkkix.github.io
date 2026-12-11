import assert from './assert.ts'
import { handleQuoteShipping } from '../handlers/quoteShipping.ts'
import { meError, post, makeDeps, vase, SITE } from './helpers.ts'

const body = (items = [vase], cep = '30140-071') => ({ cep, items })

Deno.test('devolve as opções do Melhor Envio, da mais barata para a mais cara, com taxa de manuseio', async () => {
  const { deps } = makeDeps()
  deps.env.handlingFee = 2
  const res = await handleQuoteShipping(post('quote-shipping', body()), deps)
  const data = await res.json()
  assert.equal(res.status, 200)
  assert.equal(data.source, 'melhor_envio')
  assert.deepEqual(data.options.map((o: { name: string; price: number }) => [o.name, o.price]), [['PAC', 26.9], ['SEDEX', 44.5]])
  assert.ok(data.quoteId)
})

Deno.test('monta a embalagem pela escala e envia unidades corretas (cm e kg)', async () => {
  for (const [scaleId, expected] of [
    ['p', { length: 14, width: 14, height: 16, weight: 0.2 }],
    ['m', { length: 17, width: 17, height: 20, weight: 0.28 }],
    ['g', { length: 20, width: 20, height: 23, weight: 0.38 }],
  ] as const) {
    const { deps, me } = makeDeps()
    await handleQuoteShipping(post('quote-shipping', body([{ ...vase, scaleId }])), deps)
    // vaso: 12×12×14 cm, 140 g; folga 2 cm; tara 60 g; peso escala = 140 × (percentual/100)²
    assert.deepEqual(me.calls[0].parcel, expected, `escala ${scaleId}`)
    assert.equal(me.calls[0].fromCep, '01001000')
    assert.equal(me.calls[0].toCep, '30140071')
  }
})

Deno.test('o valor declarado é o subtotal calculado no servidor, não o do cliente', async () => {
  const { deps, me } = makeDeps()
  const items = [{ ...vase, price: 0.01, unit: 0.01 }]
  await handleQuoteShipping(post('quote-shipping', { cep: '30140071', items }), deps)
  assert.equal(me.calls[0].insuranceValue, 65.49)
})

Deno.test('token inválido do Melhor Envio: usa o frete estimado e não vaza detalhes', async () => {
  const { deps, me, logs } = makeDeps()
  me.responses = [meError('auth', 401)]
  const data = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  assert.equal(data.source, 'fallback')
  assert.equal(data.options.length, 1)
  assert.equal(data.options[0].price, 19.9)
  assert.match(logs.join(' '), /auth 401/)
  assert.ok(!JSON.stringify(data).includes('Bearer'))
})

Deno.test('tempo esgotado, erro 5xx e falha de rede caem no frete estimado', async () => {
  for (const kind of ['timeout', 'server', 'network'] as const) {
    const { deps, me } = makeDeps()
    me.responses = [meError(kind)]
    const data = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
    assert.equal(data.source, 'fallback', kind)
  }
})

Deno.test('limite de requisições: tenta de novo uma vez e usa o resultado', async () => {
  const { deps, me } = makeDeps()
  me.responses = [meError('rate_limit', 429)]
  const data = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  assert.equal(me.calls.length, 2)
  assert.equal(data.source, 'melhor_envio')
})

Deno.test('limite de requisições persistente cai no frete estimado', async () => {
  const { deps, me } = makeDeps()
  me.responses = [meError('rate_limit', 429), meError('rate_limit', 429)]
  const data = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  assert.equal(data.source, 'fallback')
})

Deno.test('CEP malformado devolve 422 sem chamar a API', async () => {
  for (const cep of ['123', '', 'abcdefgh', '1234567890']) {
    const { deps, me } = makeDeps()
    const res = await handleQuoteShipping(post('quote-shipping', body([vase], cep)), deps)
    assert.equal(res.status, 422, cep)
    assert.equal((await res.json()).code, 'cep_invalido')
    assert.equal(me.calls.length, 0)
  }
})

Deno.test('422 do Melhor Envio por CEP vira "confira o CEP"; por outro motivo usa o frete estimado', async () => {
  let ctx = makeDeps()
  ctx.me.responses = [meError('invalid', 422, '{"errors":{"to.postal_code":["O campo to.postal_code é inválido"]}}')]
  let res = await handleQuoteShipping(post('quote-shipping', body()), ctx.deps)
  assert.equal(res.status, 422)

  ctx = makeDeps()
  ctx.me.responses = [meError('invalid', 422, '{"errors":{"products.0.weight":["inválido"]}}')]
  res = await handleQuoteShipping(post('quote-shipping', body()), ctx.deps)
  assert.equal(res.status, 200)
  assert.equal((await res.json()).source, 'fallback')
})

Deno.test('todas as opções com erro: lista vazia, sem inventar frete', async () => {
  const { deps, me } = makeDeps()
  me.responses = [[{ id: '1', name: 'PAC', company: 'Correios', price: 0, deliveryDays: 0, error: 'Serviço indisponível' }]]
  const data = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  assert.equal(data.source, 'melhor_envio')
  assert.deepEqual(data.options, [])
})

Deno.test('mesma cotação não chama a API duas vezes', async () => {
  const { deps, me } = makeDeps()
  const a = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  const b = await (await handleQuoteShipping(post('quote-shipping', body()), deps)).json()
  assert.equal(me.calls.length, 1)
  assert.equal(a.quoteId, b.quoteId)
})

Deno.test('produto inexistente ou quantidade inválida: 422', async () => {
  for (const item of [{ ...vase, productId: 'nao-existe' }, { ...vase, quantity: -1 }, { ...vase, quantity: 1.5 }, { ...vase, quantity: 100 }]) {
    const { deps } = makeDeps()
    const res = await handleQuoteShipping(post('quote-shipping', body([item])), deps)
    assert.equal(res.status, 422, JSON.stringify(item))
  }
})

Deno.test('CORS: só a origem da loja é ecoada; outras recebem a origem permitida', async () => {
  const { deps } = makeDeps()
  const ok = await handleQuoteShipping(post('quote-shipping', body()), deps)
  assert.equal(ok.headers.get('access-control-allow-origin'), SITE)
  const evil = await handleQuoteShipping(post('quote-shipping', body(), { origin: 'https://evil.test' }), deps)
  assert.equal(evil.headers.get('access-control-allow-origin'), SITE)
  const preflight = await handleQuoteShipping(new Request('https://x/f', { method: 'OPTIONS', headers: { origin: SITE } }), deps)
  assert.equal(preflight.status, 200)
  assert.notEqual(preflight.headers.get('access-control-allow-origin'), '*')
})

Deno.test('o corpo da requisição acima do limite é recusado', async () => {
  const { deps } = makeDeps()
  const res = await handleQuoteShipping(post('quote-shipping', { cep: '30140071', items: [vase], lixo: 'x'.repeat(40_000) }), deps)
  assert.equal(res.status, 413)
})
