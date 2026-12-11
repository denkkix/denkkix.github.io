import { scaledHours, scaledWeight } from './pricing'
import type { OrderItem, OrderPricing } from './types'

/** Cópia dos dados do catálogo: o pedido não muda se o catálogo for editado depois. */
export function toOrderItems(pricing: OrderPricing): OrderItem[] {
  return pricing.items.map(({ selection, product, filament, scale, finish, unit, total }) => ({
    productId: product.id,
    name: product.name,
    quantity: selection.quantity,
    unit,
    total,
    note: selection.note,
    filament: { name: filament.name, material: filament.material, hex: filament.hex },
    scale: { label: scale.label, percent: scale.percent },
    finish: { label: finish.label, infill: finish.infill },
    layerHeightMm: product.layerHeightMm,
    printHours: scaledHours(product, scale),
    weightGrams: scaledWeight(product, scale),
  }))
}
