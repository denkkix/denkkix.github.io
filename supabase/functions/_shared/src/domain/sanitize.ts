// GERADO por scripts/sync-functions.mjs a partir de src/. Não edite: edite o original e rode npm run sync:functions.
/** Limite do texto de personalização gravado na peça. */
export const NOTE_MAX = 60

// Caracteres de controle e marcas invisíveis que invertem a direção do texto.
// O ‍ fica de fora porque compõe emojis.
const INVISIBLE = /[\u0000-\u001F\u007F-\u009F​‌‎‏‪-‮⁠-⁩﻿]/g

/** Limpeza aplicada enquanto a pessoa digita (preserva o espaço no fim). */
export function sanitizeDraft(value: unknown, max = NOTE_MAX): string {
  const clean = String(value ?? '')
    .normalize('NFC')
    .replace(/<[^>]*>/g, '')
    .replace(/[<>]/g, '')
    .replace(INVISIBLE, ' ')
    .replace(/ {2,}/g, ' ')
  // Corta por caractere, para não partir um emoji ao meio.
  let result = ''
  for (const char of clean) {
    if (result.length + char.length > max) break
    result += char
  }
  return result
}

/** Versão final, usada ao salvar. */
export const sanitizeText = (value: unknown, max = NOTE_MAX): string => sanitizeDraft(value, max).trim()
