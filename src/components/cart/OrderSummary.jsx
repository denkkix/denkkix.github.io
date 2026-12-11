import { useStore } from '../../context/StoreContext'
import { formatBRL } from '../../utils/format'

export default function OrderSummary({ totals, shippingKnown = true }) {
  const { settings } = useStore()
  const free = totals.shipping === 0
  return (
    <dl className="space-y-1.5 text-sm">
      <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd className="spec">{formatBRL(totals.subtotal)}</dd></div>
      <div className="flex justify-between">
        <dt className="text-muted">Frete</dt>
        <dd className={free ? 'font-bold text-emerald-600 dark:text-emerald-400' : 'spec'}>
          {free ? 'Grátis' : shippingKnown ? formatBRL(totals.shipping) : 'Informe o CEP'}
        </dd>
      </div>
      {totals.discount > 0 && (
        <div className="flex justify-between text-emerald-600 dark:text-emerald-400">
          <dt>Desconto PIX ({settings.pixDiscountPercent}%)</dt><dd className="spec">-{formatBRL(totals.discount)}</dd>
        </div>
      )}
      <div className="flex justify-between border-t border-line pt-2 text-lg font-extrabold">
        <dt>{shippingKnown || free ? 'Total' : 'Total sem frete'}</dt>
        <dd className="spec" data-testid="summary-total">{formatBRL(shippingKnown || free ? totals.total : totals.subtotal - totals.discount)}</dd>
      </div>
    </dl>
  )
}
