import { Check } from 'lucide-react'

export const STEPS = ['Seus dados', 'Entrega', 'Pagamento']

export default function Stepper({ current, onBack }) {
  return (
    <ol className="mb-6 flex items-center gap-2">
      {STEPS.map((label, index) => (
        <li key={label} className="flex flex-1 items-center gap-2 last:flex-none">
          <button
            type="button"
            disabled={index >= current}
            onClick={() => onBack(index)}
            aria-current={index === current ? 'step' : undefined}
            className="flex items-center gap-2 text-sm font-semibold disabled:cursor-default"
          >
            <span className={`spec grid size-8 shrink-0 place-items-center rounded-full transition-colors ${index <= current ? 'bg-primary text-on-primary' : 'border border-line text-muted'}`}>
              {index < current ? <Check className="size-4" /> : index + 1}
            </span>
            <span className={index === current ? '' : 'hidden text-muted sm:inline'}>{label}</span>
          </button>
          {index < STEPS.length - 1 && <span className={`h-0.5 flex-1 ${index < current ? 'bg-primary' : 'bg-line'}`} />}
        </li>
      ))}
    </ol>
  )
}
