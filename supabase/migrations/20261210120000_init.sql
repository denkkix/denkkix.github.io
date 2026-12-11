-- Loja 3D: schema inicial.
-- Regras: nenhuma tabela guarda dados de cartão; o navegador (chave anon) só lê o
-- catálogo e as configurações e grava pedidos de orçamento. Pedidos, pagamentos e
-- cotações são escritos apenas pelas Edge Functions (service_role).

-- ---------------------------------------------------------------- administradores
create table public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security; -- sem policies: só a service_role lê

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ---------------------------------------------------------------- configurações
-- Só o que o painel altera (diferenças em relação ao storeConfig.ts). Dados públicos.
create table public.settings (
  id int primary key check (id = 1),
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
insert into public.settings (id) values (1);

-- ---------------------------------------------------------------- produtos
create table public.products (
  id text primary key,
  name text not null check (char_length(name) between 1 and 120),
  description text not null default '',
  category text not null,
  base_price numeric(10,2) not null check (base_price >= 0),
  print_hours numeric(6,2) not null check (print_hours > 0),
  weight_grams integer not null check (weight_grams > 0),
  length_cm numeric(5,1) not null check (length_cm > 0),
  width_cm numeric(5,1) not null check (width_cm > 0),
  height_cm numeric(5,1) not null check (height_cm > 0),
  layer_height_mm numeric(4,2) not null default 0.2 check (layer_height_mm > 0),
  images jsonb not null default '[]'::jsonb,
  filament_ids jsonb,
  default_filament_id text not null,
  scales jsonb not null,
  customizable boolean not null default true,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- pedidos
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  status text not null default 'Aguardando Pagamento'
    check (status in ('Aguardando Pagamento','Na Fila de Impressão','Imprimindo','Acabamento','Enviado','Cancelado')),
  customer jsonb not null,
  address jsonb not null,
  -- cópia dos itens no momento da compra: editar o catálogo não muda o pedido
  items jsonb not null,
  subtotal numeric(10,2) not null check (subtotal >= 0),
  shipping numeric(10,2) not null check (shipping >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null check (total >= 0),
  payment_method text not null check (payment_method in ('pix','card')),
  -- só identificadores: nunca número, CVV, validade ou nome do cartão
  payment jsonb not null,
  delivery jsonb,
  shipping_info jsonb,
  -- hash (SHA-256) do token que o cliente usa para acompanhar o pedido
  access_token_hash text not null,
  -- gerado pelo navegador a cada tentativa de compra: um duplo clique não cria dois pedidos
  client_request_id text unique,
  created_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status);
create index orders_created_idx on public.orders (created_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  mp_payment_id bigint unique,
  method text not null check (method in ('pix','card')),
  status text not null,
  status_detail text,
  amount numeric(10,2) not null check (amount >= 0),
  installments integer,
  expires_at timestamptz,
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- Cotações de frete mostradas ao cliente. O pedido só aceita uma cotação válida,
-- do mesmo CEP e do mesmo carrinho.
create table public.shipping_quotes (
  id uuid primary key default gen_random_uuid(),
  cart_key text not null,
  cep text not null check (cep ~ '^[0-9]{8}$'),
  source text not null check (source in ('melhor_envio','fallback')),
  options jsonb not null,
  expires_at timestamptz not null default now() + interval '30 minutes',
  created_at timestamptz not null default now()
);
create index shipping_quotes_lookup_idx on public.shipping_quotes (cart_key, cep, expires_at desc);

-- Registro de cada notificação do Mercado Pago (idempotência e auditoria).
create table public.webhook_events (
  id bigint generated always as identity primary key,
  mp_payment_id bigint,
  action text,
  outcome text not null,
  detail text,
  received_at timestamptz not null default now()
);

-- Pedidos de orçamento sob medida (botão do hero).
create table public.quotes (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  phone text not null check (char_length(phone) between 1 and 16),
  idea text not null check (char_length(idea) between 1 and 600),
  filament text not null default '' check (char_length(filament) <= 60),
  size text not null default '' check (char_length(size) <= 60),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- permissões e RLS
alter table public.settings enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.shipping_quotes enable row level security;
alter table public.webhook_events enable row level security;
alter table public.quotes enable row level security;

revoke all on public.admins, public.settings, public.products, public.orders, public.payments,
  public.shipping_quotes, public.webhook_events, public.quotes from anon, authenticated;

-- catálogo e configurações: leitura pública, escrita só do administrador
grant select on public.settings, public.products to anon, authenticated;
grant insert, update on public.settings to authenticated;
grant insert, update, delete on public.products to authenticated;

create policy settings_read on public.settings for select using (true);
create policy settings_write on public.settings for insert to authenticated with check (public.is_admin());
create policy settings_update on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

create policy products_read on public.products for select using (true);
create policy products_insert on public.products for insert to authenticated with check (public.is_admin());
create policy products_update on public.products for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy products_delete on public.products for delete to authenticated using (public.is_admin());

-- pedidos e pagamentos: o administrador lê; só o status pode ser alterado por ele
grant select on public.orders, public.payments to authenticated;
grant update (status) on public.orders to authenticated;
create policy orders_admin_read on public.orders for select to authenticated using (public.is_admin());
create policy orders_admin_status on public.orders for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy payments_admin_read on public.payments for select to authenticated using (public.is_admin());

-- orçamentos: qualquer visitante envia, só o administrador lê e apaga
grant insert on public.quotes to anon, authenticated;
grant select, delete on public.quotes to authenticated;
create policy quotes_insert on public.quotes for insert to anon, authenticated with check (true);
create policy quotes_admin_read on public.quotes for select to authenticated using (public.is_admin());
create policy quotes_admin_delete on public.quotes for delete to authenticated using (public.is_admin());

-- shipping_quotes e webhook_events: sem policies e sem grants para anon/authenticated.
-- A service_role (Edge Functions) tem acesso total e ignora a RLS.
grant all on public.admins, public.settings, public.products, public.orders, public.payments,
  public.shipping_quotes, public.webhook_events, public.quotes to service_role;
grant usage, select on all sequences in schema public to service_role;

-- ---------------------------------------------------------------- Realtime
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.products, public.settings, public.orders;
  end if;
end $$;

-- ---------------------------------------------------------------- Storage (imagens dos produtos)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 2097152, array['image/webp','image/jpeg','image/png'])
on conflict (id) do nothing;

create policy product_images_read on storage.objects for select using (bucket_id = 'product-images');
create policy product_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_admin());
create policy product_images_update on storage.objects for update to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
create policy product_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'product-images' and public.is_admin());
