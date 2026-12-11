import type { Order, QuoteInput } from '../domain/types'
import { formatBRL, onlyDigits } from './format'

export const whatsappLink = (phone: string, text: string) =>
  `https://wa.me/${onlyDigits(phone)}?text=${encodeURIComponent(text)}`

/** Resumo do pedido para a loja. Não inclui CPF nem dados de pagamento. */
export function orderMessage(order: Order, storeName: string): string {
  const lines = order.items.map((i) => {
    const note = i.note ? `\n   Personalização: ${i.note}` : ''
    return `${i.quantity}x ${i.name}\n   ${i.filament.name}, tamanho ${i.scale.label} (${i.scale.percent}%), preenchimento ${i.finish.infill}%${note}`
  })
  const method = order.payment.method === 'pix' ? 'PIX' : `Cartão em ${order.payment.installments}x`
  return [
    `Olá, ${storeName}! Fiz o pedido ${order.number}.`,
    '',
    ...lines,
    '',
    `Pagamento: ${method}`,
    `Total: ${formatBRL(order.totals.total)}`,
    `Entrega: ${order.address.city}/${order.address.state}`,
    `Nome: ${order.customer.name}`,
  ].join('\n')
}

export function quoteMessage(quote: QuoteInput, storeName: string): string {
  return [
    `Olá, ${storeName}! Quero um orçamento de peça sob medida.`,
    `Nome: ${quote.name}`,
    `Ideia: ${quote.idea}`,
    `Filamento: ${quote.filament}`,
    quote.size && `Tamanho aproximado: ${quote.size}`,
  ].filter(Boolean).join('\n')
}
