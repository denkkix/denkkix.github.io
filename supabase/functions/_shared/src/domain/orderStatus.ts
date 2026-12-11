// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import type { Order, OrderStatus } from './types.ts'

/** Etapas da produção, em ordem. */
export const FLOW_STATUS: OrderStatus[] = [
  'Aguardando Pagamento',
  'Na Fila de Impressão',
  'Imprimindo',
  'Acabamento',
  'Enviado',
]

/** Todos os estados possíveis. Cancelado fica fora do fluxo de produção. */
export const ORDER_STATUS: OrderStatus[] = [...FLOW_STATUS, 'Cancelado']

export const isPaid = (order: Order) => order.status !== 'Aguardando Pagamento' && order.status !== 'Cancelado'
export const isPendingPrint = (order: Order) =>
  order.status === 'Na Fila de Impressão' || order.status === 'Imprimindo'
