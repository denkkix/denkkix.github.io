import { useState } from 'react'
import Field from '../ui/Field'
import PrivacyNotice from './PrivacyNotice'
import { validateCustomer } from '../../domain/validators'
import { maskCPF, maskPhone } from '../../utils/format'

export default function CustomerStep({ value, onChange, onNext }) {
  const [errors, setErrors] = useState({})
  const bind = (key, mask) => ({
    className: 'input',
    value: value[key],
    onChange: (e) => onChange({ ...value, [key]: mask ? mask(e.target.value) : e.target.value }),
  })

  const submit = (event) => {
    event.preventDefault()
    const next = validateCustomer(value)
    setErrors(next)
    if (!Object.keys(next).length) onNext()
  }

  return (
    <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Nome completo" error={errors.name} className="sm:col-span-2"><input maxLength={100} autoComplete="name" {...bind('name')} /></Field>
      <Field label="E-mail" error={errors.email} className="sm:col-span-2"><input type="email" autoComplete="email" {...bind('email')} /></Field>
      <Field label="CPF" error={errors.cpf} hint="Ambiente de teste: não precisa ser o seu."><input inputMode="numeric" placeholder="000.000.000-00" {...bind('cpf', maskCPF)} /></Field>
      <Field label="WhatsApp" error={errors.phone}><input inputMode="tel" autoComplete="tel-national" placeholder="(00) 00000-0000" {...bind('phone', maskPhone)} /></Field>
      <PrivacyNotice />
      <button type="submit" className="btn btn-primary sm:col-span-2">Continuar para entrega</button>
    </form>
  )
}
