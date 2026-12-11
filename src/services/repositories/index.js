/**
 * Repositórios: a única porta de entrada para os dados da aplicação.
 * Para migrar para um backend, reimplemente estas funções mantendo
 * os mesmos nomes e retornos (Promises).
 */
import { localStorageAdapter as db } from '../storage/localStorageAdapter'
import { seedProducts } from '../../data/seedProducts'
import { createId, createOrderNumber } from '../../utils/id'

function collection(key, seed = []) {
  async function list() {
    const items = await db.get(key)
    if (Array.isArray(items)) return items
    await db.set(key, seed)
    return seed
  }
  return {
    list,
    /** Cria (sem id) ou atualiza (com id existente). Retorna a lista nova. */
    async save(item) {
      const items = await list()
      const record = item.id ? item : { ...item, id: createId(key), createdAt: new Date().toISOString() }
      const exists = items.some((i) => i.id === record.id)
      const next = exists ? items.map((i) => (i.id === record.id ? record : i)) : [record, ...items]
      await db.set(key, next)
      return next
    },
    async remove(id) {
      const next = (await list()).filter((i) => i.id !== id)
      await db.set(key, next)
      return next
    },
  }
}

export const productRepository = collection('products', seedProducts)
export const quoteRepository = collection('quotes')

const orders = collection('orders')
export const orderRepository = {
  list: orders.list,
  save: orders.save,
  async create(data) {
    const existing = new Set((await orders.list()).map((o) => o.number))
    const order = {
      ...data,
      id: createId('order'),
      number: createOrderNumber(existing),
      createdAt: new Date().toISOString(),
    }
    await orders.save(order)
    return order
  },
}

export const settingsRepository = {
  async getOverrides() {
    return (await db.get('settings')) ?? {}
  },
  saveOverrides: (overrides) => db.set('settings', overrides),
  reset: () => db.remove('settings'),
}

export const cartRepository = {
  async get() {
    const items = await db.get('cart')
    return Array.isArray(items) ? items : []
  },
  save: (items) => db.set('cart', items),
}
