import { useState } from 'react'
import { ShoppingCart } from 'lucide-react'
import ProductImage from './ProductImage'
import { Modal } from '../ui/Overlay'
import { SwatchButton } from '../ui/Swatch'
import QuantityStepper from '../ui/QuantityStepper'
import { useStore } from '../../context/StoreContext'
import { useCart } from '../../context/CartContext'
import { useToast } from '../../context/ToastContext'
import {
  availableFilaments, defaultSelection, priceBreakdown, round2, scaledHours, scaledWeight, unitPrice,
} from '../../domain/pricing'
import { NOTE_MAX, sanitizeDraft } from '../../domain/sanitize'
import { formatBRL, formatHours, formatLayer } from '../../utils/format'

export default function ProductModal({ product, initialFilamentId, onClose }) {
  const { settings } = useStore()
  const { addItem, setOpen } = useCart()
  const toast = useToast()
  const initial = defaultSelection(product, settings, initialFilamentId)
  const filaments = availableFilaments(product, settings.filaments)

  const [image, setImage] = useState(0)
  const [filamentId, setFilamentId] = useState(initial.filament?.id)
  const [scaleId, setScaleId] = useState(initial.scale.id)
  const [finishId, setFinishId] = useState(initial.finish.id)
  const [note, setNote] = useState('')
  const [quantity, setQuantity] = useState(1)

  const filament = filaments.find((f) => f.id === filamentId) ?? initial.filament
  const scale = product.scales.find((s) => s.id === scaleId) ?? initial.scale
  const finish = settings.finishes.find((f) => f.id === finishId) ?? initial.finish
  const price = filament ? unitPrice(product, filament, scale, finish) : 0

  const specs = [
    ['Material', filament?.material ?? '-'],
    ['Resolução de camada', formatLayer(product.layerHeightMm)],
    ['Peso estimado', `~${scaledWeight(product, scale)} g`],
    ['Tempo de impressão', `~${formatHours(scaledHours(product, scale))}`],
    ['Preenchimento', `${finish.infill}%`],
    ['Escala', `${scale.percent}%`],
  ]

  const add = () => {
    addItem({ productId: product.id, filamentId: filament.id, scaleId: scale.id, finishId: finish.id, note }, quantity)
    toast(`${product.name} adicionado ao carrinho`)
    onClose()
    setOpen(true)
  }

  return (
    <Modal
      title={product.name}
      onClose={onClose}
      size="max-w-4xl"
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div aria-live="polite">
            <p className="spec text-2xl font-bold" data-testid="modal-price">
              {filament ? formatBRL(round2(price * quantity)) : 'Indisponível'}
            </p>
            {quantity > 1 && <p className="spec text-xs text-muted">{quantity} × {formatBRL(price)}</p>}
          </div>
          <div className="flex flex-1 items-center justify-end gap-2">
            <QuantityStepper value={quantity} onChange={setQuantity} />
            <button type="button" className="btn btn-primary flex-1 sm:flex-none" onClick={add} disabled={!filament}>
              <ShoppingCart className="size-4" />
              <span>Adicionar<span className="hidden sm:inline"> ao carrinho</span></span>
            </button>
          </div>
        </div>
      }
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="md:sticky md:top-0 md:self-start">
          <ProductImage src={product.images[image]} alt={`${product.name}, imagem ${image + 1}`} filament={filament} className="mx-auto aspect-square w-full max-w-60 rounded-2xl border border-line sm:max-w-sm" />
          {product.images.length > 1 && (
            <div className="no-scrollbar mt-3 flex justify-center gap-2 overflow-x-auto p-1">
              {product.images.map((src, index) => (
                <button key={index} type="button" onClick={() => setImage(index)} aria-label={`Ver imagem ${index + 1}`} aria-pressed={index === image} className="shrink-0 overflow-hidden rounded-xl border-2 border-line transition aria-pressed:border-accent">
                  <ProductImage src={src} alt="" filament={filament} className="size-14" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-5">
          <p className="text-sm text-muted">{product.description}</p>

          <section aria-label="Ficha técnica">
            <h3 className="mb-2 text-sm font-bold">Ficha técnica</h3>
            <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
              {specs.map(([label, value]) => (
                <div key={label} className="bg-solid px-3 py-2">
                  <dt className="text-[11px] text-muted">{label}</dt>
                  <dd className="spec text-sm font-bold">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <fieldset>
            <legend className="mb-2 text-sm font-bold">
              Filamento: <span className="font-medium text-muted">{filament?.name ?? 'sem estoque'}</span>
            </legend>
            <div className="flex flex-wrap gap-1.5">
              {filaments.map((f) => (
                <SwatchButton key={f.id} filament={f} size="size-9" selected={f.id === filament?.id} onClick={() => setFilamentId(f.id)} />
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-bold">Tamanho</legend>
            <div className="grid grid-cols-3 gap-2">
              {product.scales.map((s) => (
                <button key={s.id} type="button" className="option" aria-pressed={s.id === scale.id} onClick={() => setScaleId(s.id)}>
                  <span className="spec block text-sm font-bold">{s.label} {s.percent}%</span>
                  <span className="spec block text-xs text-muted">+{s.surchargePercent}%</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-bold">Resistência (preenchimento)</legend>
            <div className="grid grid-cols-2 gap-2">
              {settings.finishes.map((f) => (
                <button key={f.id} type="button" className="option" aria-pressed={f.id === finish.id} onClick={() => setFinishId(f.id)}>
                  <span className="block text-sm font-bold">{f.label} <span className="spec">{f.infill}%</span></span>
                  <span className="spec block text-xs text-muted">{f.extra ? `+${formatBRL(f.extra)}` : 'incluso'}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <div>
            <label htmlFor="note" className="mb-1.5 block text-sm font-bold">
              {product.customizable ? 'Personalização (opcional)' : 'Observações (opcional)'}
            </label>
            <input
              id="note"
              maxLength={NOTE_MAX}
              className="input"
              placeholder={product.customizable ? 'Ex.: gravar o nome Ana na base' : 'Ex.: embalar para presente'}
              value={note}
              onChange={(e) => setNote(sanitizeDraft(e.target.value))}
            />
            <p className="spec mt-1 text-right text-xs text-muted">{note.length}/{NOTE_MAX}</p>
          </div>

          {filament && (
            <section aria-label="Como o preço é calculado" className="rounded-xl border border-line bg-surface-2 p-3">
              <h3 className="mb-2 text-sm font-bold">Como o preço é calculado</h3>
              <dl className="spec space-y-1 text-xs" data-testid="breakdown">
                {priceBreakdown(product, filament, scale, finish).map((step, index) => (
                  <div key={index} className="flex justify-between gap-3">
                    <dt className="text-muted">{step.label}</dt>
                    <dd>{index ? '+ ' : ''}{formatBRL(step.amount)}</dd>
                  </div>
                ))}
                <div className="flex justify-between gap-3 border-t border-line pt-1.5 text-sm font-bold">
                  <dt>Unidade</dt><dd>{formatBRL(price)}</dd>
                </div>
              </dl>
            </section>
          )}
        </div>
      </div>
    </Modal>
  )
}
