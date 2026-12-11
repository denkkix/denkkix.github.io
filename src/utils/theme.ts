import type { Settings } from '../domain/types'

/** Escolhe texto claro ou escuro com melhor contraste sobre a cor informada. */
export function readableTextOn(hex: string): string {
  const value = hex.replace('#', '')
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(value.slice(i, i + 2), 16) / 255
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b
  return luminance > 0.22 ? '#09090b' : '#ffffff'
}

/** Cores da marca como variáveis CSS. Usada também no preview do painel. */
export function applyColors(primary: string, secondary: string): void {
  const { style } = document.documentElement
  style.setProperty('--brand-primary', primary)
  style.setProperty('--brand-on-primary', readableTextOn(primary))
  style.setProperty('--brand-secondary', secondary)
  style.setProperty('--brand-on-secondary', readableTextOn(secondary))
}

export function applyBrand(settings: Settings): void {
  applyColors(settings.primaryColor, settings.secondaryColor)
  const { style } = document.documentElement
  style.setProperty('--brand-font-sans', settings.fonts.sans)
  style.setProperty('--brand-font-mono', settings.fonts.mono)
  document.title = `${settings.name} | ${settings.slogan}`

  if (settings.fonts.googleFontsUrl) {
    let link = document.getElementById('brand-fonts') as HTMLLinkElement | null
    if (!link) {
      link = document.createElement('link')
      link.id = 'brand-fonts'
      link.rel = 'stylesheet'
      document.head.appendChild(link)
    }
    link.href = settings.fonts.googleFontsUrl
  }
}
