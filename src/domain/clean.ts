import { sanitizeText } from './sanitize'
import type { Address, Customer } from './types'

export function cleanCustomer(c: Customer): Customer {
  return {
    name: sanitizeText(c.name, 100),
    email: sanitizeText(c.email, 120),
    cpf: sanitizeText(c.cpf, 14),
    phone: sanitizeText(c.phone, 16),
  }
}

export function cleanAddress(a: Address): Address {
  return {
    cep: sanitizeText(a.cep, 9),
    street: sanitizeText(a.street, 120),
    number: sanitizeText(a.number, 12),
    complement: sanitizeText(a.complement, 60),
    district: sanitizeText(a.district, 80),
    city: sanitizeText(a.city, 80),
    state: sanitizeText(a.state, 2),
  }
}
