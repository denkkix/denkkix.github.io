import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { storeService } from '../services/storeService'
import { mergeSettings } from '../domain/settings'
import { applyBrand } from '../utils/theme'
import { supabaseEnabled } from '../services/supabaseEnv'

const StoreContext = createContext(null)

/** Sem resposta em 15 s, mostra o erro em vez de carregar para sempre. */
const withTimeout = (promise, ms = 15000) =>
  Promise.race([promise, new Promise((_, reject) => setTimeout(() => reject(new Error('A conexão com o servidor demorou demais.')), ms))])

export function StoreProvider({ children }) {
  const [state, setState] = useState(null)
  const [failure, setFailure] = useState('')

  const load = useCallback(async () => {
    try {
      // Catálogo e configurações são essenciais; pedidos e orçamentos (só do admin) não derrubam a vitrine.
      const [overrides, products, orders, quotes] = await withTimeout(Promise.all([
        storeService.settings.get(),
        storeService.products.list(),
        storeService.orders.list().catch(() => []),
        storeService.quotes.list().catch(() => []),
      ]))
      setState({ overrides, products, orders, quotes })
      setFailure('')
    } catch (error) {
      console.error('[loja-3d] falha ao carregar a loja', error)
      setFailure(error?.message || 'erro desconhecido')
    }
  }, [])

  useEffect(() => {
    load()
    return storeService.subscribe(load)
  }, [load])

  const settings = useMemo(() => (state ? mergeSettings(state.overrides) : null), [state?.overrides])

  useEffect(() => {
    if (settings) applyBrand(settings)
  }, [settings])

  const actions = useMemo(() => {
    // Toda escrita passa pelo serviço e recarrega os dados.
    const then = (operation) => async (...args) => {
      const result = await operation(...args)
      await load()
      return result
    }
    return {
      saveProduct: then((p) => storeService.products.save(p)),
      deleteProduct: then((id) => storeService.products.remove(id)),
      createOrder: then((input) => storeService.orders.create(input)),
      updateOrderStatus: then((id, status) => storeService.orders.updateStatus(id, status)),
      createQuote: then((quote) => storeService.quotes.create(quote)),
      deleteQuote: then((id) => storeService.quotes.remove(id)),
      saveSettings: then((next) => storeService.settings.save(next)),
      resetSettings: then(() => storeService.settings.reset()),
    }
  }, [load])

  if (!state) {
    if (!failure) return <div className="grid min-h-screen place-items-center text-muted">Carregando loja…</div>
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="panel max-w-md space-y-3 p-6" role="alert">
          <h1 className="text-xl font-extrabold">Não foi possível carregar a loja</h1>
          <p className="text-sm text-muted">{failure}</p>
          {supabaseEnabled && (
            <p className="text-sm text-muted">
              Confira se `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` estão corretas, se a migração foi aplicada
              (`supabase db push`) e se há produtos cadastrados. Para voltar ao modo demonstração, apague o `.env.local`.
            </p>
          )}
          <button type="button" className="btn btn-primary" onClick={() => { setFailure(''); load() }}>Tentar novamente</button>
        </div>
      </div>
    )
  }

  const value = { settings, products: state.products, orders: state.orders, quotes: state.quotes, reload: load, ...actions }
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export const useStore = () => useContext(StoreContext)
