'use client'

import { useCallback, useEffect, useMemo, useState } from 'react'
import { upload } from '@vercel/blob/client'
import { topicLabel } from '@/lib/consultations/rules'
import {
  Modal, Notice, StatusPill, browserTimeZone, buttonClass, downloadIcs, errorText, formatDateTime, formatDay, formatTime,
  inputClass, localDateKey, readJson, zoneLabel,
} from './consultationUi'
import { dateLocale } from '@/lib/i18n/dates'
import { useT } from '@/lib/i18n/client'

interface Consultant { id: number; name: string; title: string | null; bio: string | null; slotMinutes: number; timezone: string }
interface Credits { balance: number; tier: 'member' | 'regular'; nextGrantDate: string; expiresOn: string; expiringSoon: boolean; orderBonus: { perCredit: number; towardNext: number; ordersToNext: number } }
interface Booking {
  id: number; bookingNo: string; consultantId: number; consultantName: string; consultantTimezone: string; doctorName: string; clinicName: string | null
  caseId: number | null; caseOrderNo: string | null; casePatientName: string | null; topic: string; notes: string | null; attachmentUrls: string[]
  startsAt: string; endsAt: string; status: string; joinUrl: string | null; rescheduleCount: number
}
interface PageData {
  credits: Credits
  rules: { minLeadHours: number; maxDaysAhead: number; refundCutoffHours: number; rescheduleCutoffHours: number; maxReschedules: number }
  topics: Array<{ value: string; label: string }>
  consultants: Consultant[]
  bookings: Booking[]
  cases: Array<{ id: number; orderNo: string; patientName: string }>
}
interface Slot { startsAt: string; endsAt: string }

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const HOUR = 3600_000

function monthStart(value: Date) { return new Date(value.getFullYear(), value.getMonth(), 1) }
function addMonths(value: Date, months: number) { return new Date(value.getFullYear(), value.getMonth() + months, 1) }

/** Six Monday-first weeks covering the month, as local dates. */
function monthGrid(month: Date) {
  const first = monthStart(month)
  const offset = (first.getDay() + 6) % 7
  return Array.from({ length: 42 }, (_, index) => new Date(first.getFullYear(), first.getMonth(), 1 - offset + index))
}

export function BookConsultation() {
  const t = useT()
  const [data, setData] = useState<PageData | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [consultantId, setConsultantId] = useState<number | null>(null)
  const [month, setMonth] = useState(() => monthStart(new Date()))
  const [slots, setSlots] = useState<Slot[]>([])
  const [slotsLoading, setSlotsLoading] = useState(false)
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const [pendingSlot, setPendingSlot] = useState<Slot | null>(null)
  const [rescheduling, setRescheduling] = useState<Booking | null>(null)
  const [cancelling, setCancelling] = useState<Booking | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const timeZone = useMemo(browserTimeZone, [])

  const load = useCallback(async () => {
    try {
      const response = await fetch('/api/portal/consultations', { cache: 'no-store' })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? t('Unable to load consultations.'))
      setData(payload)
      setConsultantId((current) => current ?? payload.consultants?.[0]?.id ?? null)
    } catch (error) {
      setLoadError(t(errorText(error)))
    }
  }, [])
  useEffect(() => { void load() }, [load])

  const consultant = data?.consultants.find((item) => item.id === consultantId) ?? null

  const loadSlots = useCallback(async () => {
    if (!consultant) return
    setSlotsLoading(true)
    try {
      const from = new Date(Math.max(monthGrid(month)[0].getTime(), Date.now()))
      const to = monthGrid(month)[41]
      const end = new Date(to.getFullYear(), to.getMonth(), to.getDate() + 1)
      if (end <= from) { setSlots([]); return }
      const params = new URLSearchParams({ consultantId: String(consultant.id), from: from.toISOString(), to: end.toISOString() })
      if (rescheduling) params.set('excludeBookingId', String(rescheduling.id))
      const response = await fetch(`/api/portal/consultations/slots?${params}`, { cache: 'no-store' })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? t('Unable to load available times.'))
      setSlots(payload.slots ?? [])
    } catch (error) {
      setMessage({ tone: 'error', text: t(errorText(error)) })
    } finally {
      setSlotsLoading(false)
    }
  }, [consultant, month, rescheduling])
  useEffect(() => { void loadSlots() }, [loadSlots])

  const slotsByDay = useMemo(() => {
    const map = new Map<string, Slot[]>()
    for (const slot of slots) {
      const key = localDateKey(new Date(slot.startsAt))
      map.set(key, [...(map.get(key) ?? []), slot])
    }
    return map
  }, [slots])

  const myBookingsByDay = useMemo(() => {
    const map = new Map<string, Booking[]>()
    for (const booking of data?.bookings ?? []) {
      if (booking.status !== 'confirmed') continue
      const key = localDateKey(new Date(booking.startsAt))
      map.set(key, [...(map.get(key) ?? []), booking])
    }
    return map
  }, [data])

  // Jump to the first day with open slots when the month's slots arrive.
  useEffect(() => {
    if (selectedDay && (slotsByDay.has(selectedDay) || myBookingsByDay.has(selectedDay))) return
    const first = [...slotsByDay.keys()].sort()[0]
    setSelectedDay(first ?? null)
  }, [slotsByDay, myBookingsByDay, selectedDay])

  if (loadError) return <Notice tone="error">{loadError}</Notice>
  if (!data) return <p className="p-6 text-sm text-text-muted">{t('Loading consultations…')}</p>

  const now = Date.now()
  const upcoming = data.bookings.filter((booking) => booking.status === 'confirmed' && new Date(booking.endsAt).getTime() > now)
  const history = data.bookings.filter((booking) => !upcoming.includes(booking)).reverse()
  const canBook = data.credits.balance > 0 || Boolean(rescheduling)
  const daySlots = selectedDay ? slotsByDay.get(selectedDay) ?? [] : []
  const dayBookings = selectedDay ? myBookingsByDay.get(selectedDay) ?? [] : []
  const today = localDateKey(new Date())
  const lastBookable = localDateKey(new Date(now + data.rules.maxDaysAhead * 24 * HOUR))
  const stripDays = monthGrid(month).filter((day) => day.getMonth() === month.getMonth() && localDateKey(day) >= today && localDateKey(day) <= lastBookable)
  const firstOpenDay = [...slotsByDay.keys()].sort()[0]

  return <div className="mx-auto max-w-6xl space-y-4">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold text-text sm:text-2xl">{t('1-on-1 Consultation')}</h1>
        <p className="mt-1 text-sm text-text-muted">{t('Book a 30-minute video call (in English) with BrightArk\'s clinical consultant. Each booking uses 1 credit.')}</p>
      </div>
      <div className="flex items-center gap-3 rounded-card border border-border bg-surface px-4 py-3">
        <div className="text-center"><p className="text-2xl font-bold text-primary">{data.credits.balance}</p><p className="text-[11px] uppercase text-text-muted">{t('credit{plural}', { plural: data.credits.balance === 1 ? '' : 's' })}</p></div>
        <div className="border-l border-border pl-3 text-xs text-text-muted">
          <p>{data.credits.tier === 'member' ? t('Member: 1 credit every month') : t('1 credit every quarter')}</p>
          <p>{t('Next credit: {day}', { day: formatDay(`${data.credits.nextGrantDate}T12:00:00`, undefined, t) })}</p>
          <p>{t('Unused credits expire {day}', { day: formatDay(`${data.credits.expiresOn}T12:00:00`, undefined, t) })}</p>
          <p className="mt-1 flex items-center gap-1.5" title={t('Every {perCredit} clear aligner orders paid in full earn 1 extra credit', { perCredit: data.credits.orderBonus.perCredit })}>
            <span className="flex gap-0.5">{Array.from({ length: data.credits.orderBonus.perCredit }, (_, i) => <span key={i} className={`h-1.5 w-3 rounded-full ${i < data.credits.orderBonus.towardNext ? 'bg-primary' : 'bg-border'}`} />)}</span>
            <span>{t('+1 credit every {perCredit} paid aligner orders · {towardNext}/{perCredit2}', { perCredit: data.credits.orderBonus.perCredit, towardNext: data.credits.orderBonus.towardNext, perCredit2: data.credits.orderBonus.perCredit })}</span>
          </p>
        </div>
      </div>
    </header>

    {data.credits.expiringSoon && <Notice tone="warning">{t('You have {balance} unused credit{plural} that expire on {day}. Book now — you can also pick a date in January.', { balance: data.credits.balance, plural: data.credits.balance === 1 ? '' : 's', day: formatDay(`${data.credits.expiresOn}T12:00:00`, undefined, t) })}</Notice>}
    {message && <Notice tone={message.tone}>{message.text}</Notice>}
    {rescheduling && <Notice tone="info"><div className="flex flex-wrap items-center justify-between gap-2"><span>{t('Rescheduling')}{' '}<b>{formatDateTime(rescheduling.startsAt, timeZone, t)}</b>{' '}{t('— pick a new time below.')}</span><button type="button" className={buttonClass.secondary} onClick={() => setRescheduling(null)}>{t('Stop rescheduling')}</button></div></Notice>}
    {!canBook && <Notice tone="info">{t('You have no credits right now. Your next credit arrives on {day}, or sooner: {ordersToNext} more paid aligner order{plural} earn{plural2} you an extra credit.', { day: formatDay(`${data.credits.nextGrantDate}T12:00:00`, undefined, t), ordersToNext: data.credits.orderBonus.ordersToNext, plural: data.credits.orderBonus.ordersToNext === 1 ? '' : 's', plural2: data.credits.orderBonus.ordersToNext === 1 ? 's' : '' })}</Notice>}

    {data.consultants.length === 0 ? <Notice tone="info">{t('Consultations are not open for booking yet.')}</Notice> : <>
      {/* The consultant picker only appears once there is more than one in-house doctor. */}
      {data.consultants.length > 1 && <div className="flex flex-wrap gap-2">{data.consultants.map((item) => <button key={item.id} type="button" onClick={() => { setConsultantId(item.id); setSelectedDay(null) }} className={`rounded-card border px-3 py-2 text-sm ${item.id === consultantId ? 'border-primary bg-primary/5 font-semibold text-text' : 'border-border bg-surface text-text-muted hover:bg-bg'}`}>{item.name}{item.title ? <span className="block text-[11px] font-normal">{item.title}</span> : null}</button>)}</div>}
      {consultant && data.consultants.length === 1 && <p className="text-sm text-text-muted">{t('With')}{' '}<b className="text-text">{consultant.name}</b>{consultant.title ? ` · ${consultant.title}` : ''}</p>}

      <section className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0 rounded-card border border-border bg-surface p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" className={buttonClass.secondary} onClick={() => setMonth(addMonths(month, -1))} disabled={monthStart(new Date()).getTime() >= month.getTime()} aria-label={t('Previous month')}>‹</button>
            <h2 className="text-sm font-semibold text-text first-letter:uppercase">{month.toLocaleDateString(dateLocale(t, 'en-GB'), { month: 'long', year: 'numeric' })}</h2>
            <button type="button" className={buttonClass.secondary} onClick={() => setMonth(addMonths(month, 1))} disabled={localDateKey(addMonths(month, 1)) > lastBookable} aria-label={t('Next month')}>›</button>
          </div>

          {/* Desktop: month grid. */}
          <div className="hidden md:block">
            <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-text-muted">{WEEKDAYS.map((day) => <div key={day} className="py-1">{t(day)}</div>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {monthGrid(month).map((day) => {
                const key = localDateKey(day)
                const open = slotsByDay.get(key)?.length ?? 0
                const mine = myBookingsByDay.get(key)?.length ?? 0
                const inMonth = day.getMonth() === month.getMonth()
                const selected = key === selectedDay
                const clickable = open > 0 || mine > 0
                return <button key={key} type="button" disabled={!clickable} onClick={() => setSelectedDay(key)}
                  className={`relative flex h-16 flex-col items-center justify-center rounded-card border text-sm transition-colors ${selected ? 'border-primary bg-primary text-white' : open ? 'border-emerald-200 bg-emerald-50 text-text hover:border-emerald-400' : 'border-transparent text-text-muted'} ${inMonth ? '' : 'opacity-40'} ${clickable ? '' : 'cursor-default'}`}>
                  <span className={`font-semibold ${key === today && !selected ? 'text-primary' : ''}`}>{day.getDate()}</span>
                  {open > 0 && <span className={`text-[10px] ${selected ? 'text-white/90' : 'text-emerald-700'}`}>{t('{open} open', { open })}</span>}
                  {mine > 0 && <span className={`absolute right-1.5 top-1.5 h-2 w-2 rounded-full ${selected ? 'bg-white' : 'bg-primary'}`} title={t('Your consultation')} />}
                </button>
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-[11px] text-text-muted"><span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-emerald-200 bg-emerald-50" />{t('Available')}</span><span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-primary" />{t('Your consultation')}</span></div>
          </div>

          {/* Mobile: a swipeable strip of days. */}
          <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 md:hidden">
            {stripDays.length === 0 && <p className="py-4 text-sm text-text-muted">{t('No bookable days this month.')}</p>}
            {stripDays.map((day) => {
              const key = localDateKey(day)
              const open = slotsByDay.get(key)?.length ?? 0
              const mine = myBookingsByDay.get(key)?.length ?? 0
              const selected = key === selectedDay
              return <button key={key} type="button" disabled={!open && !mine} onClick={() => setSelectedDay(key)}
                className={`relative flex min-w-[64px] flex-col items-center rounded-card border px-2 py-2 text-xs ${selected ? 'border-primary bg-primary text-white' : open ? 'border-emerald-200 bg-emerald-50 text-text' : 'border-border text-text-muted opacity-60'}`}>
                <span>{day.toLocaleDateString(dateLocale(t, 'en-GB'), { weekday: 'short' })}</span>
                <span className="text-lg font-semibold">{day.getDate()}</span>
                <span className="text-[10px]">{open ? t('{open} open', { open }) : '—'}</span>
                {mine > 0 && <span className={`absolute right-1 top-1 h-2 w-2 rounded-full ${selected ? 'bg-white' : 'bg-primary'}`} />}
              </button>
            })}
          </div>
          {!slotsLoading && slots.length === 0 && <p className="mt-3 text-sm text-text-muted">{t('No open times this month{value}.', { value: firstOpenDay ? '' : t(' — try the next month') })}</p>}
        </div>

        <div className="min-w-0 rounded-card border border-border bg-surface p-3 sm:p-4">
          <h2 className="text-sm font-semibold text-text">{selectedDay ? formatDay(`${selectedDay}T12:00:00`, undefined, t) : t('Pick a day')}</h2>
          <p className="mt-1 text-[11px] text-text-muted">{t('Times in your time zone ({timeZone}, {zoneLabel}){value}', { timeZone, zoneLabel: zoneLabel(new Date(), timeZone), value: consultant ? t(' · {name} is in Beijing ({zoneLabel})', { name: consultant.name, zoneLabel: zoneLabel(new Date(), consultant.timezone) }) : '' })}</p>
          {dayBookings.length > 0 && <div className="mt-3 space-y-2">{dayBookings.map((booking) => <div key={booking.id} className="rounded-card border border-primary/30 bg-primary/5 p-2 text-sm"><b>{formatTime(booking.startsAt)}</b>{' '}{t('· your consultation ({topicLabel})', { topicLabel: t(topicLabel(booking.topic)) })}</div>)}</div>}
          {slotsLoading ? <p className="mt-4 text-sm text-text-muted">{t('Loading times…')}</p> : <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-3 lg:grid-cols-4">
            {daySlots.map((slot) => <button key={slot.startsAt} type="button" disabled={!canBook} onClick={() => setPendingSlot(slot)} title={consultant ? t('{time} Beijing time', { time: formatTime(slot.startsAt, consultant.timezone) }) : undefined}
              className="rounded-card border border-emerald-300 bg-surface px-2 py-3 text-sm font-semibold text-emerald-800 transition-colors hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50">{formatTime(slot.startsAt)}</button>)}
          </div>}
          {selectedDay && !slotsLoading && daySlots.length === 0 && <p className="mt-3 text-sm text-text-muted">{t('No open times on this day.')}</p>}
          <p className="mt-4 text-[11px] text-text-muted">{t('Book at least {minLeadHours} hours ahead, up to {maxDaysAhead} days. Cancel or reschedule at least {refundCutoffHours} hours before to keep your credit.', { minLeadHours: data.rules.minLeadHours, maxDaysAhead: data.rules.maxDaysAhead, refundCutoffHours: data.rules.refundCutoffHours })}</p>
        </div>
      </section>
    </>}

    <section className="rounded-card border border-border bg-surface p-3 sm:p-4">
      <h2 className="mb-3 text-sm font-semibold text-text">{t('My consultations')}</h2>
      {upcoming.length === 0 && <p className="text-sm text-text-muted">{t('No upcoming consultations.')}</p>}
      <div className="space-y-2">{upcoming.map((booking) => <BookingCard key={booking.id} booking={booking} timeZone={timeZone} onReschedule={() => { setRescheduling(booking); setMessage(null); setMonth(monthStart(new Date())); window.scrollTo({ top: 0, behavior: 'smooth' }) }} onCancel={() => setCancelling(booking)} rules={data.rules} />)}</div>
      {history.length > 0 && <details className="mt-4"><summary className="cursor-pointer text-sm text-text-muted">{t('Past and cancelled ({history})', { history: history.length })}</summary><div className="mt-2 space-y-2">{history.map((booking) => <BookingCard key={booking.id} booking={booking} timeZone={timeZone} rules={data.rules} />)}</div></details>}
    </section>

    {pendingSlot && consultant && (rescheduling
      ? <RescheduleConfirm booking={rescheduling} slot={pendingSlot} timeZone={timeZone} onClose={() => setPendingSlot(null)} onDone={async (text) => { setPendingSlot(null); setRescheduling(null); setMessage({ tone: 'success', text }); await load(); await loadSlots() }} />
      : <BookingForm consultant={consultant} slot={pendingSlot} data={data} timeZone={timeZone} onClose={() => setPendingSlot(null)} onDone={async (text) => { setPendingSlot(null); setMessage({ tone: 'success', text }); await load(); await loadSlots() }} />)}
    {cancelling && <CancelDialog booking={cancelling} rules={data.rules} timeZone={timeZone} onClose={() => setCancelling(null)} onDone={async (text) => { setCancelling(null); setMessage({ tone: 'success', text }); await load(); await loadSlots() }} />}
  </div>
}

function BookingCard({ booking, timeZone, rules, onReschedule, onCancel }: { booking: Booking; timeZone: string; rules: PageData['rules']; onReschedule?: () => void; onCancel?: () => void }) {
  const t = useT()
  const hoursLeft = (new Date(booking.startsAt).getTime() - Date.now()) / HOUR
  const canReschedule = booking.status === 'confirmed' && hoursLeft >= rules.rescheduleCutoffHours && booking.rescheduleCount < rules.maxReschedules
  const joinable = booking.status === 'confirmed' && hoursLeft < 1 && new Date(booking.endsAt).getTime() > Date.now()
  return <div className="flex flex-col gap-3 rounded-card border border-border p-3 sm:flex-row sm:items-center sm:justify-between">
    <div className="min-w-0">
      <div className="flex flex-wrap items-center gap-2"><p className="font-semibold text-text">{formatDateTime(booking.startsAt, timeZone, t)}–{formatTime(booking.endsAt, timeZone)}</p><StatusPill status={booking.status} /></div>
      <p className="mt-0.5 text-sm text-text-muted">{t('With {consultantName} · {topicLabel}{value}', { consultantName: booking.consultantName, topicLabel: t(topicLabel(booking.topic)), value: booking.caseOrderNo ? ` · ${booking.caseOrderNo}` : '' })}</p>
      {booking.status === 'confirmed' && <p className="mt-0.5 break-all text-xs text-text-muted">{t('Link:')}{' '}{booking.joinUrl ? <a href={booking.joinUrl} target="_blank" rel="noreferrer" className="text-primary underline">{booking.joinUrl}</a> : t('will be shared before the meeting')}</p>}
    </div>
    {onCancel && <div className="flex flex-wrap gap-2">
      {booking.joinUrl && <a href={booking.joinUrl} target="_blank" rel="noreferrer" className={joinable ? buttonClass.primary : buttonClass.secondary}>{t('Join')}</a>}
      <button type="button" className={buttonClass.secondary} onClick={() => downloadIcs(booking)}>{t('Add to calendar')}</button>
      {onReschedule && <button type="button" className={buttonClass.secondary} disabled={!canReschedule} title={canReschedule ? undefined : t('Rescheduling closes {rescheduleCutoffHours}h before the start (max {maxReschedules} times)', { rescheduleCutoffHours: rules.rescheduleCutoffHours, maxReschedules: rules.maxReschedules })} onClick={onReschedule}>{t('Reschedule')}</button>}
      <button type="button" className={buttonClass.danger} onClick={onCancel}>{t('Cancel')}</button>
    </div>}
  </div>
}

function BookingForm({ consultant, slot, data, timeZone, onClose, onDone }: { consultant: Consultant; slot: Slot; data: PageData; timeZone: string; onClose: () => void; onDone: (text: string) => Promise<void> }) {
  const t = useT()
  const [topic, setTopic] = useState(data.topics[0]?.value ?? 'other')
  const [caseId, setCaseId] = useState('')
  const [notes, setNotes] = useState('')
  const [files, setFiles] = useState<Array<{ name: string; url: string }>>([])
  const [uploading, setUploading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function addFiles(list: FileList | null) {
    if (!list?.length) return
    setUploading(true)
    setError(null)
    try {
      for (const file of Array.from(list).slice(0, 10 - files.length)) {
        if (file.size > 50 * 1024 * 1024) throw new Error(t('{name} is larger than 50 MB.', { name: file.name }))
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
        const blob = await upload(`consultations/${crypto.randomUUID()}-${safeName}`, file, { access: 'public', handleUploadUrl: '/api/upload' })
        setFiles((current) => [...current, { name: file.name, url: blob.url }])
      }
    } catch (uploadError) {
      setError(t(errorText(uploadError)))
    } finally {
      setUploading(false)
    }
  }

  async function submit() {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/portal/consultations', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ consultantId: consultant.id, startsAt: slot.startsAt, topic, caseId: caseId || null, notes, attachmentUrls: files.map((file) => file.url), timezone: timeZone }),
      })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? t('Unable to book this time.'))
      await onDone(t('Booked! {dateTime} with {name}. A confirmation email is on its way.', { dateTime: formatDateTime(slot.startsAt, timeZone, t), name: consultant.name }))
    } catch (submitError) {
      setError(t(errorText(submitError)))
      setSaving(false)
    }
  }

  return <Modal title={t('Book consultation')} onClose={onClose}>
    <div className="space-y-3 text-sm">
      <div className="rounded-card bg-bg p-3">
        <p className="font-semibold text-text">{formatDateTime(slot.startsAt, timeZone, t)}–{formatTime(slot.endsAt, timeZone)} <span className="font-normal text-text-muted">({zoneLabel(new Date(slot.startsAt), timeZone)})</span></p>
        <p className="text-xs text-text-muted">{t('{time} Beijing time · with {name} · 30 min · English', { time: formatTime(slot.startsAt, consultant.timezone), name: consultant.name })}</p>
      </div>
      <label className="block"><span className="mb-1 block font-medium text-text">{t('Topic')}</span><select className={inputClass} value={topic} onChange={(event) => setTopic(event.target.value)}>{data.topics.map((item) => <option key={item.value} value={item.value}>{t(item.label)}</option>)}</select></label>
      {data.cases.length > 0 && <label className="block"><span className="mb-1 block font-medium text-text">{t('Related case')}{' '}<span className="font-normal text-text-muted">{t('(optional)')}</span></span><select className={inputClass} value={caseId} onChange={(event) => setCaseId(event.target.value)}><option value="">{t('None')}</option>{data.cases.map((item) => <option key={item.id} value={item.id}>{item.orderNo} — {item.patientName}</option>)}</select></label>}
      <label className="block"><span className="mb-1 block font-medium text-text">{t('What would you like to discuss?')}{' '}<span className="font-normal text-text-muted">{t('(optional)')}</span></span><textarea className={`${inputClass} min-h-[96px]`} maxLength={4000} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder={t('Questions, case background…')} /></label>
      <div>
        <span className="mb-1 block font-medium text-text">{t('Attachments')}{' '}<span className="font-normal text-text-muted">{t('(optional: photos, PDFs, scans)')}</span></span>
        <input type="file" multiple disabled={uploading || files.length >= 10} onChange={(event) => { void addFiles(event.target.files); event.target.value = '' }} className="block w-full text-xs" />
        {uploading && <p className="mt-1 text-xs text-text-muted">{t('Uploading…')}</p>}
        {files.length > 0 && <ul className="mt-2 space-y-1">{files.map((file) => <li key={file.url} className="flex items-center justify-between gap-2 rounded-card bg-bg px-2 py-1 text-xs"><span className="truncate">{file.name}</span><button type="button" className="text-rose-700" onClick={() => setFiles((current) => current.filter((item) => item.url !== file.url))}>{t('Remove')}</button></li>)}</ul>}
      </div>
      <Notice tone="info">{t('This uses')}{' '}<b>{t('1 credit')}</b>{' '}{t('(you have {balance}). Cancel at least {refundCutoffHours} hours before to get it back.', { balance: data.credits.balance, refundCutoffHours: data.rules.refundCutoffHours })}</Notice>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end gap-2"><button type="button" className={buttonClass.secondary} onClick={onClose}>{t('Back')}</button><button type="button" className={buttonClass.primary} disabled={saving || uploading} onClick={() => void submit()}>{saving ? t('Booking…') : t('Confirm booking')}</button></div>
    </div>
  </Modal>
}

function RescheduleConfirm({ booking, slot, timeZone, onClose, onDone }: { booking: Booking; slot: Slot; timeZone: string; onClose: () => void; onDone: (text: string) => Promise<void> }) {
  const t = useT()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  async function submit() {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/portal/consultations/${booking.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'reschedule', startsAt: slot.startsAt }) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? t('Unable to reschedule.'))
      await onDone(t('Moved to {dateTime}. Everyone has been emailed the new time.', { dateTime: formatDateTime(slot.startsAt, timeZone, t) }))
    } catch (submitError) {
      setError(t(errorText(submitError)))
      setSaving(false)
    }
  }
  return <Modal title={t('Reschedule consultation')} onClose={onClose}>
    <div className="space-y-3 text-sm">
      <p>{t('From')}{' '}<b>{formatDateTime(booking.startsAt, timeZone, t)}</b></p>
      <p>{t('To')}{' '}<b>{formatDateTime(slot.startsAt, timeZone, t)}</b></p>
      <p className="text-xs text-text-muted">{t('No extra credit is used.')}</p>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end gap-2"><button type="button" className={buttonClass.secondary} onClick={onClose}>{t('Back')}</button><button type="button" className={buttonClass.primary} disabled={saving} onClick={() => void submit()}>{saving ? t('Saving…') : t('Confirm new time')}</button></div>
    </div>
  </Modal>
}

function CancelDialog({ booking, rules, timeZone, onClose, onDone }: { booking: Booking; rules: PageData['rules']; timeZone: string; onClose: () => void; onDone: (text: string) => Promise<void> }) {
  const t = useT()
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const refunds = (new Date(booking.startsAt).getTime() - Date.now()) / HOUR >= rules.refundCutoffHours
  async function submit() {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/portal/consultations/${booking.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'cancel', reason }) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? t('Unable to cancel.'))
      await onDone(payload.refunded ? t('Consultation cancelled. Your credit has been returned.') : t('Consultation cancelled.'))
    } catch (submitError) {
      setError(t(errorText(submitError)))
      setSaving(false)
    }
  }
  return <Modal title={t('Cancel consultation')} onClose={onClose}>
    <div className="space-y-3 text-sm">
      <p>{t('Cancel your consultation on')}{' '}<b>{formatDateTime(booking.startsAt, timeZone, t)}</b>?</p>
      <Notice tone={refunds ? 'info' : 'warning'}>{refunds ? t('Your credit will be returned.') : t('This is less than {refundCutoffHours} hours before the start, so the credit will not be returned.', { refundCutoffHours: rules.refundCutoffHours })}</Notice>
      <label className="block"><span className="mb-1 block font-medium text-text">{t('Reason')}{' '}<span className="font-normal text-text-muted">{t('(optional)')}</span></span><input className={inputClass} value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} /></label>
      {error && <Notice tone="error">{error}</Notice>}
      <div className="flex justify-end gap-2"><button type="button" className={buttonClass.secondary} onClick={onClose}>{t('Keep it')}</button><button type="button" className={buttonClass.danger} disabled={saving} onClick={() => void submit()}>{saving ? t('Cancelling…') : t('Cancel consultation')}</button></div>
    </div>
  </Modal>
}
