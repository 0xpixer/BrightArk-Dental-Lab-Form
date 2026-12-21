/** Doctor portal languages. Add a locale here plus its dictionary in `dictionaries.ts`. */
export const LOCALES = [
  { code: 'en', name: 'English', intl: 'en-US' },
  { code: 'id', name: 'Bahasa Indonesia', intl: 'id-ID' },
  { code: 'vi', name: 'Tiếng Việt', intl: 'vi-VN' },
  { code: 'es', name: 'Español', intl: 'es-419' },
] as const

export type Locale = (typeof LOCALES)[number]['code']

export const DEFAULT_LOCALE: Locale = 'en'
export const LOCALE_COOKIE = 'portal_locale'

export function parseLocale(value: unknown): Locale | null {
  return LOCALES.find((locale) => locale.code === value)?.code ?? null
}

/** The BCP 47 tag used for dates and numbers. */
export function intlLocale(locale: Locale): string {
  return LOCALES.find((entry) => entry.code === locale)!.intl
}
