import { useEffect, useRef, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import Field from '../ui/Field'
import { lookupCep } from '../../services/viacep'
import { UF_LIST, validateAddress } from '../../domain/validators'
import { maskCEP, onlyDigits } from '../../utils/format'

export default function AddressStep({ value, onChange, onNext, onBack, busy = false }) {
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState({ loading: false, message: '' })
  const latest = useRef(value)
  latest.current = value
  const lastLookup = useRef(value.street ? onlyDigits(value.cep) : '')

  const cep = onlyDigits(value.cep)

  useEffect(() => {
    if (cep.length !== 8 || cep === lastLookup.current) return undefined
    let active = true
    setStatus({ loading: true, message: 'Buscando endereço…' })
    lookupCep(cep)
      .then((found) => {
        if (!active) return
        lastLookup.current = cep
        if (!found) {
          setStatus({ loading: false, message: 'CEP não encontrado. Confira ou preencha o endereço.' })
          return
        }
        onChange({ ...latest.current, ...found })
        setErrors({})
        setStatus({ loading: false, message: 'Endereço preenchido pelo CEP.' })
      })
      .catch(() => {
        if (active) setStatus({ loading: false, message: 'Não foi possível consultar o CEP. Preencha o endereço.' })
      })
    return () => {
      active = false
    }
  }, [cep])

  const bind = (key, mask) => ({
    className: 'input',
    value: value[key],
    onChange: (e) => onChange({ ...value, [key]: mask ? mask(e.target.value) : e.target.value }),
  })

  const submit = (event) => {
    event.preventDefault()
    const next = validateAddress(value)
    setErrors(next)
    if (!Object.keys(next).length) onNext()
  }

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-6 gap-4">
      <Field label="CEP" error={errors.cep} className="col-span-6 sm:col-span-3"><input inputMode="numeric" autoComplete="postal-code" placeholder="00000-000" {...bind('cep', maskCEP)} /></Field>
      <p className="col-span-6 flex items-center gap-2 text-sm text-muted sm:col-span-3 sm:pt-7" role="status">
        {status.loading && <LoaderCircle className="size-4 animate-spin" />}
        {status.message}
      </p>
      <Field label="Rua" error={errors.street} className="col-span-6"><input maxLength={120} autoComplete="address-line1" {...bind('street')} /></Field>
      <Field label="Número" error={errors.number} className="col-span-2"><input maxLength={12} {...bind('number')} /></Field>
      <Field label="Complemento" className="col-span-4"><input maxLength={60} placeholder="Opcional" {...bind('complement')} /></Field>
      <Field label="Bairro" error={errors.district} className="col-span-6 sm:col-span-2"><input {...bind('district')} /></Field>
      <Field label="Cidade" error={errors.city} className="col-span-4 sm:col-span-3"><input autoComplete="address-level2" {...bind('city')} /></Field>
      <Field label="Estado" error={errors.state} className="col-span-2 sm:col-span-1">
        <select {...bind('state')}>
          <option value="">UF</option>
          {UF_LIST.map((uf) => <option key={uf}>{uf}</option>)}
        </select>
      </Field>
      <button type="button" className="btn btn-ghost col-span-2" onClick={onBack}>Voltar</button>
      <button type="submit" className="btn btn-primary col-span-4" disabled={busy}>{busy ? 'Calculando o frete…' : 'Continuar para pagamento'}</button>
    </form>
  )
}
