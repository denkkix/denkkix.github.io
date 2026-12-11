import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { Modal } from '../ui/Overlay'
import Field from '../ui/Field'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { maskPhone, onlyDigits } from '../../utils/format'
import { whatsappLink } from '../../utils/whatsapp'

export default function CustomOrderModal({ onClose }) {
  const { settings, createQuote } = useStore()
  const toast = useToast()
  const stock = settings.filaments.filter((f) => f.inStock)
  const [form, setForm] = useState({ name: '', phone: '', filament: stock[0]?.name ?? '', size: '', idea: '', link: '' })
  const [errors, setErrors] = useState({})
  const [sent, setSent] = useState(null)
  const bind = (key, mask) => ({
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
    try {
      await createQuote({ ...form })
      toast('Pedido de orçamento registrado')
      setSent([
        `Olá, ${settings.name}! Quero uma encomenda personalizada.`,
        `Nome: ${form.name}`,
        `Ideia: ${form.idea}`,
        `Filamento: ${form.filament}`,
        form.size && `Tamanho aproximado: ${form.size}`,
        form.link && `Referência: ${form.link}`,
      ].filter(Boolean).join('\n'))
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  return (
    <Modal title="Encomenda personalizada" onClose={onClose}>
      {sent ? (
        <div className="space-y-4 text-center">
          <p className="font-semibold">Recebemos sua ideia.</p>
          <p className="text-sm text-muted">Envie também pelo WhatsApp para combinar fotos, prazo e valor.</p>
          <a className="btn btn-primary w-full" href={whatsappLink(settings.whatsapp, sent)} target="_blank" rel="noreferrer">
            <MessageCircle className="size-4" /> Enviar pelo WhatsApp
          </a>
          <button type="button" className="btn btn-ghost w-full" onClick={onClose}>Voltar à loja</button>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
          <Field label="Seu nome" error={errors.name}><input className="input" autoComplete="name" {...bind('name')} /></Field>
          <Field label="WhatsApp" error={errors.phone}><input className="input" inputMode="tel" {...bind('phone', maskPhone)} /></Field>
          <Field label="O que você quer imprimir?" error={errors.idea} className="sm:col-span-2">
            <textarea rows={4} maxLength={800} className="input" {...bind('idea')} />
          </Field>
          <Field label="Filamento preferido">
            <select className="input" {...bind('filament')}>
              {stock.map((f) => <option key={f.id}>{f.name}</option>)}
            </select>
          </Field>
          <Field label="Tamanho aproximado"><input className="input" placeholder="Ex.: 15 cm de altura" {...bind('size')} /></Field>
          <Field label="Link de referência (opcional)" className="sm:col-span-2"><input className="input" type="url" placeholder="https://" {...bind('link')} /></Field>
          <button type="submit" className="btn btn-primary sm:col-span-2">Pedir orçamento</button>
        </form>
      )}
    </Modal>
  )
}
