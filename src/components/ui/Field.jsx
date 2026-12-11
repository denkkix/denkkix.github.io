import { cloneElement, useId } from 'react'

/** Rótulo, controle e mensagem de erro, já ligados para leitores de tela. */
export default function Field({ label, error, hint, className = '', children }) {
  const id = useId()
  const message = error || hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold">{label}</label>
      {cloneElement(children, {
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? `${id}-msg` : undefined,
      })}
      {message && (
        <p id={`${id}-msg`} className={`mt-1 text-xs ${error ? 'font-medium text-red-600 dark:text-red-400' : 'text-muted'}`}>
          {message}
        </p>
      )}
    </div>
  )
}
