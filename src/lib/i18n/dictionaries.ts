import type { Locale } from './locales'
import type { Dictionary } from './translate'
import { ES } from './es'
import { ID } from './id'
import { VI } from './vi'

export const DICTIONARIES: Record<Locale, Dictionary> = { en: {}, id: ID, vi: VI, es: ES }
