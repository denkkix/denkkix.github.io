import { Banknote, Package, Printer, Receipt, ShoppingBag } from 'lucide-react'
import { useStore } from '../../context/StoreContext'
import { ORDER_STATUS, isPaid, isPendingPrint } from '../../domain/orderStatus'
import { formatBRL, formatDateTime, formatHours } from '../../utils/format'

export default function Dashboard({ onNavigate }) {
  const { orders, products, quotes } = useStore()
  const paid = orders.filter(isPaid)
  const pending = orders.filter(isPendingPrint)
  const revenue = paid.reduce((sum, o) => sum + o.totals.total, 0)
  const awaiting = orders.filter((o) => !isPaid(o)).reduce((sum, o) => sum + o.totals.total, 0)
  const averageTicket = paid.length ? revenue / paid.length : 0
  const queueHours = pending.reduce((sum, o) => sum + o.items.reduce((s, i) => s + i.printHours * i.quantity, 0), 0)

  const stats = [
    { id: 'sales', label: 'Total de vendas', value: paid.length, detail: 'pedidos pagos', Icon: ShoppingBag },
    { id: 'queue', label: 'Pendentes de impressão', value: pending.length, detail: `${formatHours(queueHours)} de máquina`, Icon: Printer },
    { id: 'products', label: 'Produtos cadastrados', value: products.length, detail: `${quotes.length} orçamentos pedidos`, Icon: Package },
    { id: 'revenue', label: 'Faturamento total', value: formatBRL(revenue), detail: `${formatBRL(awaiting)} aguardando pagamento`, Icon: Banknote },
    { id: 'ticket', label: 'Ticket médio', value: formatBRL(averageTicket), detail: paid.length ? 'por pedido pago' : 'sem vendas ainda', Icon: Receipt },
  ]

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Resumo</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        {stats.map(({ id, label, value, detail, Icon }) => (
          <div key={id} className="panel p-4" data-testid={`stat-${id}`}>
            <p className="flex items-start justify-between gap-2 text-sm font-semibold text-muted">{label} <Icon className="size-5 shrink-0 text-accent" /></p>
            <p className="spec mt-2 text-2xl font-bold">{value}</p>
            <p className="mt-1 text-xs text-muted">{detail}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel p-5">
          <h2 className="mb-4 font-bold">Pedidos por status</h2>
          <ul className="space-y-3">
            {ORDER_STATUS.map((status) => {
              const count = orders.filter((o) => o.status === status).length
              return (
                <li key={status} className="text-sm">
                  <div className="flex justify-between"><span>{status}</span><strong className="spec">{count}</strong></div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${orders.length ? (count / orders.length) * 100 : 0}%` }} />
                  </div>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="panel p-5">
          <h2 className="mb-3 font-bold">Últimos pedidos</h2>
          {orders.length ? (
            <>
              <ul className="divide-y divide-line">
                {orders.slice(0, 5).map((o) => (
                  <li key={o.id} className="flex justify-between gap-3 py-2.5 text-sm">
                    <span className="min-w-0">
                      <strong className="spec">{o.number}</strong> {o.customer.name}
                      <span className="block text-xs text-muted">{formatDateTime(o.createdAt)}, {o.status}</span>
                    </span>
                    <span className="spec shrink-0 font-semibold">{formatBRL(o.totals.total)}</span>
                  </li>
                ))}
              </ul>
              <button type="button" className="btn btn-ghost mt-3 w-full" onClick={() => onNavigate('pedidos')}>Ver todos os pedidos</button>
            </>
          ) : (
            <p className="text-sm text-muted">Nenhum pedido ainda. Faça uma compra de teste na loja para vê-la aqui.</p>
          )}
        </section>
      </div>
    </div>
  )
}
