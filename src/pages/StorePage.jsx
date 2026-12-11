import { useState } from 'react'
import Hero from '../components/store/Hero'
import Catalog from '../components/store/Catalog'
import ProductModal from '../components/store/ProductModal'
import QuoteModal from '../components/store/QuoteModal'

export default function StorePage({ search, category, onClear }) {
  const [selected, setSelected] = useState(null) // { product, filamentId }
  const [quoteOpen, setQuoteOpen] = useState(false)

  return (
    <>
      <Hero
        onShop={() => document.getElementById('catalogo')?.scrollIntoView()}
        onCustomOrder={() => setQuoteOpen(true)}
      />
      <Catalog search={search} category={category} onClear={onClear} onOpen={(product, filamentId) => setSelected({ product, filamentId })} />
      {selected && <ProductModal product={selected.product} initialFilamentId={selected.filamentId} onClose={() => setSelected(null)} />}
      {quoteOpen && <QuoteModal onClose={() => setQuoteOpen(false)} />}
    </>
  )
}
