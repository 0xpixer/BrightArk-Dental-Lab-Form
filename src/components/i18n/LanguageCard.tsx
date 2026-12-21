'use client'

import { LanguageSelect } from './LanguageSelect'
import { useT } from '@/lib/i18n/client'

/** My Profile card for the portal language. */
export function LanguageCard() {
  const t = useT()
  return <section className="mx-auto mt-6 max-w-2xl rounded-card border border-border bg-surface p-5">
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-text">{t('Language')}</h2>
        <p className="mt-1 text-sm text-text-muted">{t('Used across the Order Portal. Academy articles stay in English.')}</p>
      </div>
      <LanguageSelect signedIn />
    </div>
  </section>
}
