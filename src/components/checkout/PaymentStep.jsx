import { useEffect, useState } from 'react'
import { CreditCard, LoaderCircle, QrCode } from 'lucide-react'
import PixPayment, { useCountdown } from './PixPayment'
import CardForm from './CardForm'
import { useStore } from '../../context/StoreContext'
import { formatBRL } from '../../utils/format'
import { createPixCharge, validateCard } from '../../services/paymentGateway'
import { supabaseEnabled } from '../../services/supabaseEnv'

const EMPTY_CARD = { number: '', holder: '', expiry: '', cvv: '', installments: 1 }

export default function PaymentStep({ method, onMethod, totals, pixTotal, onBack, onPix, onCard, busy }) {
  const { settings } = useStore()
  // Dados do cartão vivem só neste componente e somem com ele.
  const [card, setCard] = useState(EMPTY_CARD)
  const [errors, setErrors] = useState({})
  // Modo Supabase: o QR Code real só existe depois do pedido criado (tela de confirmação).
  const newCharge = () => (supabaseEnabled ? null : createPixCharge(pixTotal, settings.pixExpirationMinutes))
  const [charge, setCharge] = useState(newCharge)
  const seconds = useCountdown(charge?.expiresAt ?? 0)

  useEffect(() => {
    if (charge && charge.amount !== pixTotal) setCharge(newCharge())
  }, [pixTotal])

  const submit = async (event) => {
    event.preventDefault()
    if (method === 'pix') {
      if (!charge) onPix(null)
      else if (Date.now() < charge.expiresAt) onPix(charge)
      return
    }
    const next = validateCard(card)
    setErrors(next)
    if (Object.keys(next).length) return
    const { installments, ...data } = card
    await onCard(data, installments)
  }

  const options = [
    { id: 'pix', label: 'PIX', detail: `${settings.pixDiscountPercent}% de desconto`, Icon: QrCode },
    { id: 'card', label: 'Cartão de crédito', detail: `Até ${settings.maxInstallments}x`, Icon: CreditCard },
  ]

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {options.map(({ id, label, detail, Icon }) => (
          <button key={id} type="button" className="option" aria-pressed={method === id} onClick={() => onMethod(id)}>
            <Icon className="mb-1 size-5 text-accent" />
            <span className="block text-sm font-bold">{label}</span>
            <span className="block text-xs text-muted">{detail}</span>
          </button>
        ))}
      </div>

      <div key={method} className="tab-in">
        {method === 'pix' && !charge ? (
          <div className="rounded-xl border border-line bg-surface-2 p-4 text-sm" data-testid="pix-after-order">
            <p className="font-bold">O QR Code aparece logo depois de finalizar.</p>
            <p className="mt-1 text-muted">
              Você paga <strong className="spec text-ink">{formatBRL(pixTotal)}</strong> (com {settings.pixDiscountPercent}% de desconto) e o pedido é confirmado sozinho assim que o PIX cair. A validade do código é de, no mínimo, 30 minutos.
            </p>
          </div>
        ) : method === 'pix' ? (
          <PixPayment charge={charge} seconds={seconds} totalSeconds={settings.pixExpirationMinutes * 60} onRenew={() => setCharge(newCharge())} />
        ) : (
          <CardForm value={card} onChange={setCard} errors={errors} total={totals.total} />
        )}
      </div>

      <div className="grid grid-cols-6 gap-3">
        <button type="button" className="btn btn-ghost col-span-2" onClick={onBack} disabled={busy}>Voltar</button>
        <button type="submit" className="btn btn-primary col-span-4" disabled={busy || (method === 'pix' && Boolean(charge) && seconds === 0)}>
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {busy ? 'Processando…' : 'Finalizar pedido'}
        </button>
      </div>
    </form>
  )
}
