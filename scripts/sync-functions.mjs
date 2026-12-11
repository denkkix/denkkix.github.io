#!/usr/bin/env node
/**
 * Copia as regras puras de src/ (preço, frete, status, validação) para
 * supabase/functions/_shared/src/, onde as Edge Functions as importam.
 * O Deno exige a extensão .ts nos imports, então eles são reescritos.
 *
 *   npm run sync:functions        gera os arquivos
 *   npm run check:functions       falha se estiverem desatualizados (CI)
 */
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const FILES = [
  'domain/types.ts', 'domain/pricing.ts', 'domain/sanitize.ts', 'domain/settings.ts', 'domain/shipping.ts',
  'domain/validators.ts', 'domain/orderStatus.ts', 'domain/parcel.ts', 'domain/mpStatus.ts', 'domain/mappers.ts',
  'domain/clean.ts', 'domain/orderItems.ts', 'config/storeConfig.ts', 'utils/format.ts', 'data/seedProducts.ts',
]
const HEADER = '// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.\n'
const check = process.argv.includes('--check')
let stale = 0

for (const file of FILES) {
  const source = readFileSync(join(root, 'src', file), 'utf8')
  const converted = HEADER + source.replace(/(from\s+')(\.{1,2}\/[^']+)(')/g, (m, a, path, c) => (/\.(ts|js)$/.test(path) ? m : `${a}${path}.ts${c}`))
  const target = join(root, 'supabase/functions/_shared/src', file)
  if (check) {
    if (!existsSync(target) || readFileSync(target, 'utf8') !== converted) {
      console.error(`desatualizado: ${file}`)
      stale += 1
    }
    continue
  }
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, converted)
}
if (check) {
  if (stale) process.exit(1)
  console.log('Funções em dia com src/.')
} else {
  console.log(`${FILES.length} arquivos copiados para supabase/functions/_shared/src/`)
}
