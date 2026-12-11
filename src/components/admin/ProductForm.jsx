import { useState } from 'react'
import { Plus, Trash2, Upload, X } from 'lucide-react'
import { Modal } from '../ui/Overlay'
import Field from '../ui/Field'
import Swatch from '../ui/Swatch'
import ProductImage from '../store/ProductImage'
import { ART_LABELS } from '../store/ProductArt'
import { useStore } from '../../context/StoreContext'
import { useToast } from '../../context/ToastContext'
import { storeService } from '../../services/storeService'
import { supabaseEnabled } from '../../services/supabaseEnv'
import { createId } from '../../utils/id'

const toNumber = (value) => Number(String(value).replace(',', '.'))
const textOf = (value) => String(value ?? '')

export default function ProductForm({ product, onClose }) {
  const { settings, saveProduct } = useStore()
  const toast = useToast()
  const [errors, setErrors] = useState({})
  const [url, setUrl] = useState('')
  const [form, setForm] = useState(() =>
    product
      ? structuredClone(product)
      : {
          name: '', description: '', category: settings.categories[0], basePrice: '', printHours: '', weightGrams: '',
          dimensionsCm: { length: '', width: '', height: '' },
          layerHeightMm: 0.2, images: [], filamentIds: null, defaultFilamentId: settings.filaments[0]?.id ?? '',
          scales: structuredClone(settings.defaultScales), customizable: true,
        },
  )

  const set = (key, value) => setForm((f) => ({ ...f, [key]: value }))
  // Produtos salvos antes do frete real não têm medidas.
  const dims = form.dimensionsCm ?? { length: '', width: '', height: '' }
  const setDim = (key, value) => set('dimensionsCm', { ...dims, [key]: value })
  const bind = (key) => ({ className: 'input', value: form[key], onChange: (e) => set(key, e.target.value) })
  const allowed = settings.filaments.filter((f) => !form.filamentIds || form.filamentIds.includes(f.id))

  const toggleFilament = (id) => {
    const current = form.filamentIds ?? settings.filaments.map((f) => f.id)
    set('filamentIds', current.includes(id) ? current.filter((x) => x !== id) : [...current, id])
  }

  const setScale = (index, key, value) => set('scales', form.scales.map((s, i) => (i === index ? { ...s, [key]: value } : s)))
  const addImage = (src) => setForm((f) => ({ ...f, images: [...f.images, src] }))

  const addUrl = () => {
    if (!/^(https?:\/\/|data:image\/)/i.test(url.trim())) {
      setErrors((e) => ({ ...e, url: 'Use um endereço que comece com https://' }))
      return
    }
    addImage(url.trim())
    setUrl('')
    setErrors((e) => ({ ...e, url: undefined }))
  }

  const upload = async (event) => {
    const files = [...event.target.files]
    event.target.value = ''
    for (const file of files) {
      try {
        addImage(await storeService.media.uploadImage(file))
      } catch (error) {
        toast(error.message, 'error')
      }
    }
  }

  const submit = async (event) => {
    event.preventDefault()
    const next = {}
    if (!textOf(form.name).trim()) next.name = 'Informe o nome.'
    if (!textOf(form.category).trim()) next.category = 'Informe a categoria.'
    if (!(toNumber(form.basePrice) > 0)) next.basePrice = 'Informe um preço maior que zero.'
    if (!(toNumber(form.printHours) > 0)) next.printHours = 'Informe as horas.'
    if (!(toNumber(form.weightGrams) > 0)) next.weightGrams = 'Informe o peso.'
    if (!(toNumber(form.layerHeightMm) > 0)) next.layerHeightMm = 'Ex.: 0,2'
    if (supabaseEnabled && ['length', 'width', 'height'].some((k) => !(toNumber(dims[k]) > 0))) next.dimensions = 'Informe comprimento, largura e altura (cm) para calcular o frete.'
    if (!allowed.length) next.filaments = 'Marque pelo menos um filamento.'
    if (!form.scales.length || form.scales.some((s) => !textOf(s.label).trim() || !(toNumber(s.percent) > 0) || !(toNumber(s.surchargePercent) >= 0))) {
      next.scales = 'Cada tamanho precisa de nome, escala acima de 0 e acréscimo de 0 ou mais.'
    }
    setErrors(next)
    if (Object.keys(next).length) {
      toast('Revise os campos destacados', 'error')
      return
    }
    try {
      await saveProduct({
        ...form,
        name: form.name.trim(),
        description: textOf(form.description).trim(),
        category: form.category.trim(),
        basePrice: toNumber(form.basePrice),
        printHours: toNumber(form.printHours),
        weightGrams: toNumber(form.weightGrams),
        layerHeightMm: toNumber(form.layerHeightMm),
        dimensionsCm: {
          length: toNumber(dims.length) || 10,
          width: toNumber(dims.width) || 10,
          height: toNumber(dims.height) || 10,
        },
        defaultFilamentId: allowed.some((f) => f.id === form.defaultFilamentId) ? form.defaultFilamentId : allowed[0].id,
        scales: form.scales.map((s) => ({ ...s, label: s.label.trim(), percent: toNumber(s.percent), surchargePercent: toNumber(s.surchargePercent) })),
      })
      toast('Produto salvo')
      onClose()
    } catch (error) {
      toast(error.message, 'error')
    }
  }

  const previewFilament = allowed.find((f) => f.id === form.defaultFilamentId) ?? allowed[0]
  const errorText = (key) => errors[key] && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{errors[key]}</p>

  return (
    <Modal
      title={product ? 'Editar produto' : 'Novo produto'}
      onClose={onClose}
      size="max-w-2xl"
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="submit" form="product-form" className="btn btn-primary">Salvar produto</button>
        </div>
      }
    >
      <form id="product-form" onSubmit={submit} noValidate className="grid grid-cols-6 gap-4">
        <Field label="Nome" error={errors.name} className="col-span-6"><input maxLength={100} {...bind('name')} /></Field>
        <Field label="Descrição" className="col-span-6"><textarea rows={3} maxLength={500} {...bind('description')} /></Field>
        <Field label="Categoria" error={errors.category} hint="Escolha ou digite uma nova." className="col-span-6 sm:col-span-3">
          <input list="categories" maxLength={40} {...bind('category')} />
        </Field>
        <datalist id="categories">{settings.categories.map((c) => <option key={c} value={c} />)}</datalist>
        <Field label="Preço base (R$)" error={errors.basePrice} className="col-span-6 sm:col-span-3"><input inputMode="decimal" {...bind('basePrice')} /></Field>
        <Field label="Impressão (horas)" error={errors.printHours} className="col-span-2"><input inputMode="decimal" {...bind('printHours')} /></Field>
        <Field label="Peso (gramas)" error={errors.weightGrams} className="col-span-2"><input inputMode="decimal" {...bind('weightGrams')} /></Field>
        <Field label="Camada (mm)" error={errors.layerHeightMm} className="col-span-2"><input inputMode="decimal" {...bind('layerHeightMm')} /></Field>

        <Field label="Comprimento (cm)" error={errors.dimensions} className="col-span-2"><input inputMode="decimal" value={dims.length} onChange={(e) => setDim('length', e.target.value)} className="input" /></Field>
        <Field label="Largura (cm)" className="col-span-2"><input inputMode="decimal" value={dims.width} onChange={(e) => setDim('width', e.target.value)} className="input" /></Field>
        <Field label="Altura (cm)" className="col-span-2"><input inputMode="decimal" value={dims.height} onChange={(e) => setDim('height', e.target.value)} className="input" /></Field>
        <p className="col-span-6 -mt-2 text-xs text-muted">Medidas da peça a 100%. O frete usa estas medidas e o peso, ajustados pelo tamanho escolhido.</p>

        <fieldset className="col-span-6">
          <legend className="mb-2 text-sm font-semibold">Imagens (a primeira é a capa)</legend>
          <div className="flex flex-wrap gap-2">
            {form.images.map((src, index) => (
              <div key={index} className="relative">
                <ProductImage src={src} alt={`Imagem ${index + 1}`} filament={previewFilament} className="size-20 rounded-xl border border-line" />
                <button type="button" aria-label={`Remover imagem ${index + 1}`} onClick={() => set('images', form.images.filter((_, i) => i !== index))} className="absolute -right-1.5 -top-1.5 grid size-6 place-items-center rounded-full bg-ink text-bg">
                  <X className="size-3.5" />
                </button>
              </div>
            ))}
            <label className="grid size-20 cursor-pointer place-items-center rounded-xl border border-dashed border-line-strong text-xs text-muted hover:border-accent focus-within:outline-2 focus-within:outline-accent">
              <span className="flex flex-col items-center gap-1"><Upload className="size-5" /> Enviar foto</span>
              <input type="file" accept="image/*" multiple className="sr-only" onChange={upload} />
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <input className="input" aria-label="URL da imagem" placeholder="Ou cole a URL de uma imagem" value={url} onChange={(e) => setUrl(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addUrl())} />
            <button type="button" className="btn btn-ghost" onClick={addUrl}>Adicionar</button>
          </div>
          {errorText('url')}
          <select className="input mt-2" aria-label="Adicionar ilustração" value="" onChange={(e) => e.target.value && addImage(`art:${e.target.value}:front`)}>
            <option value="">Ou use uma ilustração que muda de cor…</option>
            {Object.entries(ART_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </fieldset>

        <fieldset className="col-span-6">
          <legend className="mb-2 text-sm font-semibold">Filamentos permitidos</legend>
          <label className="mb-2 flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" checked={!form.filamentIds} onChange={(e) => set('filamentIds', e.target.checked ? null : settings.filaments.map((f) => f.id))} />
            Todos, inclusive os que forem cadastrados depois
          </label>
          {form.filamentIds && (
            <div className="grid gap-1.5 sm:grid-cols-2">
              {settings.filaments.map((f) => (
                <label key={f.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={form.filamentIds.includes(f.id)} onChange={() => toggleFilament(f.id)} />
                  <Swatch filament={f} className="size-4" />
                  {f.name}
                </label>
              ))}
            </div>
          )}
          {errorText('filaments')}
        </fieldset>

        <Field label="Filamento padrão" className="col-span-6">
          <select {...bind('defaultFilamentId')}>
            {allowed.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </select>
        </Field>

        <fieldset className="col-span-6">
          <legend className="mb-2 text-sm font-semibold">Opções de escala</legend>
          <div className="mb-1 grid grid-cols-[1fr_1fr_1fr_2.5rem] gap-2 text-xs text-muted">
            <span>Nome</span><span>Escala (%)</span><span>Acréscimo (%)</span><span />
          </div>
          {form.scales.map((scale, index) => (
            <div key={scale.id} className="mb-2 grid grid-cols-[1fr_1fr_1fr_2.5rem] gap-2">
              <input className="input" aria-label="Nome do tamanho" maxLength={12} value={scale.label} onChange={(e) => setScale(index, 'label', e.target.value)} />
              <input className="input" aria-label="Escala em porcentagem" inputMode="decimal" value={scale.percent} onChange={(e) => setScale(index, 'percent', e.target.value)} />
              <input className="input" aria-label="Acréscimo no preço em porcentagem" inputMode="decimal" value={scale.surchargePercent} onChange={(e) => setScale(index, 'surchargePercent', e.target.value)} />
              <button type="button" className="icon-btn self-center" aria-label={`Remover tamanho ${scale.label}`} onClick={() => set('scales', form.scales.filter((_, i) => i !== index))}>
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
          <button type="button" className="btn btn-ghost" onClick={() => set('scales', [...form.scales, { id: createId('esc'), label: '', percent: 100, surchargePercent: 0 }])}>
            <Plus className="size-4" /> Adicionar tamanho
          </button>
          {errorText('scales')}
        </fieldset>

        <label className="col-span-6 flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" className="size-4 accent-primary" checked={form.customizable} onChange={(e) => set('customizable', e.target.checked)} />
          Aceita gravação ou personalização (mostra o selo “Customizável”)
        </label>
      </form>
    </Modal>
  )
}
