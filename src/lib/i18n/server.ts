import { cookies } from 'next/headers'
import { cache } from 'react'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers } from '@/lib/db/schema'
import { DICTIONARIES } from './dictionaries'
import { DEFAULT_LOCALE, LOCALE_COOKIE, parseLocale, type Locale } from './locales'
import { createTranslate } from './translate'

/** The language picked in this browser, for pages before sign-in. */
export function browserLocale(): Locale | null {
  return parseLocale(cookies().get(LOCALE_COOKIE)?.value)
}

/** The latest choice in this browser wins; a new device starts from the account's saved language. */
export const accountLocale = cache(async (userId: number): Promise<Locale> => {
  const chosen = browserLocale()
  if (chosen) return chosen
  const [account] = await getDb().select({ locale: adminUsers.locale }).from(adminUsers).where(eq(adminUsers.id, userId)).limit(1)
  return parseLocale(account?.locale) ?? DEFAULT_LOCALE
})

export function serverT(locale: Locale) {
  return createTranslate(locale, DICTIONARIES[locale])
}
