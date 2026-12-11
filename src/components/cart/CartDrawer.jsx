import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ShoppingCart, Trash2, Truck } from 'lucide-react'
import { Drawer } from '../ui/Overlay'
import Swatch from '../ui/Swatch'
import QuantityStepper from '../ui/QuantityStepper'
import ProductImage from '../store/ProductImage'
import OrderSummary from './OrderSummary'
import ShippingOptions from './ShippingOptions'
import { useCart } from '../../context/CartContext'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { totalsFor } from '../../domain/pricing'
import { estimateDelivery } from '../../domain/shipping'
import { supabaseEnabled } from '../../services/supabaseEnv'
import { formatBRL, maskCEP } from '../../utils/format'

export default function CartDrawer() {
  const { open } = useCart()
  return open ? <CartContent /> : null
}

function FreeShippingBar({ subtotal, freeAbove }) {
  const missing = freeAbove - subtotal
  const progress = Math.min(100, Math.round((subtotal / freeAbove) * 100))
  return (
    <div className="mb-4 rounded-xl border border-line bg-surface-2 p-3 text-sm">
      <p className="font-semibold">
        {missing > 0 ? <>Faltam <span className="spec">{formatBRL(missing)}</span> para o frete grátis.</> : 'Você ganhou frete grátis.'}
      </p>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Progresso para frete grátis" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}>
        <div
          className={`h-full rounded-full transition-all duration-500 ${missing > 0 ? 'bg-secondary' : 'bg-emerald-500'}`}
          style={{ width: `${progress}%`, backgroundImage: 'repeating-linear-gradient(90deg, transparent 0 5px, rgb(0 0 0 / 0.18) 5px 6px)' }}
        />
      </div>
    </div>
  )
}

function CartContent() {
  const {
    lines, availableLines, subtotal, printHours, setQuantity, removeItem, setOpen, cep, setCep,
    shipping, shippingOption, quotedShipping, requestShipping, selectShipping,
  } = useCart()
  const { settings } = useStore()
  const toast = useToast()
  const navigate = useNavigate()
  const [draft, setDraft] = useState(cep)
  const [cepError, setCepError] = useState('')
  const base = estimateDelivery(cep, printHours)
  const delivery = base && shippingOption ? { ...base, days: Math.max(1, Math.ceil(printHours / 16)) + shippingOption.deliveryDays } : base
  const totals = totalsFor(subtotal, settings, undefined, quotedShipping)
  const { freeAbove } = settings.shipping
  const free = freeAbove > 0 && subtotal >= freeAbove
  // No modo Supabase o frete só é conhecido depois da cotação (ou se já for grátis).
  const shippingKnown = supabaseEnabled ? free || Boolean(shippingOption) : Boolean(delivery)
  const blocked = lines.length !== availableLines.length

  const calculate = (event) => {
    event.preventDefault()
    if (!estimateDelivery(draft)) {
      setCepError('Digite os 8 dígitos do CEP.')
      return
    }
    setCepError('')
    setCep(draft)
    requestShipping(draft)
  }

  const goTo = (path) => {
    setOpen(false)
    navigate(path)
  }

  if (!lines.length) {
    return (
      <Drawer title="Seu carrinho" onClose={() => setOpen(false)}>
        <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
          <ShoppingCart className="size-10 text-muted" />
          <p className="font-bold">Seu carrinho está vazio</p>
          <p className="text-sm text-muted">Escolha uma peça e personalize a cor e o tamanho.</p>
          <button type="button" className="btn btn-primary" onClick={() => goTo('/')}>Ver produtos</button>
        </div>
      </Drawer>
    )
  }

  return (
    <Drawer
      title="Seu carrinho"
      onClose={() => setOpen(false)}
      footer={
        <div className="space-y-3">
          <OrderSummary totals={totals} shippingKnown={shippingKnown} />
          {blocked && <p className="text-xs font-semibold text-red-600 dark:text-red-400">Remova os itens indisponíveis para continuar.</p>}
          <button type="button" className="btn btn-primary w-full" disabled={blocked || !availableLines.length} onClick={() => goTo('/checkout')}>
            Finalizar compra
          </button>
        </div>
      }
    >
      {freeAbove > 0 && <FreeShippingBar subtotal={subtotal} freeAbove={freeAbove} />}

      <ul className="divide-y divide-line">
        {lines.map((line) => (
          <li key={line.key} className="tab-in flex gap-3 py-4 first:pt-0">
            <ProductImage src={line.product.images[0]} alt={line.product.name} filament={line.filament} className="size-20 shrink-0 rounded-xl border border-line" />
            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-bold leading-snug">{line.product.name}</p>
                <button type="button" className="icon-btn !size-8" aria-label={`Remover ${line.product.name}`} onClick={() => { removeItem(line.key); toast('Item removido do carrinho') }}>
                  <Trash2 className="size-4" />
                </button>
              </div>
              {line.available ? (
                <>
                  <p className="flex items-center gap-1.5 text-xs text-muted"><Swatch filament={line.filament} className="size-3" />{line.filament.name}</p>
                  <p className="spec mt-0.5 text-xs text-muted">{line.scale.label} {line.scale.percent}%, infill {line.finish.infill}%</p>
                </>
              ) : (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">Essa combinação não está mais disponível.</p>
              )}
              {line.note && <p className="mt-0.5 break-words text-xs italic text-muted">“{line.note}”</p>}
              <div className="mt-2 flex items-center justify-between">
                <QuantityStepper value={line.quantity} onChange={(q) => setQuantity(line.key, q)} label={`Quantidade de ${line.product.name}`} />
                {line.available && <p className="spec text-sm font-bold">{formatBRL(line.total)}</p>}
              </div>
            </div>
          </li>
        ))}
      </ul>

      <form onSubmit={calculate} className="border-t border-line pt-4" noValidate>
        <label htmlFor="cart-cep" className="mb-1.5 flex items-center gap-2 text-sm font-bold">
          <Truck className="size-4" /> Calcular entrega
        </label>
        <div className="flex gap-2">
          <input id="cart-cep" className="input spec" inputMode="numeric" placeholder="00000-000" value={draft} onChange={(e) => setDraft(maskCEP(e.target.value))} />
          <button type="submit" className="btn btn-ghost" disabled={shipping.loading}>{shipping.loading ? 'Calculando…' : 'Calcular'}</button>
        </div>
        {cepError && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{cepError}</p>}
        {supabaseEnabled && shipping.error && <p className="mt-2 text-xs text-red-600 dark:text-red-400" role="alert">{shipping.error}</p>}
        {supabaseEnabled && (
          <div className="mt-3">
            <ShippingOptions result={shipping.result} selectedId={shipping.selectedId} onSelect={selectShipping} free={free} productionDays={Math.max(1, Math.ceil(printHours / 16))} />
          </div>
        )}
        {!supabaseEnabled && delivery && (
          <p className="mt-2 text-sm text-muted">
            {delivery.region}: {totals.shipping === 0 ? 'frete grátis' : formatBRL(totals.shipping)}, chega em cerca de {delivery.days} dias úteis.
          </p>
        )}
      </form>
    </Drawer>
  )
}
