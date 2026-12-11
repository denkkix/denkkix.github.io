import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { Modal } from '../ui/Overlay'
import Field from '../ui/Field'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { maskPhone, onlyDigits } from '../../utils/format'
import { quoteMessage, whatsappLink } from '../../utils/whatsapp'

/** Orçamento rápido: registra o pedido no painel e abre a conversa no WhatsApp. */
export default function QuoteModal({ onClose }) {
  const { settings, createQuote } = useStore()
  const toast = useToast()
  const stock = settings.filaments.filter((f) => f.inStock)
  const [form, setForm] = useState({ name: '', phone: '', idea: '', filament: stock[0]?.name ?? '', size: '' })
  const [errors, setErrors] = useState({})
  const [link, setLink] = useState(null)
  const bind = (key, mask) => ({
    className: 'input',
    value: form[key],
    onChange: (e) => setForm({ ...form, [key]: mask ? mask(e.target.value) : e.target.value }),
  })

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!form.name.trim()) next.name = 'Informe seu nome.'
    if (onlyDigits(form.phone).length < 10) next.phone = 'Informe o WhatsApp com DDD.'
    if (form.idea.trim().length < 10) next.idea = 'Descreva a peça com pelo menos 10 caracteres.'
    setErrors(next)
    if (Object.keys(next).length) return
    const url = whatsappLink(settings.whatsapp, quoteMessage(form, settings.name))
    // Abre antes de qualquer "await" para o navegador não bloquear a janela.
    window.open(url, '_blank', 'noopener,noreferrer')
    setLink(url)
    try {
      await createQuote(form)
      toast('Orçamento registrado')
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  return (
    <Modal title="Encomenda sob medida" onClose={onClose}>
      {link ? (
        <div className="space-y-4 text-center">
          <p className="font-bold">Sua ideia foi registrada.</p>
          <p className="text-sm text-muted">Se o WhatsApp não abriu, use o botão abaixo para enviar a mensagem.</p>
          <a className="btn btn-primary w-full" href={link} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" /> Abrir WhatsApp
          </a>
          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>Voltar à loja</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Seu nome" error={errors.name}><input maxLength={100} autoComplete="name" {...bind('name')} /></Field>
          <Field label="WhatsApp" error={errors.phone}><input inputMode="tel" placeholder="(00) 00000-0000" {...bind('phone', maskPhone)} /></Field>
          <Field label="O que você quer fabricar?" error={errors.idea} className="sm:col-span-2">
            <textarea rows={3} maxLength={600} {...bind('idea')} />
          </Field>
          <Field label="Filamento preferido">
            <select {...bind('filament')}>{stock.map((f) => <option key={f.id}>{f.name}</option>)}</select>
          </Field>
          <Field label="Tamanho aproximado"><input maxLength={60} placeholder="Ex.: 15 cm de altura" {...bind('size')} /></Field>
          <p className="text-xs text-muted sm:col-span-2">Usamos esses dados apenas para responder ao seu orçamento (LGPD).</p>
          <button type="submit" className="btn btn-primary sm:col-span-2">
            <MessageCircle className="size-4" /> Pedir orçamento no WhatsApp
          </button>
        </form>
      )}
    </Modal>
  )
}
