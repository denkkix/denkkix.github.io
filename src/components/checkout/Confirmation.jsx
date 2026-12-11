import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CircleAlert, CircleCheck, Clock, MessageCircle } from 'lucide-react'
import PixPending from './PixPending'
import OrderSummary from '../cart/OrderSummary'
import Swatch from '../ui/Swatch'
import { useStore } from '../../context/StoreContext'
import { supabaseEnabled } from '../../services/supabaseEnv'
import { orderMessage, whatsappLink } from '../../utils/whatsapp'
import { formatBRL, formatHours } from '../../utils/format'

function heading(status, remote) {
  if (!remote) return { Icon: CircleCheck, tone: 'text-emerald-500', title: 'Pedido confirmado' }
  if (status === 'Cancelado') return { Icon: CircleAlert, tone: 'text-red-500', title: 'Pedido cancelado' }
  if (status === 'Aguardando Pagamento') return { Icon: Clock, tone: 'text-secondary', title: 'Pedido criado' }
  return { Icon: CircleCheck, tone: 'text-emerald-500', title: 'Pagamento confirmado' }
}

export default function Confirmation({ order: placed }) {
  const { settings } = useStore()
  // No modo Supabase o status muda sozinho quando o webhook confirma o PIX.
  const [status, setStatus] = useState(placed.status)
  const order = { ...placed, status }
  const { customer, address, payment } = order
  const { Icon, tone, title } = heading(status, supabaseEnabled)

  return (
    <div className="tab-in mx-auto max-w-xl">
      <div className="text-center">
        <Icon className={`mx-auto size-14 ${tone}`} />
        <h1 className="mt-3 text-3xl font-extrabold">{title}</h1>
        <p className="mt-2 text-muted">Guarde o código do seu pedido:</p>
        <p className="spec mt-2 inline-block rounded-xl border border-line-strong bg-surface-2 px-5 py-2 text-3xl font-bold text-accent" data-testid="order-number">{order.number}</p>
        <p className="mt-2 text-sm text-muted">Status: {order.status}</p>
      </div>

      {placed.pix && status === 'Aguardando Pagamento' && <PixPending order={order} onStatus={setStatus} />}

      <div className="panel mt-6 space-y-5 p-5">
        <section>
          <h2 className="mb-2 font-bold">Itens</h2>
          <ul className="divide-y divide-line">
            {order.items.map((item, index) => (
              <li key={index} className="flex justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{item.quantity}x {item.name}</p>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><Swatch filament={item.filament} className="size-3" />{item.filament.name}</p>
                  <p className="spec text-xs text-muted">{item.scale.label} {item.scale.percent}%, infill {item.finish.infill}%, ~{formatHours(item.printHours)}</p>
                  {item.note && <p className="break-words text-xs italic text-muted">“{item.note}”</p>}
                </div>
                <p className="spec shrink-0">{formatBRL(item.total)}</p>
              </li>
            ))}
          </ul>
        </section>
        <section className="grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <h2 className="mb-1 font-bold">Entrega</h2>
            <p>{customer.name}</p>
            <p className="text-muted">{address.street}, {address.number}{address.complement && `, ${address.complement}`}</p>
            <p className="text-muted">{address.district}, {address.city}/{address.state}, {address.cep}</p>
            {order.delivery && <p className="text-muted">Previsão: cerca de {order.delivery.days} dias úteis</p>}
          </div>
          <div>
            <h2 className="mb-1 font-bold">Pagamento</h2>
            <p className="text-muted">
              {payment.method === 'pix'
                ? supabaseEnabled
                  ? status === 'Aguardando Pagamento' ? 'PIX, aguardando o pagamento' : status === 'Cancelado' ? 'PIX não pago' : 'PIX confirmado'
                  : 'PIX (simulado), aguardando confirmação'
                : supabaseEnabled
                  ? `Cartão de crédito${status === 'Aguardando Pagamento' ? ' em análise' : ''}, ${payment.installments}x de ${formatBRL(order.totals.total / payment.installments)}`
                  : `Cartão de crédito aprovado (simulado), ${payment.installments}x de ${formatBRL(order.totals.total / payment.installments)}`}
            </p>
            {order.shipping && <p className="mt-1 text-muted">Entrega: {order.shipping.service}{order.shipping.company && ` (${order.shipping.company})`}{order.shipping.source === 'fallback' && ', valor estimado'}</p>}
            <p className="mt-1 text-muted">Contato: {customer.email}</p>
          </div>
        </section>
        <OrderSummary totals={order.totals} />
      </div>

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <a className="btn btn-secondary flex-1" href={whatsappLink(settings.whatsapp, orderMessage(order, settings.name))} target="_blank" rel="noreferrer">
          <MessageCircle className="size-4" /> Enviar para o WhatsApp
        </a>
        <Link to="/" className="btn btn-ghost flex-1">Voltar à loja</Link>
      </div>
    </div>
  )
}
