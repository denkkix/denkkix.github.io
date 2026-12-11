import { sha256Hex, timingSafeEqual } from '../crypto.ts'
import { corsFor, errorResponse, HttpError, json, readJson } from '../http.ts'
import type { Deps } from '../types.ts'

/** Acompanhamento do pedido pelo cliente: id + token recebido na criação. */
export async function handleOrderStatus(req: Request, deps: Deps): Promise<Response> {
  const cors = corsFor(req, deps.env.siteUrls)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    if (req.method !== 'POST') throw new HttpError(405, 'metodo', 'Método não permitido.')
    const body = await readJson(req, 1_024)
    const id = typeof body.orderId === 'string' ? body.orderId : ''
    const token = typeof body.accessToken === 'string' ? body.accessToken : ''
    const order = id && token ? await deps.db.getOrder(id) : null
    // Mesma resposta para pedido inexistente e token errado.
    if (!order || !timingSafeEqual(await sha256Hex(token), order.access_token_hash)) {
      throw new HttpError(404, 'nao_encontrado', 'Pedido não encontrado.')
    }
    return json({ status: order.status, code: order.code }, 200, cors)
  } catch (error) {
    return errorResponse(error, cors, deps.log)
  }
}
