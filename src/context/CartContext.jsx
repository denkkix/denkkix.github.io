import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { storeService } from '../services/storeService'
import { MAX_QUANTITY, priceSelection, round2, scaledHours } from '../domain/pricing'
import { cartKey } from '../domain/parcel'
import { sanitizeText } from '../domain/sanitize'
import { supabaseEnabled } from '../services/supabaseEnv'
import { onlyDigits } from '../utils/format'
import { createId } from '../utils/id'
import { useStore } from './StoreContext'

const CartContext = createContext(null)

const sameConfig = (a, b) =>
  ['productId', 'filamentId', 'scaleId', 'finishId', 'note'].every((k) => a[k] === b[k])

export function CartProvider({ children }) {
  const { products, settings } = useStore()
  const [items, setItems] = useState([])
  const [open, setOpen] = useState(false)
  const [cep, setCep] = useState('')
  const [shipping, setShipping] = useState({ cep: '', loading: false, error: '', result: null, selectedId: null })
  const loaded = useRef(false)
  const latest = useRef({ selections: [], counter: 0 })

  useEffect(() => {
    storeService.cart.get().then((saved) => {
      setItems(saved)
      loaded.current = true
    })
  }, [])

  useEffect(() => {
    if (loaded.current) storeService.cart.save(items).catch(() => {})
  }, [items])

  // Os preços exibidos são sempre derivados do catálogo atual.
  const lines = useMemo(
    () =>
      items
        .map((item) => {
          const product = products.find((p) => p.id === item.productId)
          if (!product) return null
          const priced = priceSelection(item, { products, settings })
          return priced ? { ...item, ...priced, available: true } : { ...item, product, available: false, total: 0 }
        })
        .filter(Boolean),
    [items, products, settings],
  )

  const addItem = useCallback((config, quantity = 1) => {
    const clean = { ...config, note: sanitizeText(config.note) }
    setItems((list) => {
      const found = list.find((i) => sameConfig(i, clean))
      if (found) {
        return list.map((i) => (i === found ? { ...i, quantity: Math.min(MAX_QUANTITY, i.quantity + quantity) } : i))
      }
      return [...list, { ...clean, key: createId('item'), quantity }]
    })
  }, [])

  const setQuantity = useCallback((key, quantity) => {
    const safe = Math.max(1, Math.min(MAX_QUANTITY, quantity))
    setItems((list) => list.map((i) => (i.key === key ? { ...i, quantity: safe } : i)))
  }, [])

  const removeItem = useCallback((key) => setItems((list) => list.filter((i) => i.key !== key)), [])
  const clear = useCallback(() => setItems([]), [])

  const available = useMemo(() => lines.filter((l) => l.available), [lines])
  /** Só as escolhas, no formato que o serviço de pedidos aceita. */
  const selections = useMemo(
    () => available.map(({ productId, filamentId, scaleId, finishId, note, quantity }) => ({
      productId, filamentId, scaleId, finishId, note, quantity,
    })),
    [available],
  )
  latest.current.selections = selections

  // Mudou o carrinho: a cotação anterior não vale mais.
  const key = cartKey(selections)
  useEffect(() => {
    latest.current.counter += 1
    setShipping((s) => ({ ...s, result: null, selectedId: null, error: '', loading: false }))
  }, [key])

  /** Cota o frete no servidor (Supabase + Melhor Envio). No modo demonstração não faz nada e devolve null. */
  const requestShipping = useCallback(async (cepValue) => {
    const digits = onlyDigits(cepValue)
    if (!supabaseEnabled || digits.length !== 8) return null
    const run = ++latest.current.counter
    setShipping({ cep: digits, loading: true, error: '', result: null, selectedId: null })
    try {
      const result = await storeService.shipping.quote(digits, latest.current.selections)
      if (run !== latest.current.counter) return null // chegou depois de outra consulta ou de uma mudança no carrinho
      const empty = result && !result.options.length
      setShipping({
        cep: digits, loading: false, result, selectedId: result?.options[0]?.id ?? null,
        error: empty ? 'Ainda não entregamos automaticamente neste CEP. Fale conosco pelo WhatsApp.' : '',
      })
      return result
    } catch (error) {
      if (run === latest.current.counter) {
        setShipping({ cep: digits, loading: false, result: null, selectedId: null, error: error.message || 'Não foi possível calcular o frete.' })
      }
      return null
    }
  }, [])

  const selectShipping = useCallback((id) => setShipping((s) => ({ ...s, selectedId: id })), [])
  const shippingOption = shipping.result?.options.find((o) => o.id === shipping.selectedId) ?? null

  const value = {
    lines,
    availableLines: available,
    selections,
    shipping,
    shippingOption,
    /** Valor cotado do frete escolhido (null = vale o frete fixo das configurações). */
    quotedShipping: shippingOption ? shippingOption.price : null,
    shippingQuote: shipping.result && shippingOption ? { quoteId: shipping.result.quoteId, serviceId: shippingOption.id } : undefined,
    requestShipping,
    selectShipping,
    count: lines.reduce((sum, l) => sum + l.quantity, 0),
    subtotal: round2(available.reduce((sum, l) => sum + l.total, 0)),
    printHours: available.reduce((sum, l) => sum + scaledHours(l.product, l.scale) * l.quantity, 0),
    addItem,
    setQuantity,
    removeItem,
    clear,
    open,
    setOpen,
    cep,
    setCep,
  }

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
