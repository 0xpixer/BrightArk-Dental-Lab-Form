'use client'

import type { ReactNode } from 'react'
import { buildIcs } from '@/lib/consultations/messages'
import { dateLocale } from '@/lib/i18n/dates'
import { english, type Translate } from '@/lib/i18n/translate'
import { useT } from '@/lib/i18n/client'

export const browserTimeZone = () => {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC' } catch { return 'UTC' }
}

export function zoneLabel(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' }).formatToParts(value).find((part) => part.type === 'timeZoneName')?.value ?? timeZone
}

export function formatTime(value: Date | string, timeZone?: string) {
  return new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(value))
}

export function formatDay(value: Date | string, timeZone?: string, t: Translate = english) {
  return new Intl.DateTimeFormat(dateLocale(t, 'en-GB'), { timeZone, weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value))
}

export function formatDateTime(value: Date | string, timeZone?: string, t: Translate = english) {
  return `${formatDay(value, timeZone, t)}, ${formatTime(value, timeZone)}`
}

/** "YYYY-MM-DD" of an instant in the browser's own timezone. */
export function localDateKey(value: Date) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
}

export async function readJson(response: Response) {
  try { return await response.json() } catch { return {} }
}

export function errorText(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong.'
}

export const STATUS_LABELS: Record<string, string> = { confirmed: 'Confirmed', completed: 'Completed', cancelled: 'Cancelled', no_show: 'No-show' }
export const STATUS_TONES: Record<string, string> = {
  confirmed: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  completed: 'bg-slate-100 text-slate-700 ring-slate-200',
  cancelled: 'bg-rose-50 text-rose-700 ring-rose-200',
  no_show: 'bg-amber-50 text-amber-800 ring-amber-200',
}

export function StatusPill({ status }: { status: string }) {
  const t = useT()
  return <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${STATUS_TONES[status] ?? STATUS_TONES.completed}`}>{t(STATUS_LABELS[status] ?? status)}</span>
}

export function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const t = useT()
  return <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
    <div className={`max-h-[92vh] w-full overflow-y-auto rounded-t-2xl bg-surface p-4 shadow-xl sm:rounded-card sm:p-5 ${wide ? 'sm:max-w-2xl' : 'sm:max-w-lg'}`} onClick={(event) => event.stopPropagation()}>
      <div className="mb-3 flex items-start justify-between gap-3"><h2 className="text-base font-semibold text-text">{title}</h2><button type="button" onClick={onClose} className="rounded-card px-2 py-1 text-sm text-text-muted hover:bg-bg" aria-label={t('Close')}>✕</button></div>
      {children}
    </div>
  </div>
}

export function Notice({ tone, children }: { tone: 'error' | 'success' | 'warning' | 'info'; children: ReactNode }) {
  const tones = { error: 'border-rose-200 bg-rose-50 text-rose-800', success: 'border-emerald-200 bg-emerald-50 text-emerald-800', warning: 'border-amber-200 bg-amber-50 text-amber-900', info: 'border-border bg-bg text-text' }
  return <div className={`rounded-card border px-3 py-2 text-sm ${tones[tone]}`}>{children}</div>
}

export const buttonClass = {
  primary: 'inline-flex items-center justify-center gap-2 rounded-card bg-primary px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#dc6c17] disabled:cursor-not-allowed disabled:opacity-50',
  secondary: 'inline-flex items-center justify-center gap-2 rounded-card border border-border bg-surface px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-bg disabled:cursor-not-allowed disabled:opacity-50',
  danger: 'inline-flex items-center justify-center gap-2 rounded-card border border-rose-200 bg-surface px-3 py-2 text-sm font-medium text-rose-700 transition-colors hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-50',
}

export const inputClass = 'w-full rounded-card border border-border bg-surface px-3 py-2 text-sm text-text outline-none focus:border-primary focus:ring-2 focus:ring-primary/20'

/** Downloads an .ics file so the doctor can add the meeting to any calendar app. */
export function downloadIcs(booking: { id: number; bookingNo: string; startsAt: string; endsAt: string; topic: string; joinUrl: string | null; doctorName: string; clinicName: string | null; consultantName: string; caseOrderNo: string | null; casePatientName: string | null }) {
  const ics = buildIcs({
    id: booking.id, bookingNo: booking.bookingNo, startsAt: new Date(booking.startsAt), endsAt: new Date(booking.endsAt), topic: booking.topic,
    meetingUrl: booking.joinUrl, doctorName: booking.doctorName, clinicName: booking.clinicName, consultantName: booking.consultantName,
    caseLabel: booking.caseOrderNo ? `${booking.caseOrderNo}${booking.casePatientName ? ` — ${booking.casePatientName}` : ''}` : null,
  })
  const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `brightark-consultation-${booking.bookingNo}.ics`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
