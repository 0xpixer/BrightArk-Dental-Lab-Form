'use client'

import { signOut } from 'next-auth/react'
import { DoorOpen, LogOut } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { useT } from '@/lib/i18n/client'

/** My Profile card for signing out; the sidebars no longer have their own Sign Out button. */
export function SignOutCard({ className = 'mx-auto mt-6 max-w-2xl' }: { className?: string }) {
  const t = useT()
  return (
    <section className={`${className} rounded-card border border-border bg-surface p-5`}>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-text">{t('Sign out')}</h2>
          <p className="mt-1 text-sm text-text-muted">{t('Sign out of BrightArk on this device.')}</p>
        </div>
        <button type="button" onClick={() => signOut({ callbackUrl: '/admin/login' })} className="inline-flex h-10 shrink-0 items-center gap-2 rounded-card border border-border px-4 text-sm font-medium text-text hover:border-red-300 hover:bg-red-50 hover:text-red-600">
          <MorphIcon icon={LogOut} hoverIcon={DoorOpen} className="h-4 w-4" />{t('Sign Out')}
        </button>
      </div>
    </section>
  )
}
