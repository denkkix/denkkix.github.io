import { buildDeps } from '../_shared/deps.ts'
import { handleCreatePayment } from '../_shared/handlers/createPayment.ts'

Deno.serve((req) => handleCreatePayment(req, buildDeps()))
