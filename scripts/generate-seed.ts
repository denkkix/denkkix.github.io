/** Gera supabase/seed.sql a partir dos produtos de exemplo: `npm run seed:sql`. */
import { writeFileSync } from 'node:fs'
import { seedProducts } from '../src/data/seedProducts'
import { productToRow } from '../src/domain/mappers'

const q = (value: unknown): string => {
  if (value === null || value === undefined) return 'null'
  if (typeof value === 'number') return String(value)
  if (typeof value === 'boolean') return String(value)
  const text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  return `'${text.replace(/'/g, "''")}'`
}

const rows = seedProducts.map(productToRow)
const columns = Object.keys(rows[0]!)
const values = rows
  .map((row) => `  (${columns.map((c) => {
    const v = (row as unknown as Record<string, unknown>)[c]
    return typeof v === 'object' && v !== null ? `${q(v)}::jsonb` : q(v)
  }).join(', ')})`)
  .join(',\n')

const sql = `-- GERADO por scripts/generate-seed.ts (npm run seed:sql). Não edite à mão.
-- Produtos de exemplo. Rode no SQL Editor ou com \`supabase db reset\` (local).
insert into public.products (${columns.join(', ')}) values
${values}
on conflict (id) do nothing;
`
writeFileSync(new URL('../supabase/seed.sql', import.meta.url), sql)
console.log(`supabase/seed.sql: ${rows.length} produtos`)
