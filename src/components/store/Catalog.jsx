import { useMemo, useState } from 'react'
import { SearchX } from 'lucide-react'
import ProductCard from './ProductCard'
import { useStore } from '../../context/StoreContext'
import { defaultSelection, unitPrice } from '../../domain/pricing'


const defaultPrice = (product, settings) => {
  const { filament, scale, finish } = defaultSelection(product, settings)
  return filament ? unitPrice(product, filament, scale, finish) : product.basePrice
}

const normalize = (text) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

export default function Catalog({ search, category, onClear, onOpen }) {
  const { products, settings } = useStore()
  const [sort, setSort] = useState('destaque')

  const visible = useMemo(() => {
    const term = normalize(search.trim())
    const list = products.filter(
      (p) =>
        (category === 'Todos' || p.category === category) &&
        (!term || normalize(`${p.name} ${p.description} ${p.category}`).includes(term)),
    )
    if (sort === 'menor') list.sort((a, b) => defaultPrice(a, settings) - defaultPrice(b, settings))
    if (sort === 'maior') list.sort((a, b) => defaultPrice(b, settings) - defaultPrice(a, settings))
    return list
  }, [products, settings, search, category, sort])

  return (
    <section id="catalogo" className="container-page scroll-mt-44 pt-10 md:scroll-mt-32">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold sm:text-3xl">{category === 'Todos' ? 'Produtos prontos para comprar' : category}</h2>
          <p className="mt-1 text-sm text-muted" role="status">
            {visible.length} {visible.length === 1 ? 'produto' : 'produtos'}
            {search && ` para “${search}”`}
          </p>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          Ordenar
          <select className="input !w-auto" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="destaque">Destaques</option>
            <option value="menor">Menor preço</option>
            <option value="maior">Maior preço</option>
          </select>
        </label>
      </div>

      {visible.length ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
          {visible.map((product) => <ProductCard key={product.id} product={product} onOpen={onOpen} />)}
        </div>
      ) : (
        <div className="panel flex flex-col items-center gap-3 p-10 text-center">
          <SearchX className="size-8 text-muted" />
          <p className="font-semibold">Nenhum produto encontrado</p>
          <p className="text-sm text-muted">Tente outro termo ou veja todas as categorias.</p>
          <button type="button" className="btn btn-ghost" onClick={onClear}>Limpar filtros</button>
        </div>
      )}
    </section>
  )
}
