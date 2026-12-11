// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import type { OrderStatus } from './types.ts'

export interface StatusDecision {
  /** Novo status do pedido, ou null para manter o atual. */
  to: OrderStatus | null
  /** Estados do pedido em que a mudança é permitida. */
  from: OrderStatus[]
  /** Situação que pede revisão do lojista. */
  review?: 'approved_on_cancelled' | 'refunded' | 'charged_back'
}

/**
 * Traduz o status do pagamento no Mercado Pago para o pedido. O status só
 * avança: um pedido já em produção nunca volta para "Aguardando Pagamento".
 */
export function decideOrderStatus(mpStatus: string, current: OrderStatus): StatusDecision {
  switch (mpStatus) {
    case 'approved':
      if (current === 'Cancelado') return { to: null, from: [], review: 'approved_on_cancelled' }
      return { to: 'Na Fila de Impressão', from: ['Aguardando Pagamento'] }
    case 'rejected':
    case 'cancelled':
    case 'expired':
      return { to: 'Cancelado', from: ['Aguardando Pagamento'] }
    case 'refunded':
      return { to: null, from: [], review: 'refunded' }
    case 'charged_back':
      return { to: null, from: [], review: 'charged_back' }
    default: // pending, in_process, authorized…
      return { to: null, from: [] }
  }
}
