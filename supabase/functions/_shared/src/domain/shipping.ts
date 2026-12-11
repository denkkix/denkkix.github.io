// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import { onlyDigits } from '../utils/format.ts'
import type { Delivery } from './types.ts'

// Primeiro dígito do CEP -> região e prazo simulado de transporte (dias úteis).
const REGIONS: [string, number][] = [
  ['Grande São Paulo', 2],
  ['Interior de São Paulo', 3],
  ['Rio de Janeiro e Espírito Santo', 4],
  ['Minas Gerais', 4],
  ['Bahia e Sergipe', 7],
  ['Nordeste', 8],
  ['Norte e parte do Nordeste', 11],
  ['Centro-Oeste e parte do Norte', 7],
  ['Paraná e Santa Catarina', 5],
  ['Rio Grande do Sul', 6],
]

/** Frete simulado: o valor é fixo (configuração) e o CEP define o prazo. */
export function estimateDelivery(cep: string, printHours = 0): Delivery | null {
  const digits = onlyDigits(cep)
  if (digits.length !== 8) return null
  const [region, transitDays] = REGIONS[Number(digits[0])]
  // Considera uma impressora rodando cerca de 16 h por dia.
  const productionDays = Math.max(1, Math.ceil(printHours / 16))
  return { region, days: productionDays + transitDays }
}
