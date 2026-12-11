import { useStore } from '../../context/StoreContext'

export default function Logo() {
  const { settings } = useStore()
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      {settings.logoUrl ? (
        <img src={settings.logoUrl} alt="" className="size-9 shrink-0 rounded-lg object-contain" />
      ) : (
        // Símbolo padrão: três camadas impressas
        <svg viewBox="0 0 36 36" className="size-9 shrink-0" aria-hidden="true">
          <rect x="3" y="24" width="30" height="8" rx="4" fill="var(--brand-primary)" />
          <rect x="7" y="14" width="22" height="8" rx="4" fill="var(--brand-primary)" opacity="0.75" />
          <rect x="11" y="4" width="14" height="8" rx="4" fill="var(--brand-secondary)" />
        </svg>
      )}
      <span className="truncate text-lg font-extrabold leading-tight tracking-tight">{settings.name}</span>
    </span>
  )
}
