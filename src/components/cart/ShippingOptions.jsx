import { formatBRL } from '../../utils/format'

/** Opções de entrega cotadas no servidor. `free` = o subtotal já garante frete grátis. */
export default function ShippingOptions({ result, selectedId, onSelect, free = false, productionDays = 1 }) {
  if (!result?.options.length) return null
  return (
    <fieldset className="space-y-2">
      <legend className="mb-1.5 text-sm font-bold">Forma de entrega</legend>
      {result.source === 'fallback' && (
        <p className="rounded-xl border border-line bg-surface-2 p-2.5 text-xs text-muted" role="status">
          Não conseguimos consultar a transportadora agora. O valor abaixo é uma estimativa.
        </p>
      )}
      <div className="grid gap-2">
        {result.options.map((option) => (
          <button key={option.id} type="button" className="option flex items-center justify-between gap-3 text-left" aria-pressed={selectedId === option.id} onClick={() => onSelect(option.id)}>
            <span className="min-w-0">
              <span className="block text-sm font-bold">{option.name}{option.company && <span className="font-medium text-muted"> ({option.company})</span>}</span>
              <span className="block text-xs text-muted">chega em cerca de {productionDays + option.deliveryDays} dias úteis</span>
            </span>
            <span className={`spec shrink-0 text-sm font-bold ${free ? 'text-emerald-600 dark:text-emerald-400' : ''}`}>{free ? 'Grátis' : formatBRL(option.price)}</span>
          </button>
        ))}
      </div>
    </fieldset>
  )
}
