import { buildDeps } from '../_shared/deps.ts'
import { handleQuoteShipping } from '../_shared/handlers/quoteShipping.ts'

Deno.serve((req) => handleQuoteShipping(req, buildDeps()))
