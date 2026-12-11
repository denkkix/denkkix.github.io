import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ClipboardList, LayoutDashboard, LogOut, Moon, Package, Paintbrush, Store, Sun } from 'lucide-react'
import AdminLogin from '../components/admin/AdminLogin'
import Dashboard from '../components/admin/Dashboard'
import ProductsTab from '../components/admin/ProductsTab'
import OrdersTab from '../components/admin/OrdersTab'
import AppearanceTab from '../components/admin/AppearanceTab'
import Logo from '../components/layout/Logo'
import { useStore } from '../context/StoreContext'
import { useTheme } from '../context/ThemeContext'
import { storeService } from '../services/storeService'

const TABS = [
  { id: 'resumo', label: 'Resumo', Icon: LayoutDashboard, Component: Dashboard },
  { id: 'produtos', label: 'Produtos', Icon: Package, Component: ProductsTab },
  { id: 'pedidos', label: 'Pedidos', Icon: ClipboardList, Component: OrdersTab },
  { id: 'aparencia', label: 'Aparência e loja', Icon: Paintbrush, Component: AppearanceTab },
]

export default function AdminPage() {
  const [logged, setLogged] = useState(null) // null = verificando
  const [tab, setTab] = useState('resumo')
  const { dark, toggle } = useTheme()
  const { reload } = useStore()

  useEffect(() => {
    // Pedidos e orçamentos só chegam depois do login (RLS): recarrega ao entrar.
    storeService.auth.isSignedIn().then((signed) => {
      setLogged(signed)
      if (signed) reload()
    })
  }, [reload])

  const signOut = async () => {
    await storeService.auth.signOut()
    setLogged(false)
  }

  if (logged === null) return null
  if (!logged) return <AdminLogin onLogin={() => { setLogged(true); reload() }} />

  const { Component } = TABS.find((t) => t.id === tab)

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/70 backdrop-blur-xl">
        <div className="container-page flex items-center justify-between gap-2 py-3">
          <Logo />
          <div className="flex items-center gap-1">
            <button type="button" className="icon-btn" onClick={toggle} aria-label={dark ? 'Usar tema claro' : 'Usar tema escuro'}>
              {dark ? <Sun className="size-5" /> : <Moon className="size-5" />}
            </button>
            <Link to="/" className="icon-btn" aria-label="Ver loja" title="Ver loja"><Store className="size-5" /></Link>
            <button type="button" className="icon-btn" onClick={signOut} aria-label="Sair do painel" title="Sair"><LogOut className="size-5" /></button>
          </div>
        </div>
        <div className="container-page no-scrollbar flex gap-1 overflow-x-auto" role="tablist" aria-label="Seções do painel">
          {TABS.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className="flex shrink-0 items-center gap-2 border-b-2 border-transparent px-3 py-2.5 text-sm font-semibold text-muted transition-colors aria-selected:border-accent aria-selected:text-ink"
            >
              <Icon className="size-4" /> {label}
            </button>
          ))}
        </div>
      </header>
      <main className="container-page py-6" role="tabpanel">
        <div key={tab} className="tab-in"><Component onNavigate={setTab} /></div>
      </main>
    </div>
  )
}
