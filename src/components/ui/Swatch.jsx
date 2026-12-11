/** Amostra de filamento com a cor cadastrada e textura do material. */
export default function Swatch({ filament, className = 'size-4' }) {
  return (
    <span
      aria-hidden="true"
      className={`swatch ${className}`}
      data-finish={filament.finish}
      style={{ '--swatch': filament.hex }}
    />
  )
}

export function SwatchButton({ filament, selected, onClick, size = 'size-10', label }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={label ?? filament.name}
      title={`${filament.name} (${filament.multiplier.toLocaleString('pt-BR')}×)`}
      className="grid place-items-center rounded-full border-2 border-transparent p-0.5 transition duration-200 hover:scale-110 aria-pressed:border-accent"
    >
      <Swatch filament={filament} className={size} />
    </button>
  )
}
