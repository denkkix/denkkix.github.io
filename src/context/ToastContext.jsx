import { createContext, useCallback, useContext, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, X } from 'lucide-react'

const ToastContext = createContext(null)

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const counter = useRef(0)

  const dismiss = useCallback((id) => setToasts((list) => list.filter((t) => t.id !== id)), [])

  const toast = useCallback(
    (message, type = 'success') => {
      counter.current += 1
      const id = counter.current
      const duration = type === 'error' ? 6000 : 3200
      setToasts((list) => [...list.slice(-2), { id, message, type, duration }])
      setTimeout(() => dismiss(id), duration)
    },
    [dismiss],
  )

  return (
    <ToastContext.Provider value={toast}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 sm:left-auto sm:right-4 sm:items-end">
        {toasts.map((t) => {
          const error = t.type === 'error'
          const Icon = error ? CircleAlert : CircleCheck
          return (
            <div
              key={t.id}
              role={error ? 'alert' : 'status'}
              className="toast-in pointer-events-auto relative flex w-full max-w-sm items-center gap-3 overflow-hidden rounded-2xl border border-line-strong bg-solid/85 py-3 pl-3 pr-2 text-sm font-semibold text-ink shadow-2xl backdrop-blur-xl"
            >
              <span className={`grid size-8 shrink-0 place-items-center rounded-lg ${error ? 'bg-red-500/15 text-red-500' : 'bg-emerald-500/15 text-emerald-500'}`}>
                <Icon className="size-5" />
              </span>
              <span className="flex-1">{t.message}</span>
              <button type="button" onClick={() => dismiss(t.id)} aria-label="Fechar aviso" className="p-2 text-muted">
                <X className="size-4" />
              </button>
              <span
                aria-hidden="true"
                className={`toast-timer absolute inset-x-0 bottom-0 h-0.5 ${error ? 'bg-red-500' : 'bg-emerald-500'}`}
                style={{ animationDuration: `${t.duration}ms` }}
              />
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)
