import { useState } from 'react'
import { ImageOff } from 'lucide-react'
import ProductArt from './ProductArt'

/** Mostra uma foto (URL/Base64) ou uma ilustração "art:<nome>:<vista>". */
export default function ProductImage({ src, alt, filament, className = '' }) {
  const [failed, setFailed] = useState(null)

  if (src?.startsWith('art:')) {
    const [, art, view] = src.split(':')
    return (
      <div className={`plate ${className}`}>
        <ProductArt art={art} view={view} color={filament?.hex} finish={filament?.finish} label={alt} />
      </div>
    )
  }

  if (!src || failed === src) {
    return (
      <div className={`plate grid place-items-center text-muted ${className}`} role="img" aria-label={`${alt} (sem imagem)`}>
        <ImageOff className="size-1/4 max-h-10 max-w-10" />
      </div>
    )
  }

  return (
    <div className={`overflow-hidden bg-surface-2 ${className}`}>
      <img src={src} alt={alt} loading="lazy" onError={() => setFailed(src)} className="size-full object-cover" />
    </div>
  )
}
