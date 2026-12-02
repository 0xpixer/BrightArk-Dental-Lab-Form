'use client'

import { useEffect, useState, type MouseEvent } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { ArrowLeft } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'

const KEY = 'brightark-overview-return'

interface OverviewReturn { overview: string; target: string }

function read(): OverviewReturn | null {
  try { return JSON.parse(window.sessionStorage.getItem(KEY) ?? 'null') } catch { return null }
}
function clear() {
  try { window.sessionStorage.removeItem(KEY) } catch { /* storage blocked */ }
}

/** Same page or one nested in the other (a list and its detail pages). */
function related(a: string, b: string) {
  return a === b || a.startsWith(`${b}/`) || b.startsWith(`${a}/`)
}

/**
 * onClickCapture for the overview: when a tile or row link is followed, remember the overview's URL
 * (with its filters, which live in the query string) so the list page can link straight back to it.
 */
export function rememberOverviewReturn(event: MouseEvent<HTMLElement>) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const anchor = (event.target as HTMLElement).closest('a')
  if (!anchor || anchor.target === '_blank') return
  const url = new URL(anchor.href, window.location.href)
  if (url.origin !== window.location.origin || url.pathname === window.location.pathname) return
  try {
    window.sessionStorage.setItem(KEY, JSON.stringify({ overview: window.location.pathname + window.location.search, target: url.pathname } satisfies OverviewReturn))
  } catch { /* storage blocked */ }
}

/** "Back to Overview" above a page opened from an overview tile; it goes away once the user moves elsewhere. */
export function BackToOverview() {
  const pathname = usePathname()
  const [back, setBack] = useState<string | null>(null)

  useEffect(() => {
    const saved = read()
    if (!saved) { setBack(null); return }
    const overviewPath = saved.overview.split('?')[0]
    if (pathname === overviewPath) { setBack(null); return }
    if (related(pathname, saved.target)) { setBack(saved.overview); return }
    // Left the list for another section: forget the way back.
    clear()
    setBack(null)
  }, [pathname])

  if (!back) return null
  return (
    <div className="mx-auto mb-3 w-full max-w-7xl">
      <Link href={back} onClick={clear} className="inline-flex h-9 items-center gap-1.5 rounded-card pl-1.5 pr-3 text-sm font-semibold text-text-muted transition-colors hover:bg-surface hover:text-text max-md:h-10">
        <MorphIcon icon={ArrowLeft} className="h-4 w-4" />Back to Overview
      </Link>
    </div>
  )
}
