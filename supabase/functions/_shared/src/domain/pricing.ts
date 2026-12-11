// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
/**
 * Regras de preço, sem efeitos colaterais. As mesmas funções podem rodar
 * em uma Edge Function do Supabase.
 */
import type {
  CartSelection, Catalog, Filament, Finish, OrderPricing, PaymentMethod,
  PricedItem, PriceStep, Product, Scale, Settings, Totals,
} from './types.ts'

export const MAX_QUANTITY = 99

export const round2 = (n: number): number => Math.round((n + Number.EPSILON) * 100) / 100

/** (base × filamento × (1 + acréscimo do tamanho)) + adicional do preenchimento */
export function unitPrice(product: Product, filament: Filament, scale: Scale, finish: Finish): number {
  return round2(product.basePrice * filament.multiplier * (1 + scale.surchargePercent / 100) + finish.extra)
}

/** Mesma conta, em parcelas que somam exatamente o preço unitário. */
export function priceBreakdown(product: Product, filament: Filament, scale: Scale, finish: Finish): PriceStep[] {
  const base = round2(product.basePrice)
  const colored = round2(product.basePrice * filament.multiplier)
  const scaled = round2(product.basePrice * filament.multiplier * (1 + scale.surchargePercent / 100))
  return [
    { label: 'Preço base', amount: base },
    { label: `${filament.name} (${filament.multiplier.toLocaleString('pt-BR')}×)`, amount: round2(colored - base) },
    { label: `Tamanho ${scale.label} (+${scale.surchargePercent}%)`, amount: round2(scaled - colored) },
    { label: `Preenchimento ${finish.infill}%`, amount: finish.extra },
  ]
}

export function availableFilaments(product: Product, filaments: Filament[]): Filament[] {
  return filaments.filter((f) => f.inStock && (!product.filamentIds || product.filamentIds.includes(f.id)))
}

export function defaultSelection(product: Product, settings: Settings, filamentId?: string) {
  const options = availableFilaments(product, settings.filaments)
  const filament =
    options.find((f) => f.id === filamentId) ??
    options.find((f) => f.id === product.defaultFilamentId) ??
    options[0] ??
    null
  return { filament, scale: product.scales[0], finish: settings.finishes[0] }
}

export const scaledHours = (product: Product, scale: Scale): number =>
  product.printHours * (scale.percent / 100) ** 2

export const scaledWeight = (product: Product, scale: Scale): number =>
  Math.round(product.weightGrams * (scale.percent / 100) ** 2)

/** Cruza uma escolha com o catálogo oficial. null = item inválido ou indisponível. */
export function priceSelection(selection: CartSelection, { products, settings }: Catalog): PricedItem | null {
  const product = products.find((p) => p.id === selection.productId)
  if (!product) return null
  const filament = availableFilaments(product, settings.filaments).find((f) => f.id === selection.filamentId)
  const scale = product.scales.find((s) => s.id === selection.scaleId)
  const finish = settings.finishes.find((f) => f.id === selection.finishId)
  const { quantity } = selection
  if (!filament || !scale || !finish) return null
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) return null
  const unit = unitPrice(product, filament, scale, finish)
  return { selection, product, filament, scale, finish, unit, total: round2(unit * quantity) }
}

/** `quoted` é o valor cotado na transportadora; sem ele vale o frete fixo. */
export function shippingFee(subtotal: number, shipping: Settings['shipping'], quoted?: number | null): number {
  if (subtotal <= 0) return 0
  if (shipping.freeAbove > 0 && subtotal >= shipping.freeAbove) return 0
  return quoted == null ? shipping.flatFee : round2(quoted)
}

/** O desconto do PIX incide sobre os produtos, não sobre o frete. */
export function totalsFor(
  subtotal: number,
  settings: Settings,
  method?: PaymentMethod,
  quotedShipping?: number | null,
): Totals {
  const shipping = shippingFee(subtotal, settings.shipping, quotedShipping)
  const discount = method === 'pix' ? round2(subtotal * (settings.pixDiscountPercent / 100)) : 0
  return { subtotal, shipping, discount, total: round2(subtotal + shipping - discount) }
}

export function priceItems(
  selections: CartSelection[],
  catalog: Catalog,
  method?: PaymentMethod,
  quotedShipping?: number | null,
): OrderPricing {
  if (!selections.length) throw new Error('O carrinho está vazio.')
  const items = selections.map((selection) => {
    const item = priceSelection(selection, catalog)
    if (!item) throw new Error('Há um item indisponível ou com quantidade inválida no carrinho.')
    return item
  })
  const subtotal = round2(items.reduce((sum, i) => sum + i.total, 0))
  return {
    items,
    printHours: items.reduce((sum, i) => sum + scaledHours(i.product, i.scale) * i.selection.quantity, 0),
    ...totalsFor(subtotal, catalog.settings, method, quotedShipping),
  }
}
