'use client'

import { useState } from 'react'
import { Languages } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { useT } from '@/lib/i18n/client'
import { LOCALES, LOCALE_COOKIE, parseLocale } from '@/lib/i18n/locales'

/** Remembers the language in this browser and, when signed in, on the account, then reloads the page. */
export function LanguageSelect({ signedIn = false, className = '' }: { signedIn?: boolean; className?: string }) {
  const t = useT()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const change = async (value: string) => {
    const locale = parseLocale(value)
    if (!locale || locale === t.locale) return
    setSaving(true)
    setError('')
    if (signedIn) {
      const saved = await fetch('/api/portal/locale', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ locale }) }).then((response) => response.ok, () => false)
      if (!saved) {
        setSaving(false)
        setError(t('Unable to save the language. Please try again.'))
        return
      }
    }
    document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=31536000; samesite=lax${window.location.protocol === 'https:' ? '; secure' : ''}`
    window.location.reload()
  }

  return <div className={className}>
    <label className="inline-flex items-center gap-2 rounded-card border border-border bg-surface pl-3 text-sm text-text focus-within:border-text focus-within:ring-2 focus-within:ring-text/10">
      <MorphIcon icon={Languages} className="h-4 w-4 shrink-0 text-text-muted" />
      <span className="sr-only">{t('Language')}</span>
      <select value={t.locale} disabled={saving} onChange={(event) => void change(event.target.value)} className="h-10 rounded-card bg-transparent pr-3 text-sm outline-none disabled:opacity-60">
        {LOCALES.map((locale) => <option key={locale.code} value={locale.code} lang={locale.code}>{locale.name}</option>)}
      </select>
    </label>
    {error && <p role="alert" className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
}
