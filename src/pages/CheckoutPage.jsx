import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Stepper from '../components/checkout/Stepper'
import CustomerStep from '../components/checkout/CustomerStep'
import AddressStep from '../components/checkout/AddressStep'
import PaymentStep from '../components/checkout/PaymentStep'
import Confirmation from '../components/checkout/Confirmation'
import OrderSummary from '../components/cart/OrderSummary'
import ShippingOptions from '../components/cart/ShippingOptions'
import Swatch from '../components/ui/Swatch'
import { useCart } from '../context/CartContext'
import { useStore } from '../context/StoreContext'
import { useToast } from '../context/ToastContext'
import { totalsFor } from '../domain/pricing'
import { authorizeCard } from '../services/paymentGateway'
import { tokenizeCard } from '../services/mercadoPago'
import { supabaseEnabled } from '../services/supabaseEnv'
import { formatBRL, onlyDigits } from '../utils/format'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export default function CheckoutPage() {
  const {
    lines, availableLines, selections, subtotal, printHours, clear, cep, setOpen,
    shipping, quotedShipping, shippingQuote, requestShipping, selectShipping,
  } = useCart()
  const { settings, createOrder } = useStore()
  const toast = useToast()
  const [step, setStep] = useState(0)
  const [method, setMethod] = useState('pix')
  const [busy, setBusy] = useState(false)
  const [order, setOrder] = useState(null)
  const [customer, setCustomer] = useState({ name: '', email: '', cpf: '', phone: '' })
  const [address, setAddress] = useState({ cep, street: '', number: '', complement: '', district: '', city: '', state: '' })

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [step, order])

  if (order) {
    return <div className="container-page py-10"><Confirmation order={order} /></div>
  }

  if (!lines.length || lines.length !== availableLines.length) {
    return (
      <div className="container-page py-20 text-center">
        <h1 className="text-2xl font-extrabold">{lines.length ? 'Há itens indisponíveis' : 'Seu carrinho está vazio'}</h1>
        <p className="mt-2 text-muted">{lines.length ? 'Revise o carrinho antes de continuar.' : 'Adicione uma peça para finalizar a compra.'}</p>
        {lines.length ? (
          <button type="button" className="btn btn-primary mt-5" onClick={() => setOpen(true)}>Abrir carrinho</button>
        ) : (
          <Link to="/" className="btn btn-primary mt-5">Ver produtos</Link>
        )}
      </div>
    )
  }

  const cardTotals = totalsFor(subtotal, settings, 'card', quotedShipping)
  const pixTotals = totalsFor(subtotal, settings, 'pix', quotedShipping)
  const totals = step === 2 && method === 'pix' ? pixTotals : cardTotals
  const freeShipping = settings.shipping.freeAbove > 0 && subtotal >= settings.shipping.freeAbove

  /** O serviço recalcula tudo a partir do catálogo: só ids e quantidades são enviados. */
  const place = async (payment, expectedTotal) => {
    try {
      const created = await createOrder({ customer, address, items: selections, payment, expectedTotal, shippingQuote })
      setOrder(created)
      clear()
      toast(created.pix ? `Pedido ${created.number} criado: pague o PIX para confirmar` : `Compra finalizada: pedido ${created.number}`)
    } catch (error) {
      // Cotação vencida ou preço atualizado: busca a cotação de novo para o cliente tentar outra vez.
      if (supabaseEnabled && ['frete_invalido', 'preco_mudou'].includes(error.code)) requestShipping(address.cep)
      throw error
    }
  }

  const run = async (task) => {
    setBusy(true)
    try {
      await task()
    } catch (error) {
      toast(error.message || 'Não foi possível finalizar o pedido.', 'error')
    } finally {
      setBusy(false)
    }
  }

  const payWithPix = (charge) =>
    run(async () => {
      if (supabaseEnabled) {
        await place({ method: 'pix' }, pixTotals.total) // o QR Code real é gerado pelo servidor
        return
      }
      await wait(600)
      await place({ method: 'pix', chargeId: charge.chargeId }, pixTotals.total)
    })

  // Os dados do cartão nunca vão para o nosso servidor: no modo Supabase viram um token do
  // Mercado Pago; na demonstração passam só por authorizeCard. O pedido guarda apenas ids.
  const payWithCard = (cardData, installments) =>
    run(async () => {
      if (supabaseEnabled) {
        const { token, paymentMethodId, issuerId } = await tokenizeCard(cardData, customer.cpf)
        await place({ method: 'card', installments, token, paymentMethodId, issuerId }, cardTotals.total)
        return
      }
      const { authorizationId } = await authorizeCard(cardData)
      await place({ method: 'card', installments, authorizationId }, cardTotals.total)
    })

  // Com o Supabase o frete é cotado para o CEP do endereço antes do pagamento.
  const goToPayment = () =>
    run(async () => {
      if (supabaseEnabled && !freeShipping && !(shipping.result && shipping.cep === onlyDigits(address.cep))) {
        const result = await requestShipping(address.cep)
        if (!result) throw new Error('Não foi possível calcular o frete. Confira o CEP e tente de novo.')
        if (!result.options.length) throw new Error('Ainda não entregamos automaticamente neste CEP. Fale conosco pelo WhatsApp.')
      }
      setStep(2)
    })

  return (
    <div className="container-page grid items-start gap-6 py-8 lg:grid-cols-[1fr_340px]">
      <div className="panel p-4 sm:p-6">
        <h1 className="mb-4 text-2xl font-extrabold">Finalizar compra</h1>
        <Stepper current={step} onBack={setStep} />
        <div key={step} className="tab-in">
          {step === 0 && <CustomerStep value={customer} onChange={setCustomer} onNext={() => setStep(1)} />}
          {step === 1 && <AddressStep value={address} onChange={setAddress} onBack={() => setStep(0)} onNext={goToPayment} busy={busy} />}
          {step === 2 && supabaseEnabled && !freeShipping && (
            <div className="mb-5">
              <ShippingOptions
                result={shipping.result}
                selectedId={shipping.selectedId}
                onSelect={selectShipping}
                productionDays={Math.max(1, Math.ceil(printHours / 16))}
              />
            </div>
          )}
          {step === 2 && (
            <PaymentStep
              method={method}
              onMethod={setMethod}
              totals={cardTotals}
              pixTotal={pixTotals.total}
              busy={busy}
              onBack={() => setStep(1)}
              onPix={payWithPix}
              onCard={payWithCard}
            />
          )}
        </div>
      </div>

      <aside className="panel p-4 sm:p-5 lg:sticky lg:top-36">
        <h2 className="mb-3 font-bold">Resumo do pedido</h2>
        <ul className="mb-4 space-y-2 text-sm">
          {availableLines.map((l) => (
            <li key={l.key} className="flex justify-between gap-3">
              <span className="min-w-0">
                {l.quantity}x {l.product.name}
                <span className="flex items-center gap-1.5 text-xs text-muted"><Swatch filament={l.filament} className="size-3" />{l.filament.name}, {l.scale.label}, {l.finish.infill}%</span>
              </span>
              <span className="spec shrink-0">{formatBRL(l.total)}</span>
            </li>
          ))}
        </ul>
        <OrderSummary totals={totals} />
      </aside>
    </div>
  )
}
