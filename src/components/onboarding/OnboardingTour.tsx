'use client'

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { ArrowLeft, ArrowRight, Download, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { InstallAppGuide, useInstallApp } from '@/components/installApp/InstallAppGuide'
import { readTourPreference, TOUR_EVENT, writeTourPreference } from '@/lib/onboarding/tour'
import { useT } from '@/lib/i18n/client'

/** Sidebar elements carry `data-tour="<id>"`; steps whose element is missing (e.g. Finance hidden) are skipped. */
const STEPS = [
  { id: 'install', title: 'First, install BrightArk', body: 'Add the portal to your home screen or desktop so your cases are always one tap away.' },
  { id: 'overview', title: 'Overview', body: 'Your dashboard: cases that need you, plans waiting for approval, and payments at a glance.' },
  { id: 'aligners', title: 'Clear Aligners', body: 'Submit new aligner cases and follow each one from design to approval under My Orders.' },
  { id: 'dental', title: 'Dental Lab Orders', body: 'Order crowns, bridges, dentures and other lab work, and track every order’s status.' },
  { id: 'finance', title: 'Finance', body: 'See your invoices and what has been paid or is still due.' },
] as const

const FORCE_PARAM = 'tour'

type Rect = { top: number; left: number; width: number; height: number }

/**
 * First-login product tour over the sidebar. Shown to accounts the server marks as new until they close it,
 * and again whenever the "Getting-started tour" switch in My Profile is turned on (or with `?tour=1`).
 * On phones it opens the navigation drawer while it runs.
 */
export function OnboardingTour({ userId, eligible, setDrawerOpen }: { userId: string; eligible: boolean; setDrawerOpen: (open: boolean) => void }) {
  const t = useT()
  const [steps, setSteps] = useState<typeof STEPS[number][] | null>(null)
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState<Rect | null>(null)
  const [mobile, setMobile] = useState(false)
  const [guideOpen, setGuideOpen] = useState(false)
  const install = useInstallApp()
  const cardRef = useRef<HTMLDivElement>(null)
  const [cardHeight, setCardHeight] = useState(220)

  const start = useCallback(() => {
    const isMobile = !window.matchMedia('(min-width: 768px)').matches
    setMobile(isMobile)
    setIndex(0)
    // Wait a beat for the sidebar to settle (it closes its drawer on mount), then open the drawer on phones
    // and keep the steps whose element exists.
    return window.setTimeout(() => {
      if (isMobile) setDrawerOpen(true)
      setSteps(STEPS.filter((step) => document.querySelector(`[data-tour="${step.id}"]`)))
    }, 400)
  }, [setDrawerOpen])

  useEffect(() => {
    const forced = new URLSearchParams(window.location.search).get(FORCE_PARAM) === '1'
    const timer = forced || readTourPreference(userId, eligible) ? start() : undefined
    // The profile switch turns the tour back on: run it right away.
    const onChange = (event: Event) => { if ((event as CustomEvent<{ on: boolean }>).detail?.on) start() }
    window.addEventListener(TOUR_EVENT, onChange)
    return () => { window.clearTimeout(timer); window.removeEventListener(TOUR_EVENT, onChange) }
  }, [eligible, userId, start])

  const step = steps?.[index]

  useLayoutEffect(() => {
    const card = cardRef.current
    if (!card) return
    const observer = new ResizeObserver(() => setCardHeight(card.offsetHeight))
    observer.observe(card)
    return () => observer.disconnect()
  }, [step])

  // Keep the phone drawer open while the tour runs (Escape in the install guide would otherwise close it).
  useEffect(() => { if (step && mobile && !guideOpen) setDrawerOpen(true) }, [step, mobile, guideOpen, setDrawerOpen])

  // Follow the highlighted element (drawer animation, scrolling, resizing).
  useLayoutEffect(() => {
    if (!step) return
    const element = document.querySelector<HTMLElement>(`[data-tour="${step.id}"]`)
    element?.scrollIntoView({ block: 'nearest' })
    let frame = 0
    const measure = () => {
      const box = element?.getBoundingClientRect()
      const next = box && box.width > 0 ? { top: box.top, left: box.left, width: box.width, height: box.height } : null
      setRect((previous) => previous && next && previous.top === next.top && previous.left === next.left && previous.width === next.width && previous.height === next.height ? previous : next)
      frame = window.requestAnimationFrame(measure)
    }
    measure()
    return () => window.cancelAnimationFrame(frame)
  }, [step])

  const close = useCallback(() => {
    setSteps(null)
    writeTourPreference(userId, false)
    if (mobile) setDrawerOpen(false)
    const url = new URL(window.location.href)
    if (url.searchParams.has(FORCE_PARAM)) { url.searchParams.delete(FORCE_PARAM); window.history.replaceState(null, '', url) }
  }, [userId, mobile, setDrawerOpen])

  useEffect(() => {
    if (!step || guideOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
      if (event.key === 'ArrowRight' && steps && index < steps.length - 1) setIndex(index + 1)
      if (event.key === 'ArrowLeft' && index > 0) setIndex(index - 1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [step, guideOpen, close, index, steps])

  if (!steps || !step) return null
  const last = index === steps.length - 1
  const runInstall = async () => {
    if (install.canPrompt) {
      if ((await install.prompt()) === 'accepted') setIndex(index + 1)
      return
    }
    setGuideOpen(true)
  }

  const pad = 6
  // Card beside the sidebar on desktop; on phones above or below the highlight, whichever has room.
  const cardStyle: React.CSSProperties = !rect
    ? { left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }
    : mobile
      ? rect.top + rect.height / 2 > window.innerHeight / 2 ? { left: 12, right: 12, top: 12 } : { left: 12, right: 12, bottom: 12 }
      : { left: rect.left + rect.width + 20, top: Math.max(12, Math.min(rect.top + rect.height / 2 - 60, window.innerHeight - cardHeight - 12)) }
  // The caret points at the middle of the highlighted item, wherever the card ended up.
  const caretTop = rect && typeof cardStyle.top === 'number' ? Math.max(16, Math.min(rect.top + rect.height / 2 - cardStyle.top - 6, cardHeight - 28)) : 0

  return createPortal(<>
    <div className="fixed inset-0 z-[55]" aria-hidden="true" onClick={(event) => event.stopPropagation()} />
    {rect
      ? <div aria-hidden="true" className="pointer-events-none fixed z-[56] rounded-card ring-2 ring-primary transition-all duration-200" style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2, boxShadow: '0 0 0 9999px rgba(0,0,0,0.55)' }} />
      : <div aria-hidden="true" className="fixed inset-0 z-[56] bg-black/55" />}
    <div ref={cardRef} role="dialog" aria-modal="true" aria-labelledby="tour-title" className={`fixed z-[57] rounded-card border border-border bg-surface p-5 shadow-2xl ${mobile ? '' : 'w-80'}`} style={cardStyle}>
      {!mobile && rect && <span aria-hidden="true" className="absolute -left-[7px] h-3 w-3 rotate-45 border-b border-l border-border bg-surface" style={{ top: caretTop }} />}
      <button type="button" onClick={close} aria-label={t('Close tour')} className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-4 w-4" /></button>
      <p className="text-xs font-semibold text-primary">{t('Step {value} of {steps}', { value: index + 1, steps: steps.length })}</p>
      <h2 id="tour-title" className="mt-1 pr-8 text-base font-semibold text-text">{t(step.title)}</h2>
      <p className="mt-1.5 text-sm leading-6 text-text-muted">{t(step.body)}</p>
      {step.id === 'install' && <button type="button" onClick={() => void runInstall()} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-card bg-primary text-sm font-semibold text-white hover:bg-orange-600"><MorphIcon icon={Download} className="h-4 w-4" />{install.installed ? t('Already installed · see steps') : t('Install App')}</button>}
      <div className="mt-4 flex items-center justify-between gap-2">
        <div className="flex gap-1" aria-hidden="true">{steps.map((item, dot) => <span key={item.id} className={`h-1.5 rounded-full transition-all ${dot === index ? 'w-4 bg-primary' : 'w-1.5 bg-border'}`} />)}</div>
        <div className="flex gap-2">
          {index > 0 && <button type="button" onClick={() => setIndex(index - 1)} className="inline-flex h-9 items-center gap-1 rounded-card border border-border px-3 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={ArrowLeft} className="h-3.5 w-3.5" />{t('Back')}</button>}
          <button type="button" onClick={() => (last ? close() : setIndex(index + 1))} className="inline-flex h-9 items-center gap-1 rounded-card bg-text px-3 text-sm font-semibold text-white hover:bg-neutral-700">{last ? t('Get started') : t('Next')}{!last && <MorphIcon icon={ArrowRight} className="h-3.5 w-3.5" />}</button>
        </div>
      </div>
    </div>
    {guideOpen && install.platform && <InstallAppGuide platform={install.platform} installed={install.installed} onClose={() => setGuideOpen(false)} />}
  </>, document.body)
}
