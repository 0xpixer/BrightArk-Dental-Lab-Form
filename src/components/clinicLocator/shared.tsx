'use client'

import { createContext, useContext } from 'react'
import Link from 'next/link'
import { FLAG_LABEL, type ListingFlag } from '@/lib/clinicLocator/locator'

export const inputClass = 'h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-9'
export const buttonClass = 'inline-flex h-10 items-center justify-center gap-2 rounded-card border border-border bg-surface px-3 text-sm font-medium text-text hover:bg-bg disabled:cursor-not-allowed disabled:opacity-40 md:h-9'
export const primaryButtonClass = 'inline-flex h-10 items-center justify-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40 md:h-9'
export const labelClass = 'mb-1 block text-xs font-medium text-text-muted'

/** API base, so the preview page can point the screens at mock routes. */
export const LocatorApiBase = createContext('/api/admin/clinic-locator')
export const useLocatorApi = () => useContext(LocatorApiBase)

export async function callApi<T = unknown>(url: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...init, headers: init.body && typeof init.body === 'string' ? { 'Content-Type': 'application/json', ...init.headers } : init.headers })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error((data as { error?: string }).error ?? 'Something went wrong.')
  return data as T
}

const STATUS_STYLE: Record<string, string> = {
  published: 'bg-green-50 text-green-800 ring-green-200',
  draft: 'bg-neutral-100 text-neutral-700 ring-neutral-200',
  hidden: 'bg-red-50 text-red-800 ring-red-200',
}

export function StatusPill({ status }: { status: string }) {
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium capitalize ring-1 ring-inset ${STATUS_STYLE[status] ?? STATUS_STYLE.draft}`}>{status}</span>
}

const FLAG_STYLE: Record<ListingFlag, string> = {
  no_consent: 'bg-amber-50 text-amber-800 ring-amber-200',
  no_orders: 'bg-red-50 text-red-800 ring-red-200',
  not_verified: 'bg-amber-50 text-amber-800 ring-amber-200',
  geocode_failed: 'bg-red-50 text-red-800 ring-red-200',
  review_requested: 'bg-blue-50 text-blue-800 ring-blue-200',
}

export function FlagPill({ flag }: { flag: ListingFlag }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${FLAG_STYLE[flag]}`}>{FLAG_LABEL[flag]}</span>
}

export function LocatorTabs({ active, base = '/admin/clinic-locator', newEnquiries }: { active: 'listings' | 'enquiries'; base?: string; newEnquiries?: number }) {
  const tab = (href: string, label: string, on: boolean, count?: number) => (
    <Link href={href} aria-current={on ? 'page' : undefined} className={`inline-flex h-9 items-center gap-2 rounded-md px-4 text-sm font-medium ${on ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text'}`}>
      {label}{count ? <span className="rounded-full bg-primary px-1.5 text-xs font-semibold text-white">{count}</span> : null}
    </Link>
  )
  return <nav aria-label="Clinic locator" className="inline-flex rounded-card border border-border bg-bg p-1">
    {tab(base, 'Listings', active === 'listings')}
    {tab(`${base}/enquiries`, 'Enquiries', active === 'enquiries', newEnquiries)}
  </nav>
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return '—'
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
}
