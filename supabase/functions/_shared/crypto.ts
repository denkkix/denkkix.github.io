const encoder = new TextEncoder()

const toHex = (buffer: ArrayBuffer | Uint8Array): string =>
  [...new Uint8Array(buffer instanceof Uint8Array ? buffer : buffer)].map((b) => b.toString(16).padStart(2, '0')).join('')

export async function sha256Hex(text: string): Promise<string> {
  return toHex(await crypto.subtle.digest('SHA-256', encoder.encode(text)))
}

export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(message)))
}

/** Compara em tempo constante em relação ao conteúdo (o tamanho entra no resultado). */
export function timingSafeEqual(a: string, b: string): boolean {
  const x = encoder.encode(a)
  const y = encoder.encode(b)
  let diff = x.length ^ y.length
  for (let i = 0; i < Math.max(x.length, y.length); i += 1) diff |= (x[i] ?? 0) ^ (y[i] ?? 0)
  return diff === 0
}

export function randomToken(bytes = 32): string {
  const buffer = new Uint8Array(bytes)
  crypto.getRandomValues(buffer)
  return toHex(buffer)
}

/** Dígitos aleatórios de `length` posições, sem zero à esquerda. */
export function randomDigits(length: number): string {
  const buffer = new Uint32Array(length)
  crypto.getRandomValues(buffer)
  return [...buffer].map((n, i) => (i === 0 ? 1 + (n % 9) : n % 10)).join('')
}
