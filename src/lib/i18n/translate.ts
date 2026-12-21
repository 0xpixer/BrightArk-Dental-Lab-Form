import type { Locale } from './locales'

export type Dictionary = Record<string, string>
export type TranslateVars = Record<string, string | number | null | undefined>

export interface Translate {
  (text: string, vars?: TranslateVars): string
  <T extends string | null | undefined>(text: T, vars?: TranslateVars): T
  locale: Locale
}

/**
 * The English text is the key, so anything without a translation shows in English.
 * `{name}` placeholders are filled from `vars`; a translation may drop one it does not
 * need (an English plural "s", for example).
 */
export function createTranslate(locale: Locale, dictionary: Dictionary): Translate {
  const translate = (text: string | null | undefined, vars?: TranslateVars) => {
    if (!text) return text
    const template = Object.prototype.hasOwnProperty.call(dictionary, text) ? dictionary[text] : text
    if (!vars) return template
    return template.replace(/\{(\w+)\}/g, (match, name: string) => name in vars ? String(vars[name] ?? '') : match)
  }
  return Object.assign(translate, { locale }) as Translate
}

/** English passthrough, the default for helpers also used outside the doctor portal. */
export const english = createTranslate('en', {})
