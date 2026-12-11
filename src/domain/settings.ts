import { EDITABLE_KEYS, storeConfig } from '../config/storeConfig'
import type { Settings, SettingsOverrides } from './types'

/** Configuração do arquivo + o que foi salvo pelo painel. */
export const mergeSettings = (overrides: SettingsOverrides): Settings => ({
  ...storeConfig,
  ...overrides,
  hero: { ...storeConfig.hero, ...overrides.hero },
  shipping: { ...storeConfig.shipping, ...overrides.shipping },
})

/** Guarda só o que difere do arquivo, para edições no código continuarem valendo. */
export const diffSettings = (next: Settings): SettingsOverrides =>
  Object.fromEntries(
    EDITABLE_KEYS.filter((k) => JSON.stringify(next[k]) !== JSON.stringify(storeConfig[k])).map((k) => [k, next[k]]),
  )
