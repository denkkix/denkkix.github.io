// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import type { Settings } from '../domain/types.ts'

/**
 * CONFIGURAÇÃO CENTRAL DA MARCA
 * ------------------------------------------------------------------
 * Os campos marcados com (admin) também podem ser alterados em
 * /admin > Aparência e loja. O que for salvo pelo painel tem prioridade
 * sobre este arquivo; "Restaurar padrão" volta a valer o que está aqui.
 */
export const storeConfig: Settings = {
  // ---- Identidade ----
  name: 'Camada Um', // (admin)
  slogan: 'Estúdio de manufatura digital', // (admin)
  logoUrl: '', // (admin) URL ou Base64. Vazio = símbolo padrão

  // ---- Cores e fontes ----
  primaryColor: '#4f67f5', // (admin)
  secondaryColor: '#ffb224', // (admin)
  fonts: {
    sans: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
    mono: '"JetBrains Mono", ui-monospace, monospace',
    googleFontsUrl:
      'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
  },

  // ---- Contato e acesso ----
  whatsapp: '5511999999999', // (admin) DDI + DDD + número, só dígitos. TROQUE!
  // Senha apenas de demonstração: ela vai no código enviado ao navegador.
  // Em produção, use Supabase Auth.
  adminPassword: 'admin123',

  // ---- Frete e pagamento ----
  shipping: {
    flatFee: 19.9, // (admin) frete fixo
    freeAbove: 199, // (admin) frete grátis a partir deste subtotal (0 = desativado)
    // Usados só com Supabase + Melhor Envio:
    originCep: '01001000', // (admin) CEP de onde as peças saem. TROQUE!
    paddingCm: 2, // (admin) folga somada a cada dimensão da caixa
    boxTareG: 60, // (admin) peso da caixa e do enchimento, em gramas
  },
  pixDiscountPercent: 5,
  pixExpirationMinutes: 15,
  maxInstallments: 12,

  // ---- Banner principal (admin) ----
  hero: {
    title: 'Objetos fabricados camada por camada',
    subtitle:
      'Decoração, acessórios de setup e colecionáveis articulados, impressos sob demanda no filamento, na escala e na resistência que você definir.',
    primaryCta: 'Ver produtos prontos',
    secondaryCta: 'Solicitar Encomenda Sob Medida',
    imageUrl: '', // vazio = animação da peça sendo impressa
  },

  // ---- Filamentos (admin) ----
  // finish muda a textura do swatch e da ilustração
  filaments: [
    { id: 'pla-branco', name: 'PLA+ Branco', material: 'PLA+', hex: '#ecebe6', multiplier: 1.0, finish: 'fosco', inStock: true },
    { id: 'pla-preto', name: 'PLA+ Preto', material: 'PLA+', hex: '#2c2d33', multiplier: 1.0, finish: 'fosco', inStock: true },
    { id: 'pla-azul', name: 'PLA+ Azul Cobalto', material: 'PLA+', hex: '#3b66e8', multiplier: 1.05, finish: 'fosco', inStock: true },
    { id: 'pla-laranja', name: 'PLA+ Laranja', material: 'PLA+', hex: '#ff7a1a', multiplier: 1.05, finish: 'fosco', inStock: true },
    { id: 'pla-verde', name: 'PLA+ Verde Menta', material: 'PLA+', hex: '#4fc9a4', multiplier: 1.1, finish: 'fosco', inStock: true },
    { id: 'petg-carbono', name: 'PETG Carbono', material: 'PETG', hex: '#484d57', multiplier: 1.3, finish: 'carbono', inStock: true },
    { id: 'resina', name: 'Resina Translúcida', material: 'Resina', hex: '#a78bfa', multiplier: 1.5, finish: 'brilho', inStock: true },
  ],

  // ---- Opções de impressão ----
  defaultScales: [
    { id: 'p', label: 'P', percent: 100, surchargePercent: 0 },
    { id: 'm', label: 'M', percent: 125, surchargePercent: 25 },
    { id: 'g', label: 'G', percent: 150, surchargePercent: 50 },
  ],
  finishes: [
    { id: 'padrao', label: 'Padrão', infill: 15, extra: 0 },
    { id: 'reforcado', label: 'Reforçado', infill: 40, extra: 10 },
  ],

  categories: ['Decoração', 'Setup', 'Colecionáveis', 'Organização'],
}

/** Campos que o painel pode sobrescrever. */
export const EDITABLE_KEYS = [
  'name', 'slogan', 'logoUrl', 'primaryColor', 'secondaryColor',
  'whatsapp', 'shipping', 'hero', 'filaments',
] as const
