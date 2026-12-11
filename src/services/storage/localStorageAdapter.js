/**
 * Adaptador de armazenamento. A interface é assíncrona de propósito:
 * para usar Firebase, Supabase ou uma API REST, troque este adaptador
 * (ou os repositórios) sem mexer nas telas.
 */
const PREFIX = 'loja3d:v1:'
const memory = new Map() // reserva quando o navegador bloqueia o localStorage

export const localStorageAdapter = {
  async get(key) {
    if (memory.has(key)) return memory.get(key)
    try {
      const raw = window.localStorage.getItem(PREFIX + key)
      return raw === null ? null : JSON.parse(raw)
    } catch {
      return null
    }
  },

  async set(key, value) {
    try {
      window.localStorage.setItem(PREFIX + key, JSON.stringify(value))
      memory.delete(key)
    } catch (error) {
      if (error?.name === 'QuotaExceededError') {
        throw new Error('Armazenamento do navegador cheio. Use imagens menores ou links (URL).')
      }
      memory.set(key, value)
    }
  },

  async remove(key) {
    memory.delete(key)
    try {
      window.localStorage.removeItem(PREFIX + key)
    } catch {
      /* armazenamento indisponível */
    }
  },
}
