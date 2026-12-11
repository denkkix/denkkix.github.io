// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
/** Conversão entre os objetos da loja e as linhas das tabelas do Supabase. */
import type { Address, Customer, Delivery, Order, OrderItem, OrderPayment, OrderShipping, OrderStatus, Product } from './types.ts'

export interface ProductRow {
  id: string
  name: string
  description: string
  category: string
  base_price: number | string
  print_hours: number | string
  weight_grams: number | string
  length_cm: number | string
  width_cm: number | string
  height_cm: number | string
  layer_height_mm: number | string
  images: string[]
  filament_ids: string[] | null
  default_filament_id: string
  scales: Product['scales']
  customizable: boolean
  created_at: string
}

export interface OrderRow {
  id: string
  code: string
  status: OrderStatus
  customer: Customer
  address: Address
  items: OrderItem[]
  subtotal: number | string
  shipping: number | string
  discount: number | string
  total: number | string
  payment: OrderPayment
  delivery: Delivery | null
  shipping_info: OrderShipping | null
  created_at: string
}

const n = (value: number | string): number => Number(value)

export const rowToProduct = (r: ProductRow): Product => ({
  id: r.id,
  name: r.name,
  description: r.description,
  category: r.category,
  basePrice: n(r.base_price),
  printHours: n(r.print_hours),
  weightGrams: n(r.weight_grams),
  dimensionsCm: { length: n(r.length_cm), width: n(r.width_cm), height: n(r.height_cm) },
  layerHeightMm: n(r.layer_height_mm),
  images: r.images ?? [],
  filamentIds: r.filament_ids,
  defaultFilamentId: r.default_filament_id,
  scales: r.scales ?? [],
  customizable: r.customizable,
  createdAt: r.created_at,
})

export const productToRow = (p: Product): ProductRow => ({
  id: p.id,
  name: p.name,
  description: p.description,
  category: p.category,
  base_price: p.basePrice,
  print_hours: p.printHours,
  weight_grams: p.weightGrams,
  length_cm: p.dimensionsCm.length,
  width_cm: p.dimensionsCm.width,
  height_cm: p.dimensionsCm.height,
  layer_height_mm: p.layerHeightMm,
  images: p.images,
  filament_ids: p.filamentIds,
  default_filament_id: p.defaultFilamentId,
  scales: p.scales,
  customizable: p.customizable,
  created_at: p.createdAt,
})

export const rowToOrder = (r: OrderRow): Order => ({
  id: r.id,
  number: r.code,
  createdAt: r.created_at,
  status: r.status,
  customer: r.customer,
  address: r.address,
  items: r.items,
  totals: { subtotal: n(r.subtotal), shipping: n(r.shipping), discount: n(r.discount), total: n(r.total) },
  payment: r.payment,
  delivery: r.delivery,
  ...(r.shipping_info ? { shipping: r.shipping_info } : {}),
})
