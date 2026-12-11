import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'

const stack = []
const EXIT_MS = 200

/** Anima a saída, fecha com Esc, prende o foco e trava a rolagem. */
function useDialog(onClose) {
  const ref = useRef(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [closing, setClosing] = useState(false)
  const timer = useRef(null)

  const requestClose = useCallback(() => {
    if (timer.current) return
    setClosing(true)
    timer.current = setTimeout(() => closeRef.current(), EXIT_MS)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  useEffect(() => {
    const token = {}
    const previous = document.activeElement
    stack.push(token)
    document.body.style.overflow = 'hidden'
    ref.current?.focus()

    const onKey = (event) => {
      if (stack.at(-1) !== token) return
      if (event.key === 'Escape') requestClose()
      if (event.key !== 'Tab') return
      const focusable = ref.current.querySelectorAll(
        'a[href], button:not(:disabled), input:not([type=hidden]), select, textarea, summary',
      )
      if (!focusable.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      stack.splice(stack.indexOf(token), 1)
      if (!stack.length) document.body.style.overflow = ''
      previous?.focus?.()
    }
  }, [requestClose])

  return { ref, closing, requestClose }
}

function Header({ id, title, onClose }) {
  return (
    <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-6">
      <h2 id={id} className="text-lg font-extrabold">{title}</h2>
      <button type="button" className="icon-btn" onClick={onClose} aria-label="Fechar">
        <X className="size-5" />
      </button>
    </header>
  )
}

function Shell({ variant, title, onClose, children, footer, size }) {
  const { ref, closing, requestClose } = useDialog(onClose)
  const titleId = useId()
  const drawer = variant === 'drawer'

  return createPortal(
    <div
      data-closing={closing || undefined}
      className={`backdrop fixed inset-0 z-50 flex bg-black/60 backdrop-blur-sm ${drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4'}`}
      onMouseDown={(e) => e.target === e.currentTarget && requestClose()}
    >
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex w-full flex-col border-line bg-solid/92 text-ink shadow-2xl outline-none backdrop-blur-2xl ${
          drawer ? 'drawer-panel h-dvh max-w-md border-l' : `modal-panel max-h-[94dvh] rounded-t-3xl border sm:rounded-3xl ${size}`
        }`}
      >
        <Header id={titleId} title={title} onClose={requestClose} />
        <div className={`min-h-0 flex-1 overflow-y-auto ${drawer ? 'p-4' : 'p-4 sm:p-6'}`}>{children}</div>
        {footer && <footer className={`border-t border-line ${drawer ? 'p-4' : 'px-4 py-3 sm:px-6'}`}>{footer}</footer>}
      </div>
    </div>,
    document.body,
  )
}

export const Modal = ({ size = 'max-w-lg', ...props }) => <Shell variant="modal" size={size} {...props} />
export const Drawer = (props) => <Shell variant="drawer" {...props} />

export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }) {
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" className="btn btn-ghost" onClick={onClose}>Cancelar</button>
          <button type="button" className="btn btn-danger" onClick={onConfirm}>{confirmLabel}</button>
        </div>
      }
    >
      <p className="text-sm text-muted">{message}</p>
    </Modal>
  )
}
