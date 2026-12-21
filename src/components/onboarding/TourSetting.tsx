'use client'

import { useEffect, useState } from 'react'
import { readTourPreference, TOUR_EVENT, writeTourPreference } from '@/lib/onboarding/tour'
import { useT } from '@/lib/i18n/client'

/** My Profile switch for the getting-started tour. Turning it on runs the tour again right away. */
export function TourSetting({ userId, eligible }: { userId: string; eligible: boolean }) {
  const t = useT()
  const [on, setOn] = useState<boolean | null>(null)

  useEffect(() => {
    setOn(readTourPreference(userId, eligible))
    const onChange = (event: Event) => setOn(Boolean((event as CustomEvent<{ on: boolean }>).detail?.on))
    window.addEventListener(TOUR_EVENT, onChange)
    return () => window.removeEventListener(TOUR_EVENT, onChange)
  }, [userId, eligible])

  return (
    <section className="mx-auto mt-6 max-w-2xl rounded-card border border-border bg-surface p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text" id="tour-setting-label">{t('Getting-started tour')}</h2>
          <p className="mt-1 text-sm text-text-muted">{t('A quick walk through installing the app, Overview, Clear Aligners, Dental Lab and Finance. Turn it on to see it again.')}</p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(on)}
          aria-labelledby="tour-setting-label"
          disabled={on === null}
          onClick={() => writeTourPreference(userId, !on)}
          className={`relative mt-0.5 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-50 ${on ? 'bg-primary' : 'bg-border'}`}
        >
          <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? 'translate-x-[22px]' : 'translate-x-0.5'}`} />
        </button>
      </div>
    </section>
  )
}
