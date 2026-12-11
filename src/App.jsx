import { useEffect, useMemo, useState } from 'react'
import { BrowserRouter, HashRouter, MemoryRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import Navbar from './components/layout/Navbar'
import Footer from './components/layout/Footer'
import CartDrawer from './components/cart/CartDrawer'
import StorePage from './pages/StorePage'
import CheckoutPage from './pages/CheckoutPage'
import AdminPage from './pages/AdminPage'
import { useStore } from './context/StoreContext'

/**
 * Escolhe o tipo de rota conforme o lugar em que a página foi aberta.
 * Pré-visualizações embutidas (iframe srcdoc, blob:, sandbox) não têm um endereço
 * válido, e o roteador por URL quebra com "Failed to construct 'URL'".
 * Nelas, a navegação fica só na memória.
 */
function chooseRouter() {
  const { protocol, origin } = window.location
  if (protocol === 'file:') return HashRouter
  const isWeb = (protocol === 'http:' || protocol === 'https:') && origin !== 'null'
  if (!isWeb) return MemoryRouter
  return import.meta.env.MODE === 'single' ? HashRouter : BrowserRouter
}

const Router = chooseRouter()

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname])
  return null
}

function StoreLayout({ search, setSearch, category, setCategory }) {
  const { settings, products } = useStore()
  const categories = useMemo(
    () => [...new Set([...settings.categories, ...products.map((p) => p.category)])]
      .filter((c) => products.some((p) => p.category === c)),
    [settings.categories, products],
  )

  return (
    <div className="flex min-h-screen flex-col">
      <Navbar search={search} onSearch={setSearch} category={category} onCategory={setCategory} categories={categories} />
      <main className="flex-1"><Outlet /></main>
      <Footer />
      <CartDrawer />
    </div>
  )
}

export default function App() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Todos')
  const clear = () => {
    setSearch('')
    setCategory('Todos')
  }

  return (
    <Router>
      <ScrollToTop />
      <Routes>
        <Route element={<StoreLayout search={search} setSearch={setSearch} category={category} setCategory={setCategory} />}>
          <Route path="/" element={<StorePage search={search} category={category} onClear={clear} />} />
          <Route path="/checkout" element={<CheckoutPage />} />
        </Route>
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Router>
  )
}
