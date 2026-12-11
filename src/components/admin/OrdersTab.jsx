import { useState } from 'react'
import { MessageCircle, Trash2 } from 'lucide-react'
import Swatch from '../ui/Swatch'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { ORDER_STATUS } from '../../domain/orderStatus'
import { formatBRL, formatDateTime, formatHours, formatLayer, onlyDigits } from '../../utils/format'
import { whatsappLink } from '../../utils/whatsapp'

export default function OrdersTab() {
  const { orders, quotes, updateOrderStatus, deleteQuote, settings } = useStore()
  const toast = useToast()
  const [filter, setFilter] = useState('')
  const visible = filter ? orders.filter((o) => o.status === filter) : orders

  const changeStatus = async (order, status) => {
    try {
      await updateOrderStatus(order.id, status)
      toast(`${order.number} agora está em “${status}”`)
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  const customerLink = (phone, text) => whatsappLink(`55${onlyDigits(phone)}`, text)

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-extrabold">Pedidos <span className="spec">({visible.length})</span></h1>
          <select className="input !w-auto" aria-label="Filtrar por status" value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="">Todos os status</option>
            {ORDER_STATUS.map((s) => <option key={s}>{s}</option>)}
          </select>
        </div>

        {!visible.length && <p className="panel p-8 text-center text-muted">{filter ? 'Nenhum pedido com esse status.' : 'Os pedidos feitos no checkout aparecem aqui.'}</p>}

        <ul className="space-y-3">
          {visible.map((order) => (
            <li key={order.id} className="panel p-4" data-testid="admin-order">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="spec text-lg font-bold">{order.number}</p>
                  <p className="text-sm text-muted">
                    {formatDateTime(order.createdAt)}, <span className="spec">{formatBRL(order.totals.total)}</span> no {order.payment.method === 'pix' ? 'PIX' : `cartão (${order.payment.installments}x)`}
                  </p>
                </div>
                <label className="text-sm font-semibold">
                  <span className="sr-only">Status do pedido {order.number}</span>
                  <select className="input !w-auto font-semibold" value={order.status} onChange={(e) => changeStatus(order, e.target.value)}>
                    {ORDER_STATUS.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
              </div>

              <ul className="mt-3 space-y-2">
                {order.items.map((item, index) => (
                  <li key={index} className="rounded-xl border border-line bg-surface-2 p-3 text-sm">
                    <p className="font-bold">{item.quantity}x {item.name}</p>
                    <dl className="mt-1.5 grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-4">
                      <div>
                        <dt className="text-xs text-muted">Filamento</dt>
                        <dd className="flex items-center gap-1.5"><Swatch filament={{ hex: item.filament.hex, finish: 'fosco' }} className="size-3" />{item.filament.name}</dd>
                      </div>
                      <div><dt className="text-xs text-muted">Escala</dt><dd className="spec">{item.scale.label} ({item.scale.percent}%)</dd></div>
                      <div><dt className="text-xs text-muted">Preenchimento</dt><dd className="spec">{item.finish.label}, {item.finish.infill}%</dd></div>
                      <div><dt className="text-xs text-muted">Camada</dt><dd className="spec">{formatLayer(item.layerHeightMm)}</dd></div>
                      <div><dt className="text-xs text-muted">Tempo estimado</dt><dd className="spec">{formatHours(item.printHours * item.quantity)}</dd></div>
                      <div><dt className="text-xs text-muted">Peso estimado</dt><dd className="spec">{item.weightGrams * item.quantity} g</dd></div>
                    </dl>
                    {item.note && <p className="mt-2 break-words border-l-4 border-secondary pl-2"><strong>Personalização:</strong> {item.note}</p>}
                  </li>
                ))}
              </ul>

              <details className="mt-3 text-sm">
                <summary className="font-semibold">Cliente e entrega</summary>
                <div className="mt-2 grid gap-3 text-muted sm:grid-cols-2">
                  <p>{order.customer.name}<br />{order.customer.email}<br />CPF {order.customer.cpf}<br />{order.customer.phone}</p>
                  <p>{order.address.street}, {order.address.number} {order.address.complement}<br />{order.address.district}<br />{order.address.city}/{order.address.state}<br />CEP {order.address.cep}</p>
                  {order.shipping && (
                    <p className="sm:col-span-2">
                      <strong className="text-ink">Frete:</strong> {order.shipping.service}{order.shipping.company && ` (${order.shipping.company})`}, {formatBRL(order.totals.shipping)}
                      {order.shipping.source === 'fallback' && ' · valor estimado (cotação indisponível), confira o frete real antes de postar'}
                    </p>
                  )}
                </div>
                <a className="btn btn-ghost mt-3" target="_blank" rel="noreferrer" href={customerLink(order.customer.phone, `Olá, ${order.customer.name.split(' ')[0]}! Seu pedido ${order.number} na ${settings.name} está em: ${order.status}.`)}>
                  <MessageCircle className="size-4" /> Avisar cliente
                </a>
              </details>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-xl font-extrabold">Encomendas sob medida <span className="spec">({quotes.length})</span></h2>
        {!quotes.length && <p className="panel p-6 text-center text-sm text-muted">Os pedidos de orçamento enviados pela loja aparecem aqui.</p>}
        <ul className="space-y-3">
          {quotes.map((q) => (
            <li key={q.id} className="panel p-4 text-sm">
              <p className="font-bold">{q.name} <span className="font-normal text-muted">em {formatDateTime(q.createdAt)}</span></p>
              <p className="mt-1 whitespace-pre-wrap break-words">{q.idea}</p>
              <p className="mt-1 text-muted">Filamento: {q.filament}{q.size && `. Tamanho: ${q.size}`}</p>
              <div className="mt-3 flex gap-2">
                <a className="btn btn-ghost" target="_blank" rel="noreferrer" href={customerLink(q.phone, `Olá, ${q.name}! Recebemos sua ideia na ${settings.name}.`)}>
                  <MessageCircle className="size-4" /> Responder
                </a>
                <button type="button" className="btn btn-ghost" onClick={() => deleteQuote(q.id).then(() => toast('Encomenda arquivada'))}>
                  <Trash2 className="size-4" /> Arquivar
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
