// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import { onlyDigits } from '../utils/format.ts'
import type { Address, Customer } from './types.ts'

export const UF_LIST = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
]

export type Errors<T> = Partial<Record<keyof T, string>>

export function isValidCPF(value: string): boolean {
  const cpf = onlyDigits(value)
  if (cpf.length !== 11 || /^(\d)\1+$/.test(cpf)) return false
  const digit = (length: number) => {
    let sum = 0
    for (let i = 0; i < length; i += 1) sum += Number(cpf[i]) * (length + 1 - i)
    return ((sum * 10) % 11) % 10
  }
  return digit(9) === Number(cpf[9]) && digit(10) === Number(cpf[10])
}

export const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())

/** Algoritmo de Luhn, usado pelos números de cartão. */
export function isValidCardNumber(value: string): boolean {
  const digits = onlyDigits(value)
  if (digits.length < 13) return false
  let sum = 0
  for (let i = 0; i < digits.length; i += 1) {
    let n = Number(digits[digits.length - 1 - i])
    if (i % 2 === 1) {
      n *= 2
      if (n > 9) n -= 9
    }
    sum += n
  }
  return sum % 10 === 0
}

export function isValidExpiry(value: string, now = new Date()): boolean {
  const match = /^(\d{2})\/(\d{2})$/.exec(value)
  if (!match) return false
  const month = Number(match[1])
  const year = 2000 + Number(match[2])
  if (month < 1 || month > 12) return false
  return new Date(year, month, 1) > now
}

export function cardBrand(value: string): string {
  const d = onlyDigits(value)
  if (/^4/.test(d)) return 'Visa'
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'
  if (/^3[47]/.test(d)) return 'Amex'
  if (/^(636368|438935|504175|451416|636297|5067|4576|4011)/.test(d)) return 'Elo'
  return 'Cartão'
}

export function validateCustomer(c: Customer): Errors<Customer> {
  const errors: Errors<Customer> = {}
  if (c.name.trim().split(/\s+/).length < 2) errors.name = 'Informe nome e sobrenome.'
  if (!isValidEmail(c.email)) errors.email = 'Informe um e-mail válido, como nome@exemplo.com.'
  if (!isValidCPF(c.cpf)) errors.cpf = 'CPF inválido. Confira os 11 dígitos.'
  if (onlyDigits(c.phone).length < 10) errors.phone = 'Informe o WhatsApp com DDD.'
  return errors
}

export function validateAddress(a: Address): Errors<Address> {
  const errors: Errors<Address> = {}
  if (onlyDigits(a.cep).length !== 8) errors.cep = 'O CEP tem 8 dígitos.'
  if (!a.street.trim()) errors.street = 'Informe a rua.'
  if (!a.number.trim()) errors.number = 'Informe o número (ou S/N).'
  if (!a.district.trim()) errors.district = 'Informe o bairro.'
  if (!a.city.trim()) errors.city = 'Informe a cidade.'
  if (!UF_LIST.includes(a.state)) errors.state = 'Escolha o estado.'
  return errors
}
