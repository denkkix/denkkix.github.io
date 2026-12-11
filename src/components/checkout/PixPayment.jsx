import { useEffect, useRef, useState } from 'react'
import { Copy, RefreshCw, Timer } from 'lucide-react'
import FakeQr from './FakeQr'
import { useToast } from '../../context/ToastContext'
import { formatBRL } from '../../utils/format'

export function useCountdown(expiresAt) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    setNow(Date.now())
    const interval = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(interval)
  }, [expiresAt])
  return Math.max(0, Math.ceil((expiresAt - now) / 1000))
}

export default function PixPayment({ charge, seconds, totalSeconds, onRenew }) {
  const toast = useToast()
  const input = useRef(null)
  const expired = seconds === 0
  const clock = `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(charge.code)
      toast('Código PIX copiado')
    } catch {
      // Reserva para contextos sem a API de área de transferência
      input.current.select()
      const ok = document.execCommand('copy')
      toast(ok ? 'Código PIX copiado' : 'Não foi possível copiar. Selecione o código e copie.', ok ? 'success' : 'error')
    }
  }

  return (
    <div className="flex flex-col items-center gap-4 text-center">
      <div className="w-full max-w-48">
        <p className="mb-1.5 flex items-center justify-center gap-2 text-sm">
          <Timer className="size-4 text-accent" />
          {expired ? 'Código expirado' : 'Expira em'}
          {!expired && <span className="spec font-bold" data-testid="pix-timer">{clock}</span>}
        </p>
        <div className="h-1 overflow-hidden rounded-full bg-line">
          <div className="h-full bg-secondary transition-all duration-500" style={{ width: `${Math.min(100, (seconds / totalSeconds) * 100)}%` }} />
        </div>
      </div>

      {expired ? (
        <button type="button" className="btn btn-ghost" onClick={onRenew}><RefreshCw className="size-4" /> Gerar novo código</button>
      ) : (
        <>
          <FakeQr seed={charge.code} />
          <p className="text-sm text-muted">
            Valor com desconto: <strong className="spec text-ink">{formatBRL(charge.amount)}</strong>. Simulação: nenhum valor é cobrado.
          </p>
          <div className="w-full text-left">
            <label htmlFor="pix-code" className="mb-1.5 block text-sm font-bold">PIX Copia e Cola</label>
            <div className="flex gap-2">
              <input id="pix-code" ref={input} readOnly value={charge.code} className="input spec !text-xs" onFocus={(e) => e.target.select()} />
              <button type="button" className="btn btn-ghost" onClick={copy}><Copy className="size-4" /> Copiar</button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
