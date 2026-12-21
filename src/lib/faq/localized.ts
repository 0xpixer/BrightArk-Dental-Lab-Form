import type { Locale } from '@/lib/i18n/locales'
import { FAQ, type FaqCategory } from './faq'
import { FAQ_ES } from './faq.es'
import { FAQ_ID } from './faq.id'
import { FAQ_VI } from './faq.vi'

/** One translated entry per English question, in the same order. */
export type FaqTranslation = Record<string, { title: string; items: Array<{ q: string; a: string }> }>

const TRANSLATIONS: Partial<Record<Locale, FaqTranslation>> = { id: FAQ_ID, vi: FAQ_VI, es: FAQ_ES }

/** The FAQ in one language; ids and Academy links stay those of the English list, missing entries stay English. */
export function faqForLocale(locale: Locale): FaqCategory[] {
  const translation = TRANSLATIONS[locale]
  if (!translation) return FAQ
  return FAQ.map((category) => ({
    ...category,
    title: translation[category.id]?.title ?? category.title,
    items: category.items.map((item, index) => {
      const translated = translation[category.id]?.items[index]
      return translated ? { ...item, ...translated, english: `${item.q} ${item.a}` } : item
    }),
  }))
}
