import { LocaleProvider } from '@/lib/i18n/client'
import { DICTIONARIES } from '@/lib/i18n/dictionaries'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
import { browserLocale } from '@/lib/i18n/server'

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  const locale = browserLocale() ?? DEFAULT_LOCALE
  return <LocaleProvider locale={locale} dictionary={DICTIONARIES[locale]}>{children}</LocaleProvider>
}
