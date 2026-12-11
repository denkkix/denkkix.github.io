import assert from './assert.ts'
import { buildParcel, cartKey } from '../src/domain/parcel.ts'
import { priceItems } from '../src/domain/pricing.ts'
import { decideOrderStatus } from '../src/domain/mpStatus.ts'
import { mergeSettings } from '../src/domain/settings.ts'
import { seedProducts } from '../src/data/seedProducts.ts'
import type { Product } from '../src/domain/types.ts'
import { vase } from './helpers.ts'

// Exemplo do checklist: peça de 120 g e 10×10×8 cm a 100%, folga 2 cm, tara 60 g.
const piece: Product = { ...seedProducts[0], id: 'peca', weightGrams: 120, dimensionsCm: { length: 10, width: 10, height: 8 } }

Deno.test('embalagem por escala bate com a tabela do checklist (100%, 125%, 150%)', () => {
  const settings = mergeSettings({})
  const catalog = { products: [piece], settings }
  const expected: Record<string, unknown> = {
    p: { length: 12, width: 12, height: 10, weight: 0.18 },
    m: { length: 15, width: 15, height: 12, weight: 0.25 },
    g: { length: 17, width: 17, height: 14, weight: 0.33 },
  }
  for (const scaleId of ['p', 'm', 'g']) {
    const pricing = priceItems([{ ...vase, productId: 'peca', scaleId }], catalog)
    assert.deepEqual(buildParcel(pricing.items, settings.shipping), expected[scaleId], scaleId)
  }
})

Deno.test('vários itens empilham na altura e usam a maior base', () => {
  const settings = mergeSettings({})
  const catalog = { products: [piece, seedProducts[2]], settings }
  const pricing = priceItems([{ ...vase, productId: 'peca', scaleId: 'p', quantity: 2 }, { ...vase, productId: 'prd-robo', scaleId: 'p' }], catalog)
  const parcel = buildParcel(pricing.items, settings.shipping)
  // base: max(10, 8)+2 = 12; altura: 8×2 + 14 + 2 = 32; peso: 60 + 120×2 + 120 = 420 g
  assert.deepEqual(parcel, { length: 12, width: 12, height: 32, weight: 0.42 })
})

Deno.test('chave do carrinho ignora a ordem e a observação, mas não a escala nem a quantidade', () => {
  const a = { ...vase }
  const b = { ...vase, productId: 'prd-robo', filamentId: 'pla-laranja' }
  assert.equal(cartKey([a, b]), cartKey([b, a]))
  assert.equal(cartKey([a]), cartKey([{ ...a, note: 'Ana' }]))
  assert.notEqual(cartKey([a]), cartKey([{ ...a, scaleId: 'g' }]))
  assert.notEqual(cartKey([a]), cartKey([{ ...a, quantity: 2 }]))
})

Deno.test('tabela de status do Mercado Pago', () => {
  const awaiting = 'Aguardando Pagamento'
  assert.deepEqual(decideOrderStatus('approved', awaiting), { to: 'Na Fila de Impressão', from: [awaiting] })
  assert.deepEqual(decideOrderStatus('pending', awaiting), { to: null, from: [] })
  assert.deepEqual(decideOrderStatus('in_process', awaiting), { to: null, from: [] })
  assert.equal(decideOrderStatus('expired', awaiting).to, 'Cancelado')
  assert.equal(decideOrderStatus('approved', 'Cancelado').review, 'approved_on_cancelled')
  assert.equal(decideOrderStatus('qualquer-coisa-nova', awaiting).to, null)
})

Deno.test('frete cotado entra no total e o frete grátis continua valendo', () => {
  const catalog = { products: seedProducts, settings: mergeSettings({}) }
  const one = priceItems([vase], catalog, 'card', 31.5)
  assert.equal(one.shipping, 31.5)
  assert.equal(one.total, 96.99)
  const many = priceItems([{ ...vase, quantity: 4 }], catalog, 'card', 31.5)
  assert.equal(many.shipping, 0)
})
