import { useEffect, useRef, useState } from 'react'
import { Plus, RotateCcw, Save, Trash2, Upload } from 'lucide-react'
import Field from '../ui/Field'
import Swatch from '../ui/Swatch'
import { ConfirmDialog } from '../ui/Overlay'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { storeService } from '../../services/storeService'
import { createId } from '../../utils/id'
import { onlyDigits } from '../../utils/format'
import { applyColors, readableTextOn } from '../../utils/theme'

const toNumber = (value) => Number(String(value).replace(',', '.'))

export default function AppearanceTab() {
  const [version, setVersion] = useState(0)
  // A "key" recria o formulário depois de restaurar o padrão.
  return <AppearanceForm key={version} onReset={() => setVersion((v) => v + 1)} />
}

function ImageField({ label, value, onChange, hint, maxSize }) {
  const toast = useToast()
  const upload = async (event) => {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    try {
      onChange(await storeService.media.uploadImage(file, maxSize))
    } catch (error) {
      toast(error.message, 'error')
    }
  }
  const isUpload = value.startsWith('data:')

  return (
    <div>
      <Field label={label} hint={hint}>
        <input className="input" placeholder={isUpload ? 'Imagem enviada do computador' : 'https://'} value={isUpload ? '' : value} onChange={(e) => onChange(e.target.value)} />
      </Field>
      <div className="mt-2 flex items-center gap-2">
        {value && <img src={value} alt={`Prévia: ${label}`} className="size-11 rounded-lg border border-line object-cover" />}
        <label className="btn btn-ghost cursor-pointer focus-within:outline-2 focus-within:outline-accent">
          <Upload className="size-4" /> Enviar arquivo
          <input type="file" accept="image/*" className="sr-only" onChange={upload} />
        </label>
        {value && <button type="button" className="btn btn-ghost" onClick={() => onChange('')}>Remover</button>}
      </div>
    </div>
  )
}

function AppearanceForm({ onReset }) {
  const { settings, saveSettings, resetSettings } = useStore()
  const toast = useToast()
  const [draft, setDraft] = useState(() => structuredClone(settings))
  const [confirmReset, setConfirmReset] = useState(false)
  const [error, setError] = useState('')
  const saved = useRef(settings)
  saved.current = settings

  // Preview imediato: as cores do rascunho valem em toda a página (variáveis CSS).
  useEffect(() => {
    applyColors(draft.primaryColor, draft.secondaryColor)
  }, [draft.primaryColor, draft.secondaryColor])

  // Ao sair sem salvar, volta para as cores gravadas.
  useEffect(
    () => () => applyColors(saved.current.primaryColor, saved.current.secondaryColor),
    [],
  )

  const set = (key, value) => setDraft((d) => ({ ...d, [key]: value }))
  const setIn = (group, key, value) => setDraft((d) => ({ ...d, [group]: { ...d[group], [key]: value } }))
  const setFilament = (id, key, value) =>
    setDraft((d) => ({ ...d, filaments: d.filaments.map((f) => (f.id === id ? { ...f, [key]: value } : f)) }))

  const addFilament = () =>
    set('filaments', [
      ...draft.filaments,
      { id: createId('fil'), name: '', material: 'PLA+', hex: '#e23d5b', multiplier: 1, finish: 'fosco', inStock: true },
    ])

  const submit = async (event) => {
    event.preventDefault()
    const fail = (message) => {
      setError(message)
      toast(message, 'error')
    }
    const flatFee = toNumber(draft.shipping.flatFee)
    const freeAbove = toNumber(draft.shipping.freeAbove)
    if (!draft.name.trim()) return fail('Informe o nome da loja.')
    if (onlyDigits(draft.whatsapp).length < 12) return fail('O WhatsApp precisa de DDI, DDD e número. Ex.: 5511999999999.')
    if (!(flatFee >= 0) || !(freeAbove >= 0)) return fail('Frete e valor mínimo devem ser números iguais ou maiores que zero.')
    if (draft.filaments.some((f) => !f.name.trim() || !(toNumber(f.multiplier) > 0))) {
      return fail('Cada filamento precisa de nome e multiplicador maior que zero.')
    }
    setError('')
    try {
      await saveSettings({
        ...draft,
        name: draft.name.trim(),
        whatsapp: onlyDigits(draft.whatsapp),
        shipping: { flatFee, freeAbove },
        filaments: draft.filaments.map((f) => ({ ...f, name: f.name.trim(), material: f.material.trim() || 'PLA+', multiplier: toNumber(f.multiplier) })),
      })
      toast('Alterações salvas')
    } catch (e) {
      fail(e.message)
    }
  }

  const colorField = (key, label) => (
    <Field label={label}>
      <input type="color" className="h-11 w-full cursor-pointer rounded-xl border border-line bg-surface-2 p-1" value={draft[key]} onChange={(e) => set(key, e.target.value)} />
    </Field>
  )

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <h1 className="text-2xl font-extrabold">Aparência e loja</h1>

      <section className="panel grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Marca</h2>
        <Field label="Nome da loja"><input className="input" maxLength={40} value={draft.name} onChange={(e) => set('name', e.target.value)} /></Field>
        <Field label="Slogan"><input className="input" maxLength={80} value={draft.slogan} onChange={(e) => set('slogan', e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          {colorField('primaryColor', 'Cor principal')}
          {colorField('secondaryColor', 'Cor secundária')}
        </div>
        <div className="flex flex-wrap items-end gap-2" aria-label="Prévia das cores" role="group">
          <span className="btn" style={{ background: draft.primaryColor, color: readableTextOn(draft.primaryColor) }}>Principal</span>
          <span className="btn" style={{ background: draft.secondaryColor, color: readableTextOn(draft.secondaryColor) }}>Secundária</span>
          <span className="spec text-xs text-muted">{draft.primaryColor}</span>
        </div>
        <p className="text-xs text-muted sm:col-span-2">As cores já aparecem no painel e em toda a loja enquanto você escolhe. Salve para mantê-las.</p>
        <ImageField label="Logotipo" value={draft.logoUrl} onChange={(v) => set('logoUrl', v)} maxSize={256} />
      </section>

      <section className="panel grid gap-4 p-5 sm:grid-cols-3">
        <h2 className="font-bold sm:col-span-3">Contato e frete</h2>
        <Field label="WhatsApp da loja" hint="DDI + DDD + número"><input className="input spec" inputMode="tel" value={draft.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></Field>
        <Field label="Frete fixo (R$)"><input className="input spec" inputMode="decimal" value={draft.shipping.flatFee} onChange={(e) => setIn('shipping', 'flatFee', e.target.value)} /></Field>
        <Field label="Frete grátis a partir de (R$)" hint="0 desativa"><input className="input spec" inputMode="decimal" value={draft.shipping.freeAbove} onChange={(e) => setIn('shipping', 'freeAbove', e.target.value)} /></Field>
      </section>

      <section className="panel grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-bold sm:col-span-2">Banner principal</h2>
        <Field label="Título" className="sm:col-span-2"><input className="input" maxLength={90} value={draft.hero.title} onChange={(e) => setIn('hero', 'title', e.target.value)} /></Field>
        <Field label="Texto de apoio" className="sm:col-span-2"><textarea rows={2} maxLength={220} className="input" value={draft.hero.subtitle} onChange={(e) => setIn('hero', 'subtitle', e.target.value)} /></Field>
        <Field label="Botão de produtos"><input className="input" maxLength={40} value={draft.hero.primaryCta} onChange={(e) => setIn('hero', 'primaryCta', e.target.value)} /></Field>
        <Field label="Botão de encomenda"><input className="input" maxLength={40} value={draft.hero.secondaryCta} onChange={(e) => setIn('hero', 'secondaryCta', e.target.value)} /></Field>
        <div className="sm:col-span-2">
          <ImageField label="Imagem do banner" hint="Sem imagem, o banner mostra a animação de impressão." value={draft.hero.imageUrl} onChange={(v) => setIn('hero', 'imageUrl', v)} maxSize={1200} />
        </div>
      </section>

      <section className="panel p-5">
        <h2 className="font-bold">Filamentos em estoque</h2>
        <p className="mb-4 text-sm text-muted">Desmarque “Em estoque” para esconder uma cor sem apagá-la. O multiplicador vezes o preço base dá o preço da peça.</p>
        <ul className="space-y-3">
          {draft.filaments.map((f) => (
            <li key={f.id} className="grid grid-cols-[3rem_1fr_5rem] items-center gap-2 rounded-xl border border-line bg-surface-2 p-3 md:grid-cols-[3rem_1fr_6rem_6rem_8rem_8rem_2.5rem]" data-testid="filament-row">
              <label className="relative grid place-items-center">
                <Swatch filament={f} className="size-10" />
                <input type="color" aria-label={`Cor de ${f.name || 'novo filamento'}`} className="absolute inset-0 size-full cursor-pointer opacity-0" value={f.hex} onChange={(e) => setFilament(f.id, 'hex', e.target.value)} />
              </label>
              <input className="input" aria-label="Nome do filamento" placeholder="Ex.: PLA+ Vermelho" maxLength={40} value={f.name} onChange={(e) => setFilament(f.id, 'name', e.target.value)} />
              <input className="input spec" aria-label="Multiplicador de preço" inputMode="decimal" value={f.multiplier} onChange={(e) => setFilament(f.id, 'multiplier', e.target.value)} />
              <input className="input col-span-3 md:col-span-1" aria-label="Material" placeholder="PLA+" maxLength={12} value={f.material} onChange={(e) => setFilament(f.id, 'material', e.target.value)} />
              <select className="input col-span-3 md:col-span-1" aria-label="Textura" value={f.finish} onChange={(e) => setFilament(f.id, 'finish', e.target.value)}>
                <option value="fosco">Fosco</option>
                <option value="brilho">Brilhante</option>
                <option value="carbono">Carbono</option>
              </select>
              <label className="col-span-2 flex items-center gap-2 text-sm md:col-span-1">
                <input type="checkbox" className="size-4 accent-primary" checked={f.inStock} onChange={(e) => setFilament(f.id, 'inStock', e.target.checked)} />
                Em estoque
              </label>
              <button type="button" className="icon-btn justify-self-end" aria-label={`Remover ${f.name || 'filamento'}`} onClick={() => set('filaments', draft.filaments.filter((x) => x.id !== f.id))}>
                <Trash2 className="size-4" />
              </button>
            </li>
          ))}
        </ul>
        <button type="button" className="btn btn-ghost mt-3" onClick={addFilament}><Plus className="size-4" /> Adicionar filamento</button>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-bg/85 p-4 backdrop-blur-xl sm:mx-0 sm:rounded-2xl sm:border">
        {error && <p className="mr-auto w-full text-sm font-semibold text-red-600 sm:w-auto dark:text-red-400" role="alert">{error}</p>}
        <button type="button" className="btn btn-ghost flex-1 !px-3 sm:flex-none" onClick={() => setConfirmReset(true)}><RotateCcw className="size-4" /> Restaurar padrão</button>
        <button type="submit" className="btn btn-primary flex-1 !px-3 sm:flex-none"><Save className="size-4" /> Salvar alterações</button>
      </div>

      {confirmReset && (
        <ConfirmDialog
          title="Restaurar padrão"
          message="Marca, banner, frete e filamentos voltam aos valores do arquivo storeConfig.ts. Produtos e pedidos não mudam."
          confirmLabel="Restaurar"
          onClose={() => setConfirmReset(false)}
          onConfirm={async () => {
            await resetSettings()
            toast('Configurações restauradas')
            onReset()
          }}
        />
      )}
    </form>
  )
}
