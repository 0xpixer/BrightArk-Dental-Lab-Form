'use client'

import { useEffect, useRef, useState, type FormEvent, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react'
import { Send, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { useT } from '@/lib/i18n/client'
import { AssistantAvatar, type AssistantAvatarState } from './AssistantAvatar'
import {
  DEFAULT_LAUNCHER_OFFSET,
  DRAG_THRESHOLD,
  LAUNCHER_STORAGE_KEY,
  clampLauncherOffset,
  launcherOnLeft,
  parseLauncherOffset,
  type LauncherOffset,
} from './launcherPosition'

type Turn = { role: 'user' | 'assistant'; content: string }

const STORAGE_KEY = 'brightark-assistant-v1'
const MAX_CHARS = 2000
/** How long the avatar keeps a short-lived state: listening after the last keystroke, error after a failure. */
const TYPING_MS = 1200
const ERROR_MS = 2500

/** The avatar talks for about as long as a reply takes to read at a glance. */
function talkingMs(reply: string) {
  return Math.min(4000, 1200 + reply.length * 12)
}

/** Bold, links and bullet lists — the only Markdown the assistant is told to use. Rendered as React nodes, never HTML. */
function inline(text: string): ReactNode[] {
  // Links are web links or Portal paths such as the FAQ's Academy articles (/portal/academy/…).
  return text.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\((?:https?:\/\/[^\s)]+|\/[A-Za-z0-9][A-Za-z0-9/_-]*)\))/g).map((part, index) => {
    const bold = /^\*\*([^*]+)\*\*$/.exec(part)
    if (bold) return <strong key={index}>{bold[1]}</strong>
    const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part)
    if (link) return <a key={index} href={link[2]} target="_blank" rel="noopener noreferrer" className="text-primary underline">{link[1]}</a>
    const path = /^\[([^\]]+)\]\((\/[A-Za-z0-9][A-Za-z0-9/_-]*)\)$/.exec(part)
    if (path) return <a key={index} href={path[2]} className="text-primary underline">{path[1]}</a>
    return part
  })
}

function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: string[] = []
  const flush = () => {
    if (list.length) blocks.push(<ul key={blocks.length} className="list-disc space-y-0.5 pl-5">{list.map((item, i) => <li key={i}>{inline(item)}</li>)}</ul>)
    list = []
  }
  for (const line of text.split('\n')) {
    const item = /^\s*(?:[-*]|\d+\.)\s+(.*)$/.exec(line)
    if (item) { list.push(item[1]); continue }
    flush()
    if (line.trim()) blocks.push(<p key={blocks.length}>{inline(line)}</p>)
  }
  flush()
  return <div className="space-y-2">{blocks}</div>
}

/**
 * On phones the on-screen keyboard covers the bottom of the page without resizing it (iOS Safari), so a panel
 * pinned to the bottom ends up behind the keyboard. While the keyboard is up, this returns where the visible
 * area ends and how tall it is, so the panel can sit just above the keyboard.
 */
function useKeyboardInset(active: boolean) {
  const [inset, setInset] = useState<{ bottom: number; height: number } | null>(null)
  useEffect(() => {
    const viewport = typeof window !== 'undefined' ? window.visualViewport : null
    if (!active || !viewport) { setInset(null); return }
    const update = () => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop
      setInset(window.innerWidth < 640 && window.innerHeight - viewport.height > 120 ? { bottom: Math.max(0, covered), height: viewport.height } : null)
    }
    update()
    viewport.addEventListener('resize', update)
    viewport.addEventListener('scroll', update)
    return () => { viewport.removeEventListener('resize', update); viewport.removeEventListener('scroll', update) }
  }, [active])
  return inset
}

/**
 * The floating button can be dragged anywhere so it never hides a button or text the user needs. The spot is
 * remembered in this browser and kept inside the window when it is resized. A press that barely moves is a tap.
 */
function useDraggableLauncher(onTap: () => void) {
  const [offset, setOffset] = useState<LauncherOffset>(DEFAULT_LAUNCHER_OFFSET)
  const [viewportWidth, setViewportWidth] = useState(0)
  const drag = useRef<{ id: number; x: number; y: number; start: LauncherOffset; moved: boolean } | null>(null)
  const viewport = () => ({ width: window.innerWidth, height: window.innerHeight })

  useEffect(() => {
    let saved: LauncherOffset | null = null
    try { saved = parseLauncherOffset(window.localStorage.getItem(LAUNCHER_STORAGE_KEY)) } catch { /* storage blocked */ }
    const fit = () => { setViewportWidth(window.innerWidth); setOffset((current) => clampLauncherOffset(current, viewport())) }
    setOffset(clampLauncherOffset(saved ?? DEFAULT_LAUNCHER_OFFSET, viewport()))
    setViewportWidth(window.innerWidth)
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])

  const handlers = {
    onPointerDown(event: ReactPointerEvent<HTMLButtonElement>) {
      if (event.button !== 0) return
      drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, start: offset, moved: false }
      event.currentTarget.setPointerCapture(event.pointerId)
    },
    onPointerMove(event: ReactPointerEvent<HTMLButtonElement>) {
      const current = drag.current
      if (!current || current.id !== event.pointerId) return
      const dx = event.clientX - current.x
      const dy = event.clientY - current.y
      if (!current.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return
      current.moved = true
      setOffset(clampLauncherOffset({ right: current.start.right - dx, bottom: current.start.bottom - dy }, viewport()))
    },
    onPointerUp(event: ReactPointerEvent<HTMLButtonElement>) {
      const current = drag.current
      if (!current || current.id !== event.pointerId) return
      drag.current = null
      if (!current.moved) { onTap(); return }
      setOffset((latest) => {
        try { window.localStorage.setItem(LAUNCHER_STORAGE_KEY, JSON.stringify(latest)) } catch { /* storage blocked */ }
        return latest
      })
    },
    onPointerCancel() { drag.current = null },
    /** Keyboard users open it with Enter or Space; pointer taps are handled on pointer up. */
    onClick(event: ReactMouseEvent<HTMLButtonElement>) { if (event.detail === 0) onTap() },
  }
  return { offset, onLeft: viewportWidth > 0 && launcherOnLeft(offset, viewportWidth), handlers }
}

function newConversationId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : String(Date.now())
}

/** Floating AI assistant, shown on every page of the doctor portal and the admin dashboard. */
export function AssistantWidget({ canAskAboutOrders }: { canAskAboutOrders: boolean }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [conversationId, setConversationId] = useState('')
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const listRef = useRef<HTMLDivElement>(null)
  const [moment, setMoment] = useState<'listening' | 'talking' | 'error' | null>(null)
  const momentTimer = useRef<ReturnType<typeof setTimeout>>()

  /** Shows a short-lived avatar state, then returns to idle. */
  const flash = (state: 'listening' | 'talking' | 'error', ms: number) => {
    clearTimeout(momentTimer.current)
    setMoment(state)
    momentTimer.current = setTimeout(() => setMoment(null), ms)
  }
  useEffect(() => () => clearTimeout(momentTimer.current), [])
  const keyboard = useKeyboardInset(open)
  const launcher = useDraggableLauncher(() => setOpen(true))
  const avatarState: AssistantAvatarState = busy ? 'thinking' : moment ?? 'idle'

  useEffect(() => {
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) ?? 'null') as { id?: string; turns?: Turn[] } | null
      if (saved?.id && Array.isArray(saved.turns)) { setConversationId(saved.id); setTurns(saved.turns); return }
    } catch { /* storage blocked */ }
    setConversationId(newConversationId())
  }, [])

  useEffect(() => {
    if (!conversationId) return
    try { window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ id: conversationId, turns })) } catch { /* storage blocked */ }
  }, [conversationId, turns])

  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight }) }, [turns, busy, open])

  const errorText = (code: string) =>
    code === 'rate_limited' ? t('You have sent a lot of questions. Please wait a moment and try again.')
      : code === 'refused' ? t('Sorry, I can’t help with that. Please contact BrightArk support.')
        : t('The assistant is unavailable right now. Please try again later.')

  const send = async (event: FormEvent) => {
    event.preventDefault()
    const text = draft.trim().slice(0, MAX_CHARS)
    if (!text || busy) return
    const next: Turn[] = [...turns, { role: 'user', content: text }]
    setTurns(next)
    setDraft('')
    setError('')
    setBusy(true)
    try {
      const response = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversationId, messages: next }),
      })
      const data = (await response.json().catch(() => ({}))) as { reply?: string; error?: string }
      if (response.ok && data.reply) { setTurns([...next, { role: 'assistant', content: data.reply }]); flash('talking', talkingMs(data.reply)) }
      else { setTurns(turns); setDraft(text); setError(errorText(data.error ?? '')); flash('error', ERROR_MS) }
    } catch {
      setTurns(turns); setDraft(text); setError(errorText('')); flash('error', ERROR_MS)
    } finally {
      setBusy(false)
    }
  }

  const reset = () => { setTurns([]); setError(''); setConversationId(newConversationId()) }

  if (!open) {
    return <button type="button" {...launcher.handlers} aria-label={t('AI Assistant')} title={t('AI Assistant — drag to move')} className="fixed z-30 grid h-16 w-16 cursor-grab touch-none select-none place-items-center rounded-full border border-orange-100 bg-surface shadow-lg transition-transform duration-brand hover:scale-105 active:cursor-grabbing print:hidden" style={{ right: launcher.offset.right, bottom: `calc(${launcher.offset.bottom}px + env(safe-area-inset-bottom))` }}>
      <AssistantAvatar state={avatarState} size={52} />
    </button>
  }

  return <section role="dialog" aria-label={t('AI Assistant')} className={`fixed inset-x-0 bottom-0 z-50 flex h-[85dvh] flex-col rounded-t-2xl border border-border bg-surface shadow-2xl sm:inset-x-auto sm:bottom-5 ${launcher.onLeft ? 'sm:left-5' : 'sm:right-5'} sm:h-[min(640px,calc(100dvh-2.5rem))] sm:w-[400px] sm:rounded-2xl print:hidden`} style={keyboard ? { bottom: keyboard.bottom, height: keyboard.height } : undefined}>
    <header className="flex items-center gap-2 border-b border-border px-4 py-3">
      <AssistantAvatar state={avatarState} size={36} />
      <h2 className="flex-1 text-sm font-semibold text-text">{t('AI Assistant')}</h2>
      {turns.length > 0 && <button type="button" onClick={reset} className="rounded-card px-2 py-1 text-xs text-text-muted hover:bg-bg hover:text-text">{t('New chat')}</button>}
      <button type="button" onClick={() => setOpen(false)} aria-label={t('Close')} className="grid h-9 w-9 place-items-center rounded-full text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-4 w-4" /></button>
    </header>
    <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-sm leading-6">
      {turns.length === 0 && <div className="space-y-2 rounded-card bg-bg p-3 text-text-muted">
        <AssistantAvatar state={avatarState} size={72} className="mx-auto" />
        <p className="font-medium text-text">{t('Hi! I can answer questions about BrightArk products, ordering and support.')}</p>
        {canAskAboutOrders && <p>{t('You can also ask about your own orders, for example “Where is my latest order?”.')}</p>}
        <p className="text-xs">{t('Answers are generated by AI and may be wrong. Please do not share patient names or other patient details.')}</p>
      </div>}
      {turns.map((turn, index) => <div key={index} className={turn.role === 'user' ? 'flex justify-end' : 'flex'}>
        <div className={turn.role === 'user' ? 'max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-sm bg-primary px-3 py-2 text-white' : 'max-w-[90%] rounded-2xl rounded-bl-sm bg-bg px-3 py-2 text-text'}>
          {turn.role === 'user' ? turn.content : <Markdown text={turn.content} />}
        </div>
      </div>)}
      {busy && <div className="flex items-end gap-2"><AssistantAvatar state="thinking" size={28} className="shrink-0" /><div className="rounded-2xl rounded-bl-sm bg-bg px-3 py-2 text-text-muted" aria-live="polite">{t('Thinking…')}</div></div>}
      {error && <p role="alert" className="rounded-card bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
    </div>
    <form onSubmit={send} className="flex items-end gap-2 border-t border-border p-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
      <textarea
        value={draft}
        onChange={(event) => { setDraft(event.target.value.slice(0, MAX_CHARS)); if (event.target.value.trim() && !busy) flash('listening', TYPING_MS) }}
        onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit() } }}
        rows={1}
        placeholder={t('Ask a question…')}
        aria-label={t('Ask a question…')}
        className="max-h-32 min-h-[44px] flex-1 resize-none rounded-card border border-border bg-grey-input px-3 py-2.5 text-base text-text outline-none sm:text-sm focus:border-primary"
      />
      <button type="submit" disabled={busy || !draft.trim()} aria-label={t('Send')} className="grid h-11 w-11 shrink-0 place-items-center rounded-card bg-primary text-white disabled:opacity-40"><MorphIcon icon={Send} className="h-4 w-4" /></button>
    </form>
  </section>
}
