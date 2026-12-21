'use client'

import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react'
import type { Locale } from './locales'
import { createTranslate, english, type Dictionary } from './translate'

const LocaleContext = createContext(english)

/** Wraps the doctor portal and sign-in pages. Shared components outside it (admin) stay in English. */
export function LocaleProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const translate = useMemo(() => createTranslate(locale, dictionary), [locale, dictionary])
  useEffect(() => { document.documentElement.lang = locale }, [locale])
  return <LocaleContext.Provider value={translate}>{children}</LocaleContext.Provider>
}

export function useT() {
  return useContext(LocaleContext)
}
