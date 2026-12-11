import { Minus, Plus } from 'lucide-react'
import { MAX_QUANTITY } from '../../domain/pricing'

export default function QuantityStepper({ value, onChange, label = 'Quantidade' }) {
  return (
    <div className="inline-flex items-center rounded-xl border border-line" role="group" aria-label={label}>
      <button type="button" className="icon-btn" disabled={value <= 1} onClick={() => onChange(value - 1)} aria-label="Diminuir quantidade">
        <Minus className={`size-4 ${value <= 1 ? 'opacity-30' : ''}`} />
      </button>
      <span className="spec w-8 text-center text-sm font-semibold" aria-live="polite">{value}</span>
      <button type="button" className="icon-btn" disabled={value >= MAX_QUANTITY} onClick={() => onChange(value + 1)} aria-label="Aumentar quantidade">
        <Plus className="size-4" />
      </button>
    </div>
  )
}
