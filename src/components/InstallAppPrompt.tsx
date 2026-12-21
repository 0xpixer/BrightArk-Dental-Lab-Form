'use client'

import { useEffect, useState } from 'react'
import { SquarePlus, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { InstallAppGuide, useInstallApp } from '@/components/installApp/InstallAppGuide'
import { isMobilePlatform } from '@/lib/installApp'
import { useT } from '@/lib/i18n/client'

const DISMISS_KEY = 'brightark-install-prompt-dismissed-at'
const SNOOZE_MS = 30 * 24 * 60 * 60 * 1000

/**
 * One-time banner suggesting installing the portal as an app (phones and desktops). Hidden once installed
 * or dismissed (for 30 days); the sidebar's "Install App" entry stays available regardless.
 */
export function InstallAppPrompt() {
  const t = useT()
  const { platform, canPrompt, installed, prompt } = useInstallApp()
  const [ready, setReady] = useState(false)
  const [snoozed, setSnoozed] = useState(true)
  const [guideOpen, setGuideOpen] = useState(false)

  useEffect(() => {
    let dismissedAt = 0
    try { dismissedAt = Number(window.localStorage.getItem(DISMISS_KEY) ?? 0) } catch { /* storage blocked */ }
    setSnoozed(Date.now() - dismissedAt < SNOOZE_MS)
    const timer = window.setTimeout(() => setReady(true), 1500)
    return () => window.clearTimeout(timer)
  }, [])

  const dismiss = () => {
    setSnoozed(true)
    try { window.localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* storage blocked */ }
  }

  if (!platform) return null
  const mobile = isMobilePlatform(platform)
  // Desktops only get the banner where installing is actually possible.
  const offerable = mobile || canPrompt || platform === 'mac-safari'
  const show = ready && !snoozed && !installed && offerable

  const install = async () => {
    if (canPrompt && (await prompt()) !== null) return
    setGuideOpen(true)
  }

  return <>
    {show && !guideOpen && <div role="dialog" aria-label={t('Install BrightArk')} className={`fixed z-40 rounded-2xl bg-neutral-900/95 px-4 pb-4 pt-3.5 text-center text-white shadow-2xl backdrop-blur ${mobile ? 'inset-x-3 bottom-3' : 'bottom-5 right-5 w-80'}`} style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      <button type="button" onClick={dismiss} aria-label={t('Dismiss')} className="absolute right-0.5 top-0.5 grid h-10 w-10 place-items-center rounded-full text-white/70 hover:text-white"><MorphIcon icon={X} className="h-4 w-4" /></button>
      <p className="px-8 text-sm leading-6">{mobile ? t('Install BrightArk on your phone to open your orders in one tap.') : t('Install BrightArk on this computer to open the portal in its own window.')}</p>
      <button type="button" onClick={() => void install()} className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-card bg-primary text-sm font-semibold text-white hover:bg-orange-600"><MorphIcon icon={SquarePlus} className="h-4 w-4" />{canPrompt ? t('Install app') : t('Show me how')}</button>
    </div>}
    {guideOpen && <InstallAppGuide platform={platform} installed={installed} onClose={() => setGuideOpen(false)} />}
  </>
}
