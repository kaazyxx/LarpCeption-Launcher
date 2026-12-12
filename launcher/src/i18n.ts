import { extraLocales, zhCNExtra } from './locales/extra'
import { fr } from './locales/fr'
import { zhCN } from './locales/zh-CN'
import type { Language } from './types'

export const LAUNCHER_LANGUAGES: readonly [Language, string][] = [
  ['en', 'English'],
  ['zh-CN', '简体中文'],
  ['zh-TW', '繁體中文'],
  ['es', 'Español'],
  ['pt-BR', 'Português (Brasil)'],
  ['fr', 'Français'],
  ['de', 'Deutsch'],
  ['ru', 'Русский'],
  ['it', 'Italiano'],
  ['pl', 'Polski'],
  ['tr', 'Türkçe'],
  ['ko', '한국어'],
]

const SUPPORTED = new Set<string>(LAUNCHER_LANGUAGES.map(([code]) => code))
const ZH_CN_MERGED: Record<string, string> = { ...zhCN, ...zhCNExtra }
/** French lives in its own file: it is the one language covered end to end. */
const FR_MERGED: Record<string, string> = { ...(extraLocales.fr ?? {}), ...fr }

let language: Language = 'en'

export function setLanguage(value: unknown): Language {
  language = typeof value === 'string' && SUPPORTED.has(value) ? (value as Language) : 'en'
  document.documentElement.lang = language
  return language
}

export function getLanguage(): Language {
  return language
}

/**
 * The active language's table, or `null` for English.
 *
 * Launcher strings are looked up at render time by [`t`], but most of the
 * interface is built from template literals that never call it — the settings
 * labels and descriptions arrive from Rust already in English. `localize.ts`
 * walks the rendered DOM and swaps every exact match from this table, so one
 * table covers both paths.
 */
export function activeTable(): Record<string, string> | null {
  if (language === 'en') return null
  if (language === 'zh-CN') return ZH_CN_MERGED
  if (language === 'fr') return FR_MERGED
  return extraLocales[language] ?? null
}

function lookup(source: string): string {
  const table = activeTable()
  return table && Object.hasOwn(table, source) ? table[source] : source
}

/** Translates `source` into the active launcher language, falling back to English. */
export function t(source: string, ...args: (string | number)[]): string {
  const text = lookup(source)
  return args.length ? text.replace(/\{(\d+)\}/g, (key, index) => String(args[Number(index)] ?? key)) : text
}
