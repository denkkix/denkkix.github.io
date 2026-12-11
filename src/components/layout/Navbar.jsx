import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Lock, Moon, Search, ShoppingCart, Sun, X } from 'lucide-react'
import Logo from './Logo'
import { useCart } from '../../context/CartContext'
import { useTheme } from '../../context/ThemeContext'
import { useStore } from '../../context/StoreContext'

export default function Navbar({ search, onSearch, category, onCategory, categories }) {
  const { count, setOpen } = useCart()
  const { dark, toggle } = useTheme()
  const { settings } = useStore()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  const goToCatalog = () => {
    if (pathname !== '/') navigate('/')
    requestAnimationFrame(() => {
      const catalog = document.getElementById('catalogo')
      if (catalog && catalog.getBoundingClientRect().top > 200) catalog.scrollIntoView()
    })
  }

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-bg/70 backdrop-blur-xl">
      <div className="container-page flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
        <Link to="/" className="min-w-0 flex-1 md:flex-none" aria-label={`${settings.name}, página inicial`}>
          <Logo />
        </Link>

        <div className="relative order-last w-full md:order-none md:mx-auto md:max-w-md md:flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            className="input !pl-10 !pr-10 [&::-webkit-search-cancel-button]:hidden"
            placeholder="Buscar vaso, suporte, robô…"
            aria-label="Buscar produtos"
            value={search}
            onChange={(e) => {
              onSearch(e.target.value)
              goToCatalog()
            }}
          />
          {search && (
            <button type="button" className="absolute right-1 top-1/2 -translate-y-1/2 p-2 text-muted" onClick={() => onSearch('')} aria-label="Limpar busca">
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}>
            {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
          </button>
          <Link to="/admin" className="icon-btn" aria-label="Painel Admin" title="Painel Admin">
            <Lock className="size-5" />
          </Link>
          <button type="button" className="icon-btn relative" onClick={() => setOpen(true)} aria-label={`Abrir carrinho, ${count} itens`}>
            <ShoppingCart className="size-5" />
            {count > 0 && (
              <span key={count} data-testid="cart-count" className="tab-in spec absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-secondary px-1 text-[11px] font-bold text-on-secondary">
                {count > 99 ? '99+' : count}
              </span>
            )}
          </button>
        </div>
      </div>

      <nav aria-label="Categorias" className="container-page no-scrollbar flex gap-2 overflow-x-auto pb-3">
        {['Todos', ...categories].map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={category === item}
            onClick={() => {
              onCategory(item)
              goToCatalog()
            }}
            className="shrink-0 rounded-lg border border-line px-3.5 py-1.5 text-sm font-semibold text-muted transition hover:border-line-strong hover:text-ink aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-bg"
          >
            {item}
          </button>
        ))}
      </nav>
    </header>
  )
}
