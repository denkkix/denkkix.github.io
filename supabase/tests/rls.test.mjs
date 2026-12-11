import { PGlite } from '@electric-sql/pglite'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// Testa a migração com PGlite (Postgres em WASM). Roles, auth e storage do Supabase são simulados:
// valida permissões, RLS e constraints, mas não substitui um teste num projeto Supabase real.
const migrations = fileURLToPath(new URL('../migrations/', import.meta.url))

const db = new PGlite()
const prelude = `
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (id uuid default gen_random_uuid() primary key, bucket_id text, name text);
alter table storage.objects enable row level security;
grant usage on schema public, auth, storage to anon, authenticated, service_role;
create publication supabase_realtime;
`
await db.exec(prelude)
for (const file of readdirSync(migrations).filter((f) => f.endsWith('.sql')).sort()) await db.exec(readFileSync(migrations + file, 'utf8'))
console.log('migration OK')

const as = async (role, sub, fn) => {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${sub ?? ''}', false);`)
  try { return await fn() } finally { await db.exec('reset role') }
}
const tryq = async (label, role, sub, sql, expect) => {
  let out
  try { const r = await as(role, sub, () => db.query(sql)); out = { ok: true, rows: r.rows.length, affected: r.affectedRows } } catch (e) { out = { ok: false, msg: e.message } }
  const pass = expect(out)
  console.log(pass ? 'PASS' : 'FAIL', label, JSON.stringify(out))
  if (!pass) process.exitCode = 1
}

const admin = '11111111-1111-1111-1111-111111111111', user = '22222222-2222-2222-2222-222222222222'
await db.exec(`insert into auth.users values ('${admin}'),('${user}'); insert into public.admins values ('${admin}');`)
await db.exec(`insert into public.products (id,name,category,base_price,print_hours,weight_grams,length_cm,width_cm,height_cm,default_filament_id,scales)
 values ('p1','Vaso','Decoração',49.9,6,140,12,12,14,'pla-azul','[]');`)
await db.exec(`insert into public.orders (code,customer,address,items,subtotal,shipping,total,payment_method,payment,access_token_hash)
 values ('#3D-1111','{}','{}','[]',10,5,15,'pix','{}','h');`)

await tryq('anon lê produtos', 'anon', null, 'select * from products', (o) => o.ok && o.rows === 1)
await tryq('anon lê settings', 'anon', null, 'select * from settings', (o) => o.ok && o.rows === 1)
await tryq('anon NÃO lê pedidos', 'anon', null, 'select * from orders', (o) => !o.ok)
await tryq('anon NÃO insere pagamento', 'anon', null, `insert into payments (order_id,method,status,amount) select id,'pix','approved',1 from orders`, (o) => !o.ok)
await tryq('anon NÃO muda produto', 'anon', null, `update products set base_price = 0`, (o) => !o.ok || o.affected === 0)
await tryq('anon NÃO apaga produto', 'anon', null, `delete from products`, (o) => !o.ok || o.affected === 0)
await tryq('anon NÃO lê shipping_quotes', 'anon', null, 'select * from shipping_quotes', (o) => !o.ok)
await tryq('anon NÃO lê webhook_events', 'anon', null, 'select * from webhook_events', (o) => !o.ok)
await tryq('anon NÃO lê admins', 'anon', null, 'select * from admins', (o) => !o.ok)
await tryq('anon envia orçamento', 'anon', null, `insert into quotes (name,phone,idea) values ('A','11','ideia')`, (o) => o.ok)
await tryq('anon NÃO lê orçamentos', 'anon', null, 'select * from quotes', (o) => !o.ok)
await tryq('orçamento com texto gigante é recusado', 'anon', null, `insert into quotes (name,phone,idea) values ('A','11', repeat('x', 601))`, (o) => !o.ok)
await tryq('usuário comum NÃO lê pedidos', 'authenticated', user, 'select * from orders', (o) => o.ok && o.rows === 0)
await tryq('usuário comum NÃO muda produto', 'authenticated', user, `update products set base_price = 0`, (o) => !o.ok || o.affected === 0)
await tryq('usuário comum NÃO muda status', 'authenticated', user, `update orders set status = 'Enviado'`, (o) => !o.ok || o.affected === 0)
await tryq('usuário comum NÃO insere produto', 'authenticated', user, `insert into products (id,name,category,base_price,print_hours,weight_grams,length_cm,width_cm,height_cm,default_filament_id,scales) values ('x','x','c',1,1,1,1,1,1,'f','[]')`, (o) => !o.ok)
await tryq('admin lê pedidos', 'authenticated', admin, 'select * from orders', (o) => o.ok && o.rows === 1)
await tryq('admin lê pagamentos', 'authenticated', admin, 'select * from payments', (o) => o.ok)
await tryq('admin muda status', 'authenticated', admin, `update orders set status = 'Imprimindo'`, (o) => o.ok && o.affected === 1)
await tryq('admin NÃO muda total do pedido', 'authenticated', admin, `update orders set total = 0`, (o) => !o.ok)
await tryq('admin NÃO põe status inválido', 'authenticated', admin, `update orders set status = 'Pago'`, (o) => !o.ok)
await tryq('admin muda produto', 'authenticated', admin, `update products set base_price = 55`, (o) => o.ok && o.affected === 1)
await tryq('admin lê orçamentos', 'authenticated', admin, 'select * from quotes', (o) => o.ok && o.rows === 1)
await tryq('admin salva settings', 'authenticated', admin, `update settings set data = '{"name":"X"}' where id = 1`, (o) => o.ok && o.affected === 1)
await tryq('usuário comum NÃO salva settings', 'authenticated', user, `update settings set data = '{}' where id = 1`, (o) => !o.ok || o.affected === 0)
await tryq('service_role grava pedido', 'service_role', null, `insert into orders (code,customer,address,items,subtotal,shipping,total,payment_method,payment,access_token_hash) values ('#3D-2222','{}','{}','[]',1,0,1,'card','{}','h')`, (o) => o.ok)
await tryq('service_role grava cotação', 'service_role', null, `insert into shipping_quotes (cart_key,cep,source,options) values ('k','01001000','fallback','[]')`, (o) => o.ok)
await tryq('CEP inválido na cotação é recusado', 'service_role', null, `insert into shipping_quotes (cart_key,cep,source,options) values ('k','123','fallback','[]')`, (o) => !o.ok)
await tryq('código de pedido duplicado é recusado', 'service_role', null, `insert into orders (code,customer,address,items,subtotal,shipping,total,payment_method,payment,access_token_hash) values ('#3D-2222','{}','{}','[]',1,0,1,'card','{}','h')`, (o) => !o.ok)
await tryq('só um pagamento por id do Mercado Pago', 'service_role', null, `insert into payments (order_id,mp_payment_id,method,status,amount) select id,99,'pix','pending',1 from orders limit 1`, (o) => o.ok)
await tryq('mp_payment_id repetido é recusado', 'service_role', null, `insert into payments (order_id,mp_payment_id,method,status,amount) select id,99,'pix','pending',1 from orders limit 1`, (o) => !o.ok)
const cols = await db.query(`select column_name from information_schema.columns where table_schema='public' and (column_name ilike '%card%' or column_name ilike '%cvv%' or column_name ilike '%pan%')`)
console.log(cols.rows.length === 0 ? 'PASS nenhuma coluna de cartão no schema' : 'FAIL colunas suspeitas ' + JSON.stringify(cols.rows))
if (cols.rows.length) process.exitCode = 1
