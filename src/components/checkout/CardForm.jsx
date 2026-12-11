import { useState } from 'react'
import Field from '../ui/Field'
import { useStore } from '../../context/StoreContext'
import { cardBrand } from '../../domain/validators'
import { formatBRL, maskCard, maskExpiry, onlyDigits } from '../../utils/format'

const CARD_BG = { background: 'linear-gradient(135deg, color-mix(in oklab, var(--brand-primary) 75%, black), #18181b 75%)' }

/** Prévia do cartão: reflete a digitação e vira no campo CVV. */
function VirtualCard({ card, back }) {
  return (
    <div aria-hidden="true" className="card-scene mx-auto aspect-[1.586] w-full max-w-xs" data-testid="virtual-card">
      <div className="card-flip relative size-full text-white" data-back={back}>
        <div className="card-face flex flex-col justify-between overflow-hidden rounded-2xl border border-white/15 p-5 shadow-xl" style={CARD_BG}>
          <div className="flex items-center justify-between">
            <span className="h-7 w-10 rounded-md bg-secondary" />
            <span className="font-extrabold">{cardBrand(card.number)}</span>
          </div>
          <p className="spec whitespace-nowrap text-lg">{card.number || '•••• •••• •••• ••••'}</p>
          <div className="flex justify-between gap-3 text-sm">
            <span className="truncate">{card.holder || 'Nome no cartão'}</span>
            <span className="spec">{card.expiry || 'MM/AA'}</span>
          </div>
        </div>
        <div className="card-face card-face-back flex flex-col justify-center gap-4 overflow-hidden rounded-2xl border border-white/15 shadow-xl" style={CARD_BG}>
          <div className="h-10 bg-black" />
          <div className="spec mr-5 self-end rounded bg-white px-4 py-1.5 text-zinc-900">{card.cvv || '•••'}</div>
        </div>
      </div>
    </div>
  )
}

export default function CardForm({ value, onChange, errors, total }) {
  const { settings } = useStore()
  const [back, setBack] = useState(false)
  const set = (key, next) => onChange({ ...value, [key]: next })
  const props = { className: 'input spec', autoComplete: 'off' }

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-line bg-surface-2 p-3 text-sm text-muted">
        Pagamento simulado. Não digite um cartão real; use <span className="spec text-ink">4111 1111 1111 1111</span>.
      </p>
      <VirtualCard card={value} back={back} />
      <div className="grid grid-cols-2 gap-4">
        <Field label="Número do cartão" error={errors.number} className="col-span-2">
          <input {...props} inputMode="numeric" value={value.number} onChange={(e) => set('number', maskCard(e.target.value))} />
        </Field>
        <Field label="Nome impresso no cartão" error={errors.holder} className="col-span-2">
          <input {...props} maxLength={26} value={value.holder} onChange={(e) => set('holder', e.target.value.toUpperCase())} />
        </Field>
        <Field label="Validade" error={errors.expiry}>
          <input {...props} inputMode="numeric" placeholder="MM/AA" value={value.expiry} onChange={(e) => set('expiry', maskExpiry(e.target.value))} />
        </Field>
        <Field label="CVV" error={errors.cvv}>
          <input {...props} inputMode="numeric" value={value.cvv} onFocus={() => setBack(true)} onBlur={() => setBack(false)} onChange={(e) => set('cvv', onlyDigits(e.target.value).slice(0, 4))} />
        </Field>
        <Field label="Parcelas" className="col-span-2">
          <select className="input spec" value={value.installments} onChange={(e) => set('installments', Number(e.target.value))}>
            {Array.from({ length: settings.maxInstallments }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>{n}x de {formatBRL(total / n)} sem juros</option>
            ))}
          </select>
        </Field>
      </div>
    </div>
  )
}
