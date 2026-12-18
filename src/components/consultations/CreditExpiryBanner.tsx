'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

/** December reminder on the portal overview when unused consultation credits are about to expire. */
export function CreditExpiryBanner() {
  const [credits, setCredits] = useState<{ balance: number; expiresOn: string; expiringSoon: boolean } | null>(null)
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    if (sessionStorage.getItem('consultation-expiry-banner') === 'hidden') { setHidden(true); return }
    fetch('/api/portal/consultations?summary=1', { cache: 'no-store' }).then((response) => response.ok ? response.json() : null).then((payload) => setCredits(payload?.credits ?? null)).catch(() => undefined)
  }, [])
  if (hidden || !credits?.expiringSoon) return null
  return <div className="mb-4 flex flex-col gap-2 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
    <span>You have <b>{credits.balance}</b> unused consultation credit{credits.balance === 1 ? '' : 's'} that expire on {new Date(`${credits.expiresOn}T12:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}.</span>
    <span className="flex gap-3"><Link href="/portal/consultations" className="font-semibold underline">Book now</Link><button type="button" className="text-amber-800" onClick={() => { sessionStorage.setItem('consultation-expiry-banner', 'hidden'); setHidden(true) }}>Dismiss</button></span>
  </div>
}
