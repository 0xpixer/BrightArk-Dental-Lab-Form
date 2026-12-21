'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { BrightArkLogo } from './BrightArkLogo'
import { useT } from '@/lib/i18n/client'

type SignedInUser = { name?: string | null; username?: string; role?: string }

export function FormHeader() {
  const t = useT()
  const [user, setUser] = useState<SignedInUser | null>(null)

  useEffect(() => {
    fetch('/api/auth/session')
      .then(async (response) => response.ok ? response.json() : null)
      .then((data) => setUser(data?.user ?? null))
      .catch(() => undefined)
  }, [])

  const dashboardHref = user?.role === 'doctor' || user?.role === 'clinic_staff'
    ? '/portal/overview'
    : '/admin/overview'
  const displayName = user?.name || user?.username

  return (
    <header className="sticky top-0 z-50 border-b border-border bg-surface">
      <div className="mx-auto flex max-w-form items-center justify-between gap-4 px-4 py-3 md:px-6">
        <div className="shrink-0"><BrightArkLogo /></div>
        <h1 className="hidden flex-1 text-center text-sm font-semibold text-secondary sm:block md:text-base">{t('Dental Lab Order Form')}</h1>
        <div className="flex shrink-0 items-center gap-3 text-xs font-medium md:text-sm">
          <Link href={dashboardHref} className="text-text hover:text-text-muted">{t('Dashboard')}</Link>
          {displayName ? (<span className="text-text-muted">{t('Hi, {displayName}', { displayName })}</span>) : (<>
              <Link href="/admin/login?callbackUrl=/portal/orders" className="text-text hover:text-text-muted">{t('Sign In')}</Link>
              <Link href="/register" className="text-text hover:underline">{t('Register')}</Link>
            </>)}
        </div>
      </div>
      <h1 className="border-t border-border px-4 py-2 text-center text-sm font-semibold text-secondary sm:hidden">{t('Dental Lab Order Form')}</h1>
    </header>
  )
}
