import { MAX_QUANTITY } from './src/domain/pricing.ts'
import { sanitizeText } from './src/domain/sanitize.ts'
import type { Address, CartSelection, Customer } from './src/domain/types.ts'
import { HttpError } from './http.ts'

const str = (value: unknown, max = 200): string => (typeof value === 'string' ? value.slice(0, max) : '')

/** Aceita só os campos conhecidos; qualquer preço enviado junto é descartado. */
export function parseSelections(value: unknown): CartSelection[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 50) {
    throw new HttpError(422, 'carrinho_invalido', 'O carrinho está vazio ou inválido.')
  }
  return value.map((raw) => {
    const item = (raw ?? {}) as Record<string, unknown>
    const quantity = item.quantity
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw new HttpError(422, 'carrinho_invalido', 'Há um item com quantidade inválida.')
    }
    return {
      productId: str(item.productId, 80),
      filamentId: str(item.filamentId, 80),
      scaleId: str(item.scaleId, 80),
      finishId: str(item.finishId, 80),
      note: sanitizeText(item.note),
      quantity,
    }
  })
}

export function parseCustomer(value: unknown): Customer {
  const c = (value ?? {}) as Record<string, unknown>
  return { name: str(c.name, 200), email: str(c.email, 200), cpf: str(c.cpf, 30), phone: str(c.phone, 30) }
}

export function parseAddress(value: unknown): Address {
  const a = (value ?? {}) as Record<string, unknown>
  return {
    cep: str(a.cep, 20), street: str(a.street, 300), number: str(a.number, 30), complement: str(a.complement, 200),
    district: str(a.district, 200), city: str(a.city, 200), state: str(a.state, 10),
  }
}
