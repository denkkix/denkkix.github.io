import { useState } from 'react'
import { Link } from 'react-router-dom'
import Field from '../ui/Field'
import Logo from '../layout/Logo'
import { storeService } from '../../services/storeService'
import { supabaseEnabled } from '../../services/supabaseEnv'

export default function AdminLogin({ onLogin }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setBusy(true)
    try {
      if (await storeService.auth.signIn(password, email)) onLogin()
      else setError(supabaseEnabled ? 'E-mail ou senha incorretos, ou esta conta não é de administrador.' : 'Senha incorreta. Confira o storeConfig.')
    } catch {
      setError('Não foi possível entrar agora. Confira sua conexão.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="grid min-h-screen place-items-center p-4">
      <form onSubmit={submit} className="panel w-full max-w-sm space-y-4 p-6">
        <Logo />
        <h1 className="text-xl font-extrabold">Painel Admin</h1>
        {supabaseEnabled && (
          <Field label="E-mail">
            <input type="email" className="input" autoFocus autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} />
          </Field>
        )}
        <Field label="Senha" error={error}>
          <input type="password" className="input" autoFocus={!supabaseEnabled} autoComplete="current-password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} />
        </Field>
        <button type="submit" className="btn btn-primary w-full" disabled={busy}>{busy ? 'Entrando…' : 'Entrar'}</button>
        <Link to="/" className="block text-center text-sm text-muted underline">Voltar à loja</Link>
      </form>
    </div>
  )
}
