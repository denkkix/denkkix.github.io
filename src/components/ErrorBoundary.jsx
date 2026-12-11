import { Component } from 'react'

/** Evita a tela em branco: qualquer erro de renderização aparece com a mensagem. */
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('[loja-3d] erro de renderização', error, info?.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="panel max-w-lg space-y-3 p-6" role="alert">
          <h1 className="text-xl font-extrabold">Algo deu errado nesta tela</h1>
          <p className="break-words text-sm text-muted">{String(this.state.error?.message ?? this.state.error)}</p>
          <p className="text-xs text-muted">Detalhes no console do navegador (F12).</p>
          <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>Recarregar</button>
        </div>
      </div>
    )
  }
}
