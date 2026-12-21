'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CircleCheck, Compass, Ellipsis, EllipsisVertical, MonitorDown, Share, SquarePlus, X, type IconNode } from 'lucide'
import { createPortal } from 'react-dom'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { detectInstallPlatform, installStore, isRunningInstalled, type InstallPlatform } from '@/lib/installApp'
import type { Translate } from '@/lib/i18n/translate'
import { useT } from '@/lib/i18n/client'

/** Shared install state: platform, whether a one-click install is available, and whether we're already the app. */
export function useInstallApp() {
  const { event, installed } = useSyncExternalStore(installStore.subscribe, installStore.getSnapshot, installStore.getServerSnapshot)
  const [platform, setPlatform] = useState<InstallPlatform | null>(null)
  const [standalone, setStandalone] = useState(false)
  useEffect(() => {
    setPlatform(detectInstallPlatform(navigator.userAgent, navigator.maxTouchPoints))
    setStandalone(isRunningInstalled())
  }, [])
  return { platform, canPrompt: event !== null, installed: installed || standalone, standalone, prompt: installStore.prompt }
}

const Key = ({ icon }: { icon: IconNode }) => <span className="mx-0.5 inline-grid h-6 w-6 place-items-center rounded-md border border-border bg-bg align-middle text-text"><MorphIcon icon={icon} className="h-3.5 w-3.5" /></span>
const Label = ({ children }: { children: ReactNode }) => <span className="whitespace-nowrap font-semibold text-text">{children}</span>

function steps(platform: InstallPlatform, t: Translate): { title: string; steps: ReactNode[]; note?: string } {
  switch (platform) {
    case 'ios': return { title: t('Add to your iPhone or iPad'), steps: [
      <>{t('Tap the Share button')}{' '}<Key icon={Share} />{' '}{t('in the browser toolbar (bottom of the screen in Safari, top right in Chrome).')}</>,
      <>{t('Scroll down and tap')}{' '}<Label>{t('Add to Home Screen')}</Label> <Key icon={SquarePlus} />.</>,
      <>{t('Tap')}{' '}<Label>{t('Add')}</Label>{t('. BrightArk now opens from its icon on your home screen.')}</>,
    ] }
    case 'mac-safari': return { title: t('Add to your Mac Dock'), steps: [
      <>{t('In the menu bar, choose')}{' '}<Label>{t('File')}</Label> → <Label>{t('Add to Dock…')}</Label>{' '}{t('(or tap Share')}{' '}<Key icon={Share} /> → <Label>{t('Add to Dock')}</Label>).</>,
      <>{t('Click')}{' '}<Label>{t('Add')}</Label>{t('. BrightArk opens from the Dock and Launchpad like any other app.')}</>,
    ], note: t('Requires macOS Sonoma (Safari 17) or later.') }
    case 'in-app': return { title: t('Open in your browser first'), steps: [
      <>{t('This page is open inside another app (WhatsApp, Instagram, WeChat…), which can’t install apps.')}</>,
      <>{t('Tap the menu')}{' '}<Key icon={Ellipsis} />{' '}{t('in the top corner and choose')}{' '}<Label>{t('Open in browser')}</Label>{' '}{t('(Safari or Chrome)')}{' '}<Key icon={Compass} />.</>,
      <>{t('Then tap')}{' '}<Label>{t('Install App')}</Label>{' '}{t('again.')}</>,
    ] }
    case 'android': return { title: t('Add to your Android home screen'), steps: [
      <>{t('Tap the browser menu')}{' '}<Key icon={EllipsisVertical} />{' '}{t('(top right in Chrome, bottom in Samsung Internet).')}</>,
      <>{t('Tap')}{' '}<Label>{t('Install app')}</Label>{' '}{t('or')}{' '}<Label>{t('Add to Home screen')}</Label> <Key icon={SquarePlus} />.</>,
      <>{t('Confirm with')}{' '}<Label>{t('Install')}</Label>{t('. BrightArk now opens from its icon on your home screen.')}</>,
    ] }
    case 'desktop-edge': return { title: t('Install with Microsoft Edge'), steps: [
      <>{t('Click the install icon')}{' '}<Key icon={MonitorDown} />{' '}{t('at the right of the address bar, or open the menu')}{' '}<Key icon={Ellipsis} /> → <Label>{t('Apps')}</Label> → <Label>{t('Install this site as an app')}</Label>.</>,
      <>{t('Click')}{' '}<Label>{t('Install')}</Label>{t('. BrightArk opens in its own window from the Start menu, taskbar or Dock.')}</>,
    ] }
    case 'desktop-chrome': return { title: t('Install with Google Chrome'), steps: [
      <>{t('Click the install icon')}{' '}<Key icon={MonitorDown} />{' '}{t('at the right of the address bar, or open the menu')}{' '}<Key icon={EllipsisVertical} /> → <Label>{t('Cast, save and share')}</Label> → <Label>{t('Install page as app…')}</Label>.</>,
      <>{t('Click')}{' '}<Label>{t('Install')}</Label>{t('. BrightArk opens in its own window from the Start menu, taskbar or Dock.')}</>,
    ] }
    default: return { title: t('Install BrightArk'), steps: [
      <>{t('This browser can’t install web apps. Open this page in')}{' '}<Label>{t('Google Chrome')}</Label>, <Label>{t('Microsoft Edge')}</Label>{' '}{t('or, on a Mac,')}{' '}<Label>{t('Safari')}</Label>.</>,
      <>{t('Then click')}{' '}<Label>{t('Install App')}</Label>{' '}{t('again.')}</>,
    ] }
  }
}

export function InstallAppGuide({ platform, installed, onClose }: { platform: InstallPlatform; installed: boolean; onClose: () => void }) {
  const t = useT()
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const guide = steps(platform, t)
  // Portal: the sidebar is a transformed drawer, which would trap a fixed overlay inside it.
  return createPortal(<div className="fixed inset-0 z-[60] grid place-items-end bg-black/45 p-3 sm:place-items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="install-guide-title" className="relative w-full max-w-md rounded-card border border-border bg-surface p-5 shadow-2xl" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      <button type="button" onClick={onClose} aria-label={t('Close')} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-4 w-4" /></button>
      <h2 id="install-guide-title" className="pr-8 text-base font-semibold text-text">{guide.title}</h2>
      {installed && <p className="mt-2 flex items-start gap-2 rounded-card bg-green-50 px-3 py-2 text-xs leading-5 text-green-800"><MorphIcon icon={CircleCheck} className="mt-0.5 h-3.5 w-3.5 shrink-0" />{t('BrightArk is already installed here. Follow these steps to install it on another device or browser.')}</p>}
      <ol className="mt-4 space-y-3">
        {guide.steps.map((step, index) => <li key={index} className="flex gap-3 text-sm leading-7 text-text-muted"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-white">{index + 1}</span><span>{step}</span></li>)}
      </ol>
      {guide.note && <p className="mt-3 text-xs text-text-muted">{guide.note}</p>}
      <button type="button" onClick={onClose} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-card border border-border text-sm font-semibold text-text hover:bg-bg">{t('Got it')}</button>
    </div>
  </div>, document.body)
}
