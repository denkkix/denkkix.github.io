import { MessageCircle } from 'lucide-react'
import Logo from './Logo'
import { useStore } from '../../context/StoreContext'
import { whatsappLink } from '../../utils/whatsapp'

export default function Footer() {
  const { settings } = useStore()
  return (
    <footer className="mt-16 border-t border-line bg-surface backdrop-blur-xl">
      <div className="container-page flex flex-col gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Logo />
          <p className="mt-2 text-sm text-muted">{settings.slogan}</p>
        </div>
        <a className="btn btn-ghost" href={whatsappLink(settings.whatsapp, `Olá, ${settings.name}! Preciso de ajuda.`)} target="_blank" rel="noreferrer">
          <MessageCircle className="size-4" /> Suporte no WhatsApp
        </a>
      </div>
    </footer>
  )
}
