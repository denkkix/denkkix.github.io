import type { Address } from '../domain/types'
import { onlyDigits } from '../utils/format'

type CepResult = Pick<Address, 'street' | 'district' | 'city' | 'state'>

/** Consulta o ViaCEP. null = CEP inexistente; erro = falha de rede (preencher à mão). */
export async function lookupCep(cep: string): Promise<CepResult | null> {
  const digits = onlyDigits(cep)
  if (digits.length !== 8) return null
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 6000)
  try {
    const response = await fetch(`https://viacep.com.br/ws/${digits}/json/`, { signal: controller.signal })
    if (!response.ok) throw new Error('Falha na consulta do CEP')
    const data = await response.json()
    if (data.erro) return null
    return {
      street: data.logradouro || '',
      district: data.bairro || '',
      city: data.localidade || '',
      state: data.uf || '',
    }
  } finally {
    clearTimeout(timer)
  }
}
