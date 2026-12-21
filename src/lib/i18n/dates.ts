import { intlLocale } from './locales'
import type { Translate } from './translate'

const ENGLISH_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTH_PATTERN = new RegExp(`\\b(${ENGLISH_MONTHS.join('|')}|June|July|Sept)\\b`)

/** The Intl tag for dates: `english` keeps the format a page already uses in English. */
export function dateLocale(t: Translate, english = 'en-AU') {
  return t.locale === 'en' ? english : intlLocale(t.locale)
}

/**
 * Localises a label the server built in English around dates, such as "This month (Dec 2026)"
 * or "1 Dec – 7 Dec 2026": the words before the parenthesis go through the dictionary and
 * the month names through Intl.
 */
export function localizeDateLabel(t: Translate, label: string): string {
  if (t.locale === 'en') return label
  const [, prefix, inner] = /^([A-Za-z ]+) \((.+)\)$/.exec(label) ?? []
  if (prefix) return `${t(prefix)} (${localizeDateLabel(t, inner)})`
  // List filter chips: "Created 1 Nov – 30 Nov 2026", "Paid from 1 Nov 2026", "Doctor: Dr Ana".
  const [, subject, bound, dates] = /^(Created|Approved|Invoice date|Paid) (from |up to )?(\d.*)$/.exec(label) ?? []
  if (subject) return `${t(subject)} ${bound ? `${t(bound.trim())} ` : ''}${localizeDateLabel(t, dates)}`
  const [, field, name] = /^(Country|Sales|Doctor|Category): (.+)$/.exec(label) ?? []
  if (field) return `${t(field)}: ${field === 'Category' ? t(name) : name}`
  if (!/\d/.test(label) && !MONTH_PATTERN.test(label)) return t(label)
  // The month as it reads inside a date: Vietnamese writes "thg 12" there but "Tháng 12" on its own.
  const format = new Intl.DateTimeFormat(intlLocale(t.locale), { day: 'numeric', month: 'short', timeZone: 'UTC' })
  const month = (date: Date) => format.formatToParts(date).find((part) => part.type === 'month')!.value
  return label.replace(new RegExp(MONTH_PATTERN, 'g'), (name) => month(new Date(Date.UTC(2024, ENGLISH_MONTHS.indexOf(name.slice(0, 3)), 1))))
}
