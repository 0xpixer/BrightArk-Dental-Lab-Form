'use client'

import { useEffect, useState } from 'react'
import { openStatus } from '@/lib/clinicLocator/finder'
import type { PublicClinic } from '@/lib/clinicLocator/locator'

/** The current time, set after mount so server and browser render the same first frame. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState<Date | null>(null)
  useEffect(() => {
    setNow(new Date())
    const timer = setInterval(() => setNow(new Date()), intervalMs)
    return () => clearInterval(timer)
  }, [intervalMs])
  return now
}

export function OpenBadge({ clinic, className = '' }: { clinic: Pick<PublicClinic, 'hours' | 'closures' | 'timezone'>; className?: string }) {
  const now = useNow()
  if (!now) return null
  const status = openStatus(clinic, now)
  if (status.state === 'unknown') return null
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${status.state === 'open' ? 'text-green-700' : 'text-text-muted'} ${className}`}>
      <span className={`h-2 w-2 rounded-full ${status.state === 'open' ? 'bg-green-600' : 'bg-neutral-400'}`} aria-hidden />
      {status.label}
    </span>
  )
}
