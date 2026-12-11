export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message)
  }
}

/** Libera só as origens da loja (SITE_URL, separadas por vírgula). Nunca "*". */
export function corsFor(req: Request, allowed: string[]): Record<string, string> {
  const origin = req.headers.get('origin') ?? ''
  return {
    'Access-Control-Allow-Origin': allowed.includes(origin) ? origin : (allowed[0] ?? 'null'),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers },
  })
}

export function errorResponse(error: unknown, headers: Record<string, string>, log: (msg: string) => void): Response {
  if (error instanceof HttpError) return json({ error: error.message, code: error.code }, error.status, headers)
  log(`erro inesperado: ${error instanceof Error ? error.message : 'desconhecido'}`)
  return json({ error: 'Não foi possível concluir agora. Tente novamente.', code: 'erro_interno' }, 500, headers)
}

export async function readJson(req: Request, maxBytes = 32_768): Promise<Record<string, unknown>> {
  const text = await req.text()
  if (text.length > maxBytes) throw new HttpError(413, 'corpo_grande', 'Requisição grande demais.')
  try {
    const value = JSON.parse(text)
    if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>
  } catch {
    /* cai no erro abaixo */
  }
  throw new HttpError(400, 'json_invalido', 'Corpo da requisição inválido.')
}
