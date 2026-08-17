// Ikki tilli interfeys / Двуязычный интерфейс.
// Asosiy til — o'zbek (lotin), ikkinchi — rus.
// Основной язык — узбекский (латиница), второй — русский.
//
// Bu fayl toza: hech qanday store'ga bog'liq emas (aylanma import bo'lmasligi uchun).
// Файл чистый: не зависит от стора (чтобы не было circular import).
// useI18n() hooki — src/store/useStore.ts da.

import type { Unit } from '../types'

export type Lang = 'uz' | 'ru'

export const DEFAULT_LANG: Lang = 'uz'

/** Ikki tilli matn / Двуязычный текст */
export interface LocalizedText {
  uz: string
  ru: string
}

export const LANG_OPTIONS: { value: Lang; short: string; full: LocalizedText }[] = [
  { value: 'uz', short: "O'zb", full: { uz: "O'zbekcha", ru: 'Узбекский' } },
  { value: 'ru', short: 'Рус', full: { uz: 'Ruscha', ru: 'Русский' } },
]

export function pick(lang: Lang, uz: string, ru: string): string {
  return lang === 'ru' ? ru : uz
}

export function pickText(lang: Lang, text: LocalizedText): string {
  return lang === 'ru' ? text.ru : text.uz
}

// ─── O'lchov birliklari / Единицы измерения ──────────────────────────────────

export const UNIT_LABELS: Record<Unit, LocalizedText> = {
  dona: { uz: 'dona', ru: 'шт' },
  kg: { uz: 'kg', ru: 'кг' },
  t: { uz: 'tonna', ru: 'т' },
  l: { uz: 'litr', ru: 'л' },
  m: { uz: 'm', ru: 'м' },
  m2: { uz: 'm²', ru: 'м²' },
  m3: { uz: 'm³', ru: 'м³' },
  qop: { uz: 'qop', ru: 'мешок' },
  list: { uz: 'list', ru: 'лист' },
  rulon: { uz: 'rulon', ru: 'рулон' },
  komplekt: { uz: 'komplekt', ru: 'комплект' },
  xizmat: { uz: 'xizmat', ru: 'услуга' },
}

// ─── Sana formatlari / Форматы дат ───────────────────────────────────────────

const MONTHS_UZ = [
  'yanvar',
  'fevral',
  'mart',
  'aprel',
  'may',
  'iyun',
  'iyul',
  'avgust',
  'sentabr',
  'oktabr',
  'noyabr',
  'dekabr',
]

/** '2026-07-31' → '31 iyul 2026' / '31 июля 2026 г.' */
export function fmtDate(iso: string, lang: Lang): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  if (lang === 'ru') {
    return d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
  }
  return `${d.getDate()} ${MONTHS_UZ[d.getMonth()]} ${d.getFullYear()}`
}

/** '2026-07-31' → '31.07.2026' — ikkala tilda bir xil / одинаково в обоих языках */
export function fmtDateShort(iso: string): string {
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  const p = (n: number) => String(n).padStart(2, '0')
  return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()}`
}
