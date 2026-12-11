import { useEffect, useRef } from 'react'
import { Copy, ExternalLink, Timer } from 'lucide-react'
import { useCountdown } from './PixPayment'
import { useToast } from '../../context/ToastContext'
import { storeService } from '../../services/storeService'
import { formatBRL } from '../../utils/format'

const POLL_MS = 5000

/** PIX real: mostra o QR Code do Mercado Pago e consulta o pedido até o webhook confirmar o pagamento. */
export default function PixPending({ order, onStatus }) {
  const { pix } = order
  const toast = useToast()
  const input = useRef(null)
  const seconds = useCountdown(Date.parse(pix.expiresAt) || 0)
  const expired = seconds === 0
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  useEffect(() => {
    let active = true
    const tick = async () => {
      try {
        const status = await storeService.orders.checkStatus(order.id, order.accessToken)
        if (active && status !== order.status) onStatus(status)
      } catch {
        /* sem rede por um instante: tenta de novo no próximo ciclo */
      }
    }
    const timer = setInterval(tick, POLL_MS)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [order.id, order.accessToken, order.status, onStatus])

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(pix.qrCode)
      toast('Código PIX copiado')
    } catch {
      input.current.select()
      const ok = document.execCommand('copy')
      toast(ok ? 'Código PIX copiado' : 'Não foi possível copiar. Selecione o código e copie.', ok ? 'success' : 'error')
    }
  }

  return (
    <section className="panel mt-6 flex flex-col items-center gap-4 p-5 text-center" aria-live="polite" data-testid="pix-pending">
      <h2 className="font-bold">Pague com PIX para confirmar</h2>
      <p className="flex items-center gap-2 text-sm">
        <Timer className="size-4 text-accent" />
        {expired ? 'O código expirou. Faça um novo pedido.' : <>Expira em <span className="spec font-bold">{clock}</span></>}
      </p>
      {!expired && (
        <>
          {pix.qrCodeBase64 && <img src={`data:image/png;base64,${pix.qrCodeBase64}`} alt="QR Code do PIX" className="size-52 rounded-xl bg-white p-2" />}
          <p className="text-sm text-muted">Valor: <strong className="spec text-ink">{formatBRL(order.totals.total)}</strong>. Esta página confirma sozinha quando o pagamento cair.</p>
          <div className="w-full text-left">
            <label htmlFor="pix-real-code" className="mb-1.5 block text-sm font-bold">PIX Copia e Cola</label>
            <div className="flex gap-2">
              <input id="pix-real-code" ref={input} readOnly value={pix.qrCode} className="input spec !text-xs" onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-ghost" onClick={copy}><Copy className="size-4" /> Copiar</button>
            </div>
          </div>
          {pix.ticketUrl && (
            <a href={pix.ticketUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm text-muted underline">
              <ExternalLink className="size-3.5" /> Abrir a página do pagamento
            </a>
          )}
        </>
      )}
    </section>
  )
}
