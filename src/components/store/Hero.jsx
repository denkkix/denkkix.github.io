import { useState } from 'react'
import { PencilRuler } from 'lucide-react'
import ProductArt from './ProductArt'
import { SwatchButton } from '../ui/Swatch'
import { useStore } from '../../context/StoreContext'
import { formatBRL, formatHours, formatLayer } from '../../utils/format'

export default function Hero({ onShop, onCustomOrder }) {
  const { settings, products } = useStore()
  const { hero, shipping } = settings
  const stock = settings.filaments.filter((f) => f.inStock)
  const [selected, setSelected] = useState('pla-azul')
  const filament = stock.find((f) => f.id === selected) ?? stock[0]
  // Peça de demonstração da "janela de impressão"
  const featured = products.find((p) => p.id === 'prd-vaso')

  return (
    <section className="border-b border-line">
      <div className="container-page grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_1fr]">
        <div>
          <h1 className="text-[2.6rem] font-extrabold leading-[1.02] !tracking-[-0.03em] sm:text-6xl">{hero.title}</h1>
          <p className="mt-5 max-w-xl text-base text-muted sm:text-lg">{hero.subtitle}</p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn btn-primary" onClick={onShop}>{hero.primaryCta}</button>
            <button type="button" className="btn btn-ghost" onClick={onCustomOrder}>
              <PencilRuler className="size-4" /> {hero.secondaryCta}
            </button>
          </div>
          <dl className="mt-8 flex flex-wrap gap-x-10 gap-y-3 border-t border-line pt-5 text-sm">
            {shipping.freeAbove > 0 && (
              <div><dt className="text-muted">Frete grátis a partir de</dt><dd className="spec mt-0.5 text-base font-bold">{formatBRL(shipping.freeAbove)}</dd></div>
            )}
            <div><dt className="text-muted">Desconto no PIX</dt><dd className="spec mt-0.5 text-base font-bold">{settings.pixDiscountPercent}%</dd></div>
            <div><dt className="text-muted">Cores em estoque</dt><dd className="spec mt-0.5 text-base font-bold">{stock.length}</dd></div>
          </dl>
        </div>

        <figure className="panel mx-auto w-full max-w-md overflow-hidden !rounded-3xl p-2" style={{ boxShadow: 'var(--shadow)' }}>
          <div className="plate aspect-square overflow-hidden rounded-2xl sm:aspect-[5/4]">
            {hero.imageUrl ? (
              <img src={hero.imageUrl} alt={hero.title} className="size-full object-cover" />
            ) : (
              <ProductArt art="vase" printing color={filament?.hex} finish={filament?.finish} label="Vaso sendo impresso em 3D" />
            )}
          </div>
          {!hero.imageUrl && filament && (
            <figcaption className="px-3 pb-2 pt-1">
              <div className="ruler" aria-hidden="true" />
              <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5">
                {stock.map((f) => (
                  <SwatchButton key={f.id} filament={f} size="size-7" label={`Ver em ${f.name}`} selected={f.id === filament.id} onClick={() => setSelected(f.id)} />
                ))}
              </div>
              <div className="spec mt-3 flex flex-wrap justify-between gap-x-3 border-t border-line pt-3 text-xs text-muted">
                <span className="text-ink">{filament.name}</span>
                {featured && (
                  <>
                    <span>camada {formatLayer(featured.layerHeightMm)}</span>
                    <span>{featured.weightGrams} g</span>
                    <span>{formatHours(featured.printHours)}</span>
                  </>
                )}
              </div>
            </figcaption>
          )}
        </figure>
      </div>
    </section>
  )
}
