/**
 * Tokenização do cartão no Mercado Pago (MercadoPago.js v2).
 * O número, a validade e o CVV vão direto do navegador para o Mercado Pago e voltam como um
 * token de uso único. Só o token (e a bandeira) segue para a nossa Edge Function; nada do cartão
 * é guardado em estado persistente, em pedidos ou em logs.
 */
import { onlyDigits } from '../utils/format'
import { cardBrand } from '../domain/validators'
import type { CardData } from './paymentGateway'
import { mercadoPagoPublicKey } from './supabaseEnv'

interface MercadoPagoInstance {
  createCardToken(data: Record<string, string>): Promise<{ id: string }>
  getPaymentMethods(data: { bin: string }): Promise<{ results: { id: string; issuer?: { id: string | number } }[] }>
}
declare global {
  interface Window {
    MercadoPago?: new (publicKey: string, options?: { locale: string }) => MercadoPagoInstance
  }
}

let loading: Promise<MercadoPagoInstance> | null = null

function loadSdk(): Promise<MercadoPagoInstance> {
  if (!mercadoPagoPublicKey) return Promise.reject(new Error('Pagamento com cartão indisponível: chave pública do Mercado Pago não configurada.'))
  loading ??= new Promise((resolve, reject) => {
    const start = () => resolve(new window.MercadoPago!(mercadoPagoPublicKey, { locale: 'pt-BR' }))
    if (window.MercadoPago) return start()
    const script = document.createElement('script')
    script.src = 'https://sdk.mercadopago.com/js/v2'
    script.async = true
    script.onload = start
    script.onerror = () => {
      loading = null
      reject(new Error('Não foi possível carregar o pagamento seguro. Confira sua conexão.'))
    }
    document.head.appendChild(script)
  })
  return loading
}

/** Id da bandeira no Mercado Pago quando a consulta por BIN não responde. */
const BRAND_IDS: Record<string, string> = { Visa: 'visa', Mastercard: 'master', Amex: 'amex', Elo: 'elo' }

export interface CardToken {
  token: string
  paymentMethodId: string
  issuerId?: string
}

export async function tokenizeCard(card: CardData, cpf: string): Promise<CardToken> {
  const mp = await loadSdk()
  const digits = onlyDigits(card.number)
  const [month, year] = card.expiry.split('/')
  let token: { id: string }
  try {
    token = await mp.createCardToken({
      cardNumber: digits,
      cardholderName: card.holder.trim(),
      cardExpirationMonth: month,
      cardExpirationYear: `20${year}`,
      securityCode: card.cvv,
      identificationType: 'CPF',
      identificationNumber: onlyDigits(cpf),
    })
  } catch {
    throw new Error('Não foi possível validar o cartão. Confira os dados.')
  }
  let paymentMethodId = BRAND_IDS[cardBrand(digits)] ?? ''
  let issuerId: string | undefined
  try {
    const found = (await mp.getPaymentMethods({ bin: digits.slice(0, 8) })).results[0]
    if (found) {
      paymentMethodId = found.id
      if (found.issuer?.id) issuerId = String(found.issuer.id)
    }
  } catch {
    /* usa a bandeira detectada localmente */
  }
  if (!paymentMethodId) throw new Error('Bandeira do cartão não reconhecida.')
  return { token: token.id, paymentMethodId, issuerId }
}
