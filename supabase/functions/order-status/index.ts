import { buildDeps } from '../_shared/deps.ts'
import { handleOrderStatus } from '../_shared/handlers/orderStatus.ts'

Deno.serve((req) => handleOrderStatus(req, buildDeps()))
