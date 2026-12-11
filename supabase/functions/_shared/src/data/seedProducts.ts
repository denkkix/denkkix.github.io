// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
import { storeConfig } from '../config/storeConfig.ts'
import type { Product } from '../domain/types.ts'

/** Imagens "art:<nome>:<vista>" são ilustrações que mudam de cor com o filamento. */
type Seed = Pick<
  Product,
  'id' | 'name' | 'description' | 'category' | 'basePrice' | 'printHours' | 'weightGrams' | 'defaultFilamentId'
> & { art: string; size: [number, number, number] } & Partial<Pick<Product, 'filamentIds' | 'customizable' | 'layerHeightMm'>>

const create = ({ art, size: [length, width, height], ...data }: Seed): Product => ({
  dimensionsCm: { length, width, height },
  filamentIds: null,
  customizable: true,
  layerHeightMm: 0.2,
  scales: storeConfig.defaultScales.map((scale) => ({ ...scale })),
  createdAt: '2026-01-01T00:00:00.000Z',
  images: ['front', 'detail', 'plate'].map((view) => `art:${art}:${view}`),
  ...data,
})

export const seedProducts: Product[] = [
  create({
    id: 'prd-vaso', size: [12, 12, 14], art: 'vase', name: 'Vaso Geométrico Facetado', category: 'Decoração',
    description: 'Vaso de linhas facetadas para suculentas e flores secas. Para plantas com água, use um recipiente interno.',
    basePrice: 49.9, printHours: 6, weightGrams: 140, defaultFilamentId: 'pla-azul',
  }),
  create({
    id: 'prd-headset', size: [14, 12, 22], art: 'headset', name: 'Suporte de Headset Arco', category: 'Setup',
    description: 'Suporte de mesa com base larga e apoio curvo que não marca a espuma do fone.',
    basePrice: 69.9, printHours: 9 + 20 / 60, weightGrams: 260, defaultFilamentId: 'pla-preto',
  }),
  create({
    id: 'prd-robo', size: [8, 6, 14], art: 'robot', name: 'Robô Articulado Bit', category: 'Colecionáveis',
    description: 'Action figure com braços, pernas e cabeça móveis. Contém peças pequenas: não indicado para menores de 3 anos.',
    basePrice: 59.9, printHours: 8, weightGrams: 120, defaultFilamentId: 'pla-laranja',
  }),
  create({
    id: 'prd-hex', size: [18, 16, 6], art: 'hex', name: 'Organizador Modular Hexagonal', category: 'Organização',
    description: 'Conjunto de três módulos que se encaixam para canetas, pincéis e ferramentas.',
    basePrice: 54.9, printHours: 7.5, weightGrams: 210, defaultFilamentId: 'pla-verde',
  }),
  create({
    id: 'prd-luminaria', size: [16, 16, 22], art: 'lamp', name: 'Luminária Espiral', category: 'Decoração',
    description: 'Cúpula torcida que desenha sombras suaves. Use somente com lâmpada ou fita de LED, que aquece pouco.',
    basePrice: 89.9, printHours: 12 + 15 / 60, weightGrams: 230, defaultFilamentId: 'pla-branco',
  }),
  create({
    id: 'prd-controle', size: [12, 10, 9], art: 'stand', name: 'Suporte para Controle e Celular', category: 'Setup',
    description: 'Apoio inclinado com trava frontal e passagem para o cabo de carregamento.',
    basePrice: 34.9, printHours: 3 + 40 / 60, weightGrams: 85, defaultFilamentId: 'petg-carbono',
    filamentIds: ['pla-preto', 'pla-branco', 'pla-azul', 'petg-carbono'], customizable: false,
  }),
]
