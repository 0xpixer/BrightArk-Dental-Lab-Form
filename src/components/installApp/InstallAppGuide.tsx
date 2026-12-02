'use client'

import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import { CircleCheck, Compass, Ellipsis, EllipsisVertical, MonitorDown, Share, SquarePlus, X, type IconNode } from 'lucide'
import { createPortal } from 'react-dom'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { detectInstallPlatform, installStore, isRunningInstalled, type InstallPlatform } from '@/lib/installApp'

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

function steps(platform: InstallPlatform): { title: string; steps: ReactNode[]; note?: string } {
  switch (platform) {
    case 'ios': return { title: 'Add to your iPhone or iPad', steps: [
      <>Tap the Share button <Key icon={Share} /> in the browser toolbar (bottom of the screen in Safari, top right in Chrome).</>,
      <>Scroll down and tap <Label>Add to Home Screen</Label> <Key icon={SquarePlus} />.</>,
      <>Tap <Label>Add</Label>. BrightArk now opens from its icon on your home screen.</>,
    ] }
    case 'mac-safari': return { title: 'Add to your Mac Dock', steps: [
      <>In the menu bar, choose <Label>File</Label> → <Label>Add to Dock…</Label> (or tap Share <Key icon={Share} /> → <Label>Add to Dock</Label>).</>,
      <>Click <Label>Add</Label>. BrightArk opens from the Dock and Launchpad like any other app.</>,
    ], note: 'Requires macOS Sonoma (Safari 17) or later.' }
    case 'in-app': return { title: 'Open in your browser first', steps: [
      <>This page is open inside another app (WhatsApp, Instagram, WeChat…), which can&rsquo;t install apps.</>,
      <>Tap the menu <Key icon={Ellipsis} /> in the top corner and choose <Label>Open in browser</Label> (Safari or Chrome) <Key icon={Compass} />.</>,
      <>Then tap <Label>Install App</Label> again.</>,
    ] }
    case 'android': return { title: 'Add to your Android home screen', steps: [
      <>Tap the browser menu <Key icon={EllipsisVertical} /> (top right in Chrome, bottom in Samsung Internet).</>,
      <>Tap <Label>Install app</Label> or <Label>Add to Home screen</Label> <Key icon={SquarePlus} />.</>,
      <>Confirm with <Label>Install</Label>. BrightArk now opens from its icon on your home screen.</>,
    ] }
    case 'desktop-edge': return { title: 'Install with Microsoft Edge', steps: [
      <>Click the install icon <Key icon={MonitorDown} /> at the right of the address bar, or open the menu <Key icon={Ellipsis} /> → <Label>Apps</Label> → <Label>Install this site as an app</Label>.</>,
      <>Click <Label>Install</Label>. BrightArk opens in its own window from the Start menu, taskbar or Dock.</>,
    ] }
    case 'desktop-chrome': return { title: 'Install with Google Chrome', steps: [
      <>Click the install icon <Key icon={MonitorDown} /> at the right of the address bar, or open the menu <Key icon={EllipsisVertical} /> → <Label>Cast, save and share</Label> → <Label>Install page as app…</Label>.</>,
      <>Click <Label>Install</Label>. BrightArk opens in its own window from the Start menu, taskbar or Dock.</>,
    ] }
    default: return { title: 'Install BrightArk', steps: [
      <>This browser can&rsquo;t install web apps. Open this page in <Label>Google Chrome</Label>, <Label>Microsoft Edge</Label> or, on a Mac, <Label>Safari</Label>.</>,
      <>Then click <Label>Install App</Label> again.</>,
    ] }
  }
}

export function InstallAppGuide({ platform, installed, onClose }: { platform: InstallPlatform; installed: boolean; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  const guide = steps(platform)
  // Portal: the sidebar is a transformed drawer, which would trap a fixed overlay inside it.
  return createPortal(<div className="fixed inset-0 z-[60] grid place-items-end bg-black/45 p-3 sm:place-items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="install-guide-title" className="relative w-full max-w-md rounded-card border border-border bg-surface p-5 shadow-2xl" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
      <button type="button" onClick={onClose} aria-label="Close" className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-4 w-4" /></button>
      <h2 id="install-guide-title" className="pr-8 text-base font-semibold text-text">{guide.title}</h2>
      {installed && <p className="mt-2 flex items-start gap-2 rounded-card bg-green-50 px-3 py-2 text-xs leading-5 text-green-800"><MorphIcon icon={CircleCheck} className="mt-0.5 h-3.5 w-3.5 shrink-0" />BrightArk is already installed here. Follow these steps to install it on another device or browser.</p>}
      <ol className="mt-4 space-y-3">
        {guide.steps.map((step, index) => <li key={index} className="flex gap-3 text-sm leading-7 text-text-muted"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-semibold text-white">{index + 1}</span><span>{step}</span></li>)}
      </ol>
      {guide.note && <p className="mt-3 text-xs text-text-muted">{guide.note}</p>}
      <button type="button" onClick={onClose} className="mt-5 inline-flex h-10 w-full items-center justify-center rounded-card border border-border text-sm font-semibold text-text hover:bg-bg">Got it</button>
    </div>
  </div>, document.body)
}
