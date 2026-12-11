// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
/**
 * Embalagem do frete. Roda no navegador (estimativa) e na Edge Function
 * (valor final), sempre com a mesma regra de escala da ficha técnica.
 */
import { scaledWeight } from './pricing.ts'
import type { CartSelection, PricedItem, Settings } from './types.ts'

export interface Parcel {
  /** cm */
  length: number
  width: number
  height: number
  /** kg, arredondado para cima em 0,01 */
  weight: number
}

/**
 * Uma embalagem por pedido: as peças ficam empilhadas na altura e a caixa
 * acompanha a maior base. Medidas e peso crescem com a escala escolhida:
 * as medidas pelo fator linear (percentual/100) e o peso por `scaledWeight`.
 */
export function buildParcel(lines: PricedItem[], shipping: Settings['shipping']): Parcel {
  let weightG = shipping.boxTareG
  let length = 0
  let width = 0
  let height = 0
  for (const line of lines) {
    const k = line.scale.percent / 100
    const { dimensionsCm: d } = line.product
    weightG += scaledWeight(line.product, line.scale) * line.selection.quantity
    length = Math.max(length, d.length * k)
    width = Math.max(width, d.width * k)
    height += d.height * k * line.selection.quantity
  }
  const pad = shipping.paddingCm
  return {
    length: Math.ceil(length + pad),
    width: Math.ceil(width + pad),
    height: Math.ceil(height + pad),
    weight: Math.ceil(weightG / 10) / 100,
  }
}

/** Chave estável das escolhas do carrinho (ignora a observação, que não muda o frete). */
export function cartKey(selections: CartSelection[]): string {
  return selections
    .map((s) => [s.productId, s.filamentId, s.scaleId, s.finishId, s.quantity].join(':'))
    .sort()
    .join('|')
}
