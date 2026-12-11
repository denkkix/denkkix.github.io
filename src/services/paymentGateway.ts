/**
 * Gateway de pagamento SIMULADO. Em produção, use o SDK do provedor, que
 * coleta o cartão em campos dele e devolve um token: o número e o CVV
 * não devem passar pelo seu código nem pelo seu servidor.
 */
import { isValidCardNumber, isValidExpiry, type Errors } from '../domain/validators'
import { createId } from '../utils/id'

export interface CardData {
  number: string
  holder: string
  expiry: string
  cvv: string
}

export function validateCard(card: CardData): Errors<CardData> {
  const errors: Errors<CardData> = {}
  if (!isValidCardNumber(card.number)) errors.number = 'Número inválido. Para testar: 4111 1111 1111 1111.'
  if (!card.holder.trim()) errors.holder = 'Informe o nome impresso no cartão.'
  if (!isValidExpiry(card.expiry)) errors.expiry = 'Use MM/AA com data futura.'
  if (!/^\d{3,4}$/.test(card.cvv)) errors.cvv = 'CVV de 3 ou 4 dígitos.'
  return errors
}

/** Simula tokenização e aprovação. Os dados do cartão não saem desta função. */
export async function authorizeCard(card: CardData): Promise<{ authorizationId: string }> {
  if (Object.keys(validateCard(card)).length) throw new Error('Pagamento recusado: revise o cartão.')
  await new Promise((resolve) => setTimeout(resolve, 900))
  return { authorizationId: createId('auth') }
}

export interface PixCharge {
  chargeId: string
  code: string
  amount: number
  expiresAt: number
}

export function createPixCharge(amount: number, minutes: number): PixCharge {
  const chargeId = createId('pix')
  return {
    chargeId,
    amount,
    expiresAt: Date.now() + minutes * 60_000,
    code: `PIX-SIMULADO|${chargeId.toUpperCase()}|VALOR:${amount.toFixed(2)}|NAO-PAGAVEL`,
  }
}
