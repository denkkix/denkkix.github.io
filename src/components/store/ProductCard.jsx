import { useState } from 'react'
import { Clock, Sparkles } from 'lucide-react'
import ProductImage from './ProductImage'
import { SwatchButton } from '../ui/Swatch'
import { useStore } from '../../context/StoreContext'
import { availableFilaments, defaultSelection, unitPrice } from '../../domain/pricing'
import { formatBRL, formatHours } from '../../utils/format'

const VISIBLE_SWATCHES = 4

export default function ProductCard({ product, onOpen }) {
  const { settings } = useStore()
  const [preview, setPreview] = useState(null)
  const { filament, scale, finish } = defaultSelection(product, settings, preview)
  const options = availableFilaments(product, settings.filaments)
  // A cor selecionada sempre aparece, mesmo fora das primeiras.
  const shown = options.slice(0, VISIBLE_SWATCHES)
  if (filament && !shown.includes(filament)) shown[shown.length - 1] = filament

  return (
    <article
      className="panel group relative flex flex-col overflow-hidden transition duration-300 hover:-translate-y-1 hover:border-line-strong"
      style={{ '--glow': filament?.hex ?? 'transparent' }}
    >
      {/* Brilho na cor do filamento selecionado */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-6 top-0 z-10 h-px bg-[var(--glow)] opacity-0 shadow-[0_0_24px_4px_var(--glow)] transition-opacity duration-300 group-hover:opacity-100" />
      <div className="relative overflow-hidden">
        <ProductImage src={product.images[0]} alt={product.name} filament={filament} className="aspect-square transition duration-500 group-hover:scale-[1.04]" />
        {product.customizable && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-md bg-secondary px-2 py-1 text-[11px] font-extrabold text-on-secondary">
            <Sparkles className="size-3" /> Customizável
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col border-t border-line p-3 sm:p-4">
        <div className="mb-2 flex flex-wrap gap-1.5">
          {filament && <span className="tag">{filament.material}</span>}
          <span className="tag"><Clock className="size-3" />{formatHours(product.printHours)}</span>
        </div>
        <h3 className="text-sm font-bold leading-snug sm:text-base">
          {/* O botão cobre o card inteiro */}
          <button type="button" onClick={() => onOpen(product, filament?.id)} className="text-left after:absolute after:inset-0">
            {product.name}
          </button>
        </h3>
        <p className="mt-1 text-xs text-muted">{filament ? filament.name : 'Sem filamento em estoque'}</p>

        <div className="relative z-10 mt-2 flex w-fit flex-wrap items-center gap-0.5" role="group" aria-label={`Prévia de cor de ${product.name}`}>
          {shown.map((f) => (
            <SwatchButton key={f.id} filament={f} size="size-4" label={`Prévia em ${f.name}`} selected={f.id === filament?.id} onClick={() => setPreview(f.id)} />
          ))}
          {options.length > shown.length && <span className="spec ml-1 text-xs text-muted">+{options.length - shown.length}</span>}
        </div>

        <p className="spec mt-auto pt-3 text-lg font-bold sm:text-xl" data-testid="card-price">
          {filament ? formatBRL(unitPrice(product, filament, scale, finish)) : 'Indisponível'}
        </p>
      </div>
    </article>
  )
}
