# Loja de Impressão 3D

E-commerce de peças impressas em 3D com customizador, checkout simulado e painel administrativo.
React 19, TypeScript (camada de dados), Vite, Tailwind CSS 4, React Router e Lucide Icons.
Tema escuro por padrão (estúdio técnico) e tema claro.

## Como rodar

Requer Node.js 20.19+ (ou 22.12+).

```bash
npm install
npm run dev            # http://localhost:5173
npm run typecheck      # confere os tipos
npm run build          # produção em dist/
npm run preview        # testa a versão de produção
npm run build:single   # um único dist-single/index.html, abre com duplo clique
```

- Painel: `/admin` (no arquivo único, `#/admin`). Senha padrão: `admin123`
- Cartão de teste: `4111 1111 1111 1111`, validade futura, qualquer CVV
- CPF de teste: `529.982.247-25`

## Estrutura

```
src/
  config/storeConfig.ts        Marca, cores, fontes, frete, filamentos, senha
  data/seedProducts.ts         Os 6 produtos iniciais
  domain/                      Regras puras (sem navegador): preço, validações,
                               sanitização, frete, status, tipos (types.ts)
  services/
    storeService.ts            Camada de dados (interface StoreService)
    paymentGateway.ts          Pagamento simulado (tokenização/aprovação)
    viacep.ts                  Consulta de CEP
  context/                     Loja, carrinho, tema e notificações
  pages/  components/          Telas (vitrine, checkout, admin)
  utils/                       Máscaras, formatação, tema, WhatsApp
```

## Personalização

- **Pelo painel** (Aparência e loja): nome, slogan, logo, cores (com preview imediato), banner, WhatsApp,
  frete e filamentos.
- **Pelo código** (`storeConfig.ts`): tudo isso, mais fontes, senha, desconto do PIX, validade do PIX,
  parcelas, tamanhos, preenchimentos e categorias. O que foi salvo pelo painel tem prioridade;
  "Restaurar padrão" desfaz.

## Segurança embutida

| Regra | Onde |
|---|---|
| O carrinho guarda só escolhas (ids, quantidade, texto), nunca preços | `CartContext`, `storeService.cart.save` |
| `calculateOrderPricing(items, paymentMethod)` recalcula tudo pelo catálogo oficial e ignora preços do cliente | `storeService.ts` |
| O pedido é recusado se o total recalculado diferir do que o cliente viu | `storeService.orders.create` |
| Dados de cartão não entram em estado persistente nem em pedidos: o pedido guarda só o id da autorização | `paymentGateway.ts`, `PaymentStep` |
| Texto de personalização: máx. 60 caracteres, sem HTML nem caracteres invisíveis, limpo também ao ler o carrinho salvo e ao gravar o pedido | `domain/sanitize.ts` |
| O React escapa o texto na tela (não há `dangerouslySetInnerHTML`) | todo o projeto |

**Limite importante:** hoje essas validações rodam no navegador, então servem de modelo, mas não impedem
um cliente mal-intencionado. Só protegem de verdade quando executadas no servidor (veja abaixo).

## Cálculos

- Unidade = `base × multiplicador do filamento × (1 + acréscimo do tamanho) + adicional do preenchimento`
- O modal mostra o detalhamento passo a passo desse cálculo
- Desconto do PIX: sobre os produtos, não sobre o frete. PIX expira em 15 min (configurável)
- Frete: valor fixo, grátis acima do mínimo. O CEP define só o prazo (simulado)
- Tempo e peso por tamanho: estimativa (`valor × escala²`)
- PIX entra como "Aguardando Pagamento"; cartão simulado, como "Na Fila de Impressão". Parcelas sem juros

## Modo Supabase (pagamento e frete reais)

Sem variáveis de ambiente a loja roda em **modo demonstração** (localStorage, pagamento simulado) e o
supabase-js nem entra no bundle. Com `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` no build, `storeService`
passa a usar `supabaseStoreService.ts`; as telas são as mesmas.

```
supabase/
  config.toml                  verify_jwt por função (mp-webhook é público, protegido por assinatura)
  migrations/                  tabelas, constraints, RLS, Storage, Realtime
  seed.sql                     produtos de exemplo (npm run seed:sql)
  tests/rls.test.mjs           permissões e RLS testadas em PGlite (npm run test:sql)
  functions/
    create-payment/            recalcula preço e frete no servidor, cria o pedido e o pagamento (PIX/cartão)
    mp-webhook/                valida x-signature, consulta o pagamento na API e só então muda o status
    quote-shipping/            cotação no Melhor Envio (com fallback para o frete fixo)
    order-status/              consulta do pedido pelo comprador (id + token de acesso)
    _shared/                   código comum, handlers e testes (npm run test:functions, requer Deno)
```

### Passo a passo

1. Crie o projeto no Supabase e rode `supabase link --project-ref SEU_REF`.
2. `supabase db push` aplica a migração. Opcional: cole `supabase/seed.sql` no SQL Editor.
3. Segredos (só no servidor):
   `supabase secrets set MP_ACCESS_TOKEN=... MP_WEBHOOK_SECRET=... ME_TOKEN=... ME_BASE_URL=... ME_USER_AGENT="Loja (contato@...)" SITE_URL=https://seu-dominio`
4. `supabase functions deploy create-payment quote-shipping order-status` e
   `supabase functions deploy mp-webhook --no-verify-jwt`.
5. No painel do Mercado Pago, aponte o webhook (evento *Pagamentos*) para
   `https://SEU_REF.supabase.co/functions/v1/mp-webhook` e copie a assinatura secreta para `MP_WEBHOOK_SECRET`.
6. Crie o administrador: em **Authentication → Users** crie o usuário (e-mail e senha) e, no SQL Editor,
   `insert into public.admins (user_id) select id from auth.users where email = 'voce@dominio.com';`
   O cadastro público está desligado (`enable_signup = false`).
7. Copie `.env.example` para `.env.local`, preencha as três variáveis públicas e rode `npm run build`.
8. Informe o CEP de origem em `storeConfig.shipping.originCep` (hoje é um placeholder) e as medidas
   (cm) de cada produto no admin.

### Como funciona (resumo de segurança)

- O navegador manda só **ids, tamanho/filamento/acabamento, texto e dados do cliente**. Preço, frete e total são
  recalculados na função a partir das tabelas oficiais; o que o cliente enviar de valor é ignorado.
- **Cartão:** o MercadoPago.js gera um token no navegador; só ele chega à função. Número, CVV e validade nunca vão para o
  banco, para o estado salvo nem para logs. O pedido guarda apenas o id do pagamento.
- **Webhook:** o corpo recebido não é confiável. A função valida a assinatura, busca o pagamento na API, confere
  `external_reference` e valor, e só então avança o status. Eventos repetidos não mudam nada (idempotente).
- **Frete:** peso e dimensões vêm do produto, ajustados pela escala; uma encomenda vira um único volume. Se o Melhor Envio
  falhar (token, timeout, 5xx), usa o frete fixo e avisa que é estimativa. Nunca inventa valor para CEP inválido.
- `quote-shipping` e `webhook_events` não têm acesso para `anon`/`authenticated`; pedidos e pagamentos só o admin lê.

### Comandos

| Comando | O que faz |
|---|---|
| `npm run sync:functions` | Copia o código de `src/domain` para as funções (rode após mexer em `pricing`, `parcel`, `mpStatus`…) |
| `npm run check:functions` | Falha se as cópias estiverem defasadas |
| `npm run test:functions` | Testes das funções com Deno (preço, frete, pagamento, webhook, assinatura) |
| `npm run test:sql` | Testa migração, RLS e constraints em PGlite |
| `npm run seed:sql` | Regenera `supabase/seed.sql` |

**O que não foi validado aqui:** nenhum teste rodou contra um Supabase, Mercado Pago ou Melhor Envio reais (sem
credenciais). Faça o roteiro completo em sandbox/teste antes de ligar o domínio: PIX pago, PIX expirado, cartão
aprovado e recusado, CEP inválido e webhook reenviado. A URL de produção do Melhor Envio e a geração do token do cartão
(`createCardToken`, que exige campos de cartão próprios e amplia o escopo PCI) devem ser conferidas na documentação.

## Outros limites desta versão

- Dados no `localStorage` de cada navegador: o pedido de um cliente não aparece no seu painel
- No modo demonstração, a senha do admin está no JavaScript enviado ao navegador (no modo Supabase o login é por Supabase Auth)
- No modo demonstração, pagamento e PIX são simulados (o QR Code é só ilustrativo)
- Imagens enviadas viram Base64 reduzido; o `localStorage` comporta cerca de 5 MB
- CPF e endereço ficam sem proteção no navegador; em produção, observe a LGPD

## Publicação

`vercel.json` (Vercel) e `public/_redirects` (Netlify) já direcionam rotas como `/admin` ao `index.html`.
