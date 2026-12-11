import { buildDeps } from '../_shared/deps.ts'
import { handleMpWebhook } from '../_shared/handlers/mpWebhook.ts'

Deno.serve((req) => handleMpWebhook(req, buildDeps()))
