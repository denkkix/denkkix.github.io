import { ShieldCheck } from 'lucide-react'

export default function PrivacyNotice() {
  return (
    <div className="flex gap-3 rounded-xl border border-line bg-surface-2 p-3 text-xs text-muted sm:col-span-2">
      <ShieldCheck className="size-5 shrink-0 text-accent" />
      <div>
        <p>
          <strong className="text-ink">Privacidade (LGPD).</strong> Usamos nome, e-mail, CPF, WhatsApp e endereço
          somente para processar e entregar este pedido.
        </p>
        <details className="mt-1">
          <summary className="font-semibold text-accent">Como seus dados são tratados</summary>
          <ul className="mt-1 list-disc space-y-1 pl-4">
            <li>Nesta demonstração, os dados do pedido ficam salvos apenas neste navegador.</li>
            <li>O CEP é enviado ao serviço ViaCEP para preencher o endereço.</li>
            <li>Dados de cartão não são salvos.</li>
            <li>Para consultar, corrigir ou excluir seus dados, fale com a loja pelo WhatsApp.</li>
          </ul>
        </details>
      </div>
    </div>
  )
}
