'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { topicLabel } from '@/lib/consultations/rules'
import {
  addDaysToDateString, addWeeklyRange, dateInZone, formatTimeOfDay, isOpenAt, minutesInZone, openIntervalsForDate,
  parseTimeOfDay, removeWeeklyRange, weekdayOf, zonedTimeToUtc, type WeeklySlot,
} from '@/lib/consultations/time'
import { Modal, Notice, StatusPill, buttonClass, errorText, formatDateTime, formatDay, formatTime, inputClass, readJson, zoneLabel } from './consultationUi'

interface Exception { id: number; date: string; startTime: string | null; endTime: string | null; kind: string; note: string | null }
interface Booking {
  id: number; bookingNo: string; consultantId: number; consultantName: string; doctorAccountId: number; doctorName: string; doctorEmail: string | null; clinicName: string | null
  caseId: number | null; caseOrderNo: string | null; casePatientName: string | null; topic: string; notes: string | null; attachmentUrls: string[]
  startsAt: string; endsAt: string; doctorTimezone: string | null; status: string; meetingUrl: string | null; joinUrl: string | null; rescheduleCount: number; cancelReason: string | null
}
interface CalendarData {
  access: { canManage: boolean; canManageAll: boolean; readOnly: boolean; salesView: boolean }
  consultants: Array<{ id: number; name: string; isActive: boolean }>
  consultant: { id: number; name: string; timezone: string; slotMinutes: number; displayTitle: string | null; bio: string | null; isActive: boolean; defaultMeetingUrl: string | null } | null
  weekly: WeeklySlot[]
  exceptions: Exception[]
  bookings: Booking[]
}

type Tab = 'calendar' | 'list' | 'credits' | 'settings'
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const ROW_PX = 26
const STEP = 30

function mondayOf(date: string) {
  const weekday = weekdayOf(date)
  return addDaysToDateString(date, weekday === 0 ? -6 : 1 - weekday)
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 767px)')
    const update = () => setMobile(query.matches)
    update()
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return mobile
}

export function ConsultationsAdmin({ role }: { role: string }) {
  const [tab, setTab] = useState<Tab>('calendar')
  const [consultantId, setConsultantId] = useState<number | null>(null)
  const [weekStart, setWeekStart] = useState<string | null>(null)
  const [data, setData] = useState<CalendarData | null>(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [selected, setSelected] = useState<Booking | null>(null)
  const timeZone = data?.consultant?.timezone ?? 'Asia/Shanghai'
  const showCredits = ['admin', 'superadmin', 'sales', 'sales_director'].includes(role)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const zone = data?.consultant?.timezone ?? 'Asia/Shanghai'
      const start = weekStart ?? mondayOf(dateInZone(new Date(), zone))
      if (!weekStart) setWeekStart(start)
      const from = tab === 'list' ? new Date(Date.now() - 30 * 86400_000) : zonedTimeToUtc(start, 0, zone)
      const to = tab === 'list' ? new Date(Date.now() + 90 * 86400_000) : zonedTimeToUtc(addDaysToDateString(start, 7), 0, zone)
      const params = new URLSearchParams({ from: from.toISOString(), to: to.toISOString() })
      if (consultantId) params.set('consultantId', String(consultantId))
      const response = await fetch(`/api/admin/consultations?${params}`, { cache: 'no-store' })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? 'Unable to load consultations.')
      setData(payload)
      if (!consultantId && payload.consultant) setConsultantId(payload.consultant.id)
    } catch (error) {
      setMessage({ tone: 'error', text: errorText(error) })
    } finally {
      setLoading(false)
    }
  }, [consultantId, weekStart, tab])
  useEffect(() => { void load() }, [load])

  const tabs: Array<[Tab, string]> = [['calendar', 'Calendar'], ['list', 'List'], ...(showCredits ? [['credits', 'Credits'] as [Tab, string]] : []), ...(data?.access.canManage ? [['settings', 'Availability & link'] as [Tab, string]] : [])]

  return <div className="mx-auto max-w-[1400px] space-y-4">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold text-text sm:text-2xl">Consultations</h1>
        <p className="mt-1 text-sm text-text-muted">1-on-1 doctor consultations{data?.consultant ? ` with ${data.consultant.name}` : ''}. Times in {timeZone === 'Asia/Shanghai' ? 'Beijing time' : timeZone} ({zoneLabel(new Date(), timeZone)}).</p>
      </div>
      {data && data.consultants.length > 1 && <select className={`${inputClass} sm:w-60`} value={consultantId ?? ''} onChange={(event) => setConsultantId(Number(event.target.value))}>{data.consultants.map((item) => <option key={item.id} value={item.id}>{item.name}{item.isActive ? '' : ' (inactive)'}</option>)}</select>}
    </header>
    <nav className="flex gap-1 overflow-x-auto border-b border-border">{tabs.map(([value, label]) => <button key={value} type="button" onClick={() => setTab(value)} className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium ${tab === value ? 'border-primary text-text' : 'border-transparent text-text-muted hover:text-text'}`}>{label}</button>)}</nav>
    {message && <Notice tone={message.tone}>{message.text}</Notice>}
    {!loading && data && !data.consultant && <Notice tone="info">No consultant is set up yet.</Notice>}

    {data?.consultant && tab === 'calendar' && weekStart && <WeekCalendar data={data} weekStart={weekStart} setWeekStart={setWeekStart} loading={loading} onSelect={setSelected} onChanged={load} onMessage={setMessage} />}
    {data?.consultant && tab === 'list' && <BookingList bookings={data.bookings} timeZone={timeZone} onSelect={setSelected} />}
    {tab === 'credits' && showCredits && <CreditsPanel />}
    {data?.consultant && tab === 'settings' && data.access.canManage && <SettingsPanel data={data} onSaved={async (text) => { setMessage({ tone: 'success', text }); await load() }} onError={(text) => setMessage({ tone: 'error', text })} />}

    {selected && data?.consultant && <BookingDrawer booking={selected} consultant={data.consultant} canManage={data.access.canManage} onClose={() => setSelected(null)} onChanged={async (text) => { setSelected(null); setMessage({ tone: 'success', text }); await load() }} />}
  </div>
}

// ---------- Week calendar ----------

interface DragState { date: string; from: number; to: number; adding: boolean }

function WeekCalendar({ data, weekStart, setWeekStart, loading, onSelect, onChanged, onMessage }: {
  data: CalendarData; weekStart: string; setWeekStart: (value: string) => void; loading: boolean
  onSelect: (booking: Booking) => void; onChanged: () => Promise<void>; onMessage: (value: { tone: 'success' | 'error'; text: string } | null) => void
}) {
  const consultant = data.consultant!
  const tz = consultant.timezone
  const isMobile = useIsMobile()
  const [editing, setEditing] = useState(false)
  const [scope, setScope] = useState<'week' | 'day'>('week')
  const [drag, setDrag] = useState<DragState | null>(null)
  const [saving, setSaving] = useState(false)
  const [mobileDay, setMobileDay] = useState(0)
  const dragRef = useRef<DragState | null>(null)
  const today = dateInZone(new Date(), tz)

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => addDaysToDateString(weekStart, index)), [weekStart])
  useEffect(() => { const index = days.indexOf(today); setMobileDay(index >= 0 ? index : 0) }, [days, today])
  const shownDays = isMobile ? [days[mobileDay]] : days

  const intervals = useMemo(() => new Map(days.map((date) => [date, openIntervalsForDate(date, data.weekly, data.exceptions)])), [days, data.weekly, data.exceptions])
  const bookingsByDay = useMemo(() => {
    const map = new Map<string, Booking[]>()
    for (const booking of data.bookings) {
      const key = dateInZone(new Date(booking.startsAt), tz)
      map.set(key, [...(map.get(key) ?? []), booking])
    }
    return map
  }, [data.bookings, tz])

  // Visible hours: 07:00–21:00, widened to fit any open time or booking this week.
  const [startMinute, endMinute] = useMemo(() => {
    let start = 7 * 60
    let end = 21 * 60
    for (const list of intervals.values()) for (const item of list) { start = Math.min(start, item.start); end = Math.max(end, item.end) }
    for (const booking of data.bookings) {
      const minute = minutesInZone(new Date(booking.startsAt), tz)
      start = Math.min(start, minute)
      end = Math.max(end, minute + STEP)
    }
    return [Math.floor(start / 60) * 60, Math.min(24 * 60, Math.ceil(end / 60) * 60)]
  }, [intervals, data.bookings, tz])
  const rows = Array.from({ length: (endMinute - startMinute) / STEP }, (_, index) => startMinute + index * STEP)

  function blockedBy(date: string, minute: number) {
    return data.exceptions.find((item) => item.date === date && item.kind === 'blocked' && (item.startTime === null || (minute >= (parseTimeOfDay(item.startTime) ?? 0) && minute < (parseTimeOfDay(item.endTime) ?? 0))))
  }

  async function request(url: string, init: RequestInit) {
    const response = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } })
    const payload = await readJson(response)
    if (!response.ok) throw new Error(payload.error ?? 'Unable to save.')
    return payload
  }

  async function applyRange(selection: DragState) {
    const from = Math.min(selection.from, selection.to)
    const to = Math.max(selection.from, selection.to) + STEP
    if (!selection.adding) {
      const rangeStart = zonedTimeToUtc(selection.date, from, tz).getTime()
      const rangeEnd = zonedTimeToUtc(selection.date, to, tz).getTime()
      const clash = data.bookings.some((booking) => booking.status === 'confirmed' && new Date(booking.startsAt).getTime() < rangeEnd && new Date(booking.endsAt).getTime() > rangeStart)
      if (clash) return onMessage({ tone: 'error', text: 'A booked consultation is in that time. Reschedule or cancel it first.' })
    }
    setSaving(true)
    onMessage(null)
    try {
      if (scope === 'week') {
        const weekday = weekdayOf(selection.date)
        const weekly = selection.adding ? addWeeklyRange(data.weekly, weekday, from, to) : removeWeeklyRange(data.weekly, weekday, from, to)
        await request('/api/admin/consultations/availability', { method: 'PUT', body: JSON.stringify({ consultantId: consultant.id, weekly }) })
        onMessage({ tone: 'success', text: `${selection.adding ? 'Added' : 'Removed'} ${formatTimeOfDay(from)}–${formatTimeOfDay(to)} every ${DAY_NAMES[weekday]}.` })
      } else {
        await request('/api/admin/consultations/exceptions', { method: 'POST', body: JSON.stringify({ consultantId: consultant.id, date: selection.date, startTime: formatTimeOfDay(from), endTime: formatTimeOfDay(to), kind: selection.adding ? 'extra' : 'blocked' }) })
        onMessage({ tone: 'success', text: `${selection.adding ? 'Opened' : 'Blocked'} ${formatTimeOfDay(from)}–${formatTimeOfDay(to)} on ${formatDay(`${selection.date}T12:00:00`)} only.` })
      }
      await onChanged()
    } catch (error) {
      onMessage({ tone: 'error', text: errorText(error) })
    } finally {
      setSaving(false)
    }
  }

  async function toggleDayOff(date: string) {
    const dayOff = data.exceptions.find((item) => item.date === date && item.kind === 'blocked' && item.startTime === null)
    setSaving(true)
    onMessage(null)
    try {
      if (dayOff) await request(`/api/admin/consultations/exceptions/${dayOff.id}`, { method: 'DELETE' })
      else await request('/api/admin/consultations/exceptions', { method: 'POST', body: JSON.stringify({ consultantId: consultant.id, date, kind: 'blocked', note: 'Day off' }) })
      onMessage({ tone: 'success', text: dayOff ? 'Day off removed.' : `${formatDay(`${date}T12:00:00`)} marked as a day off.` })
      await onChanged()
    } catch (error) {
      onMessage({ tone: 'error', text: errorText(error) })
    } finally {
      setSaving(false)
    }
  }

  function startDrag(date: string, minute: number) {
    if (!editing || saving) return
    const state = { date, from: minute, to: minute, adding: !isOpenAt(intervals.get(date) ?? [], minute) }
    dragRef.current = state
    setDrag(state)
  }
  function moveDrag(date: string, minute: number) {
    const current = dragRef.current
    if (!current || current.date !== date) return
    const next = { ...current, to: minute }
    dragRef.current = next
    setDrag(next)
  }
  useEffect(() => {
    const finish = () => {
      const current = dragRef.current
      dragRef.current = null
      setDrag(null)
      if (current) void applyRange(current)
    }
    window.addEventListener('pointerup', finish)
    return () => window.removeEventListener('pointerup', finish)
  })

  const inDrag = (date: string, minute: number) => drag && drag.date === date && minute >= Math.min(drag.from, drag.to) && minute <= Math.max(drag.from, drag.to)
  const openCount = days.reduce((sum, date) => sum + (intervals.get(date) ?? []).reduce((acc, item) => acc + Math.floor((item.end - item.start) / consultant.slotMinutes), 0), 0)
  const booked = data.bookings.filter((item) => item.status === 'confirmed').length

  return <section className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <button type="button" className={buttonClass.secondary} onClick={() => setWeekStart(addDaysToDateString(weekStart, -7))} aria-label="Previous week">‹</button>
        <button type="button" className={buttonClass.secondary} onClick={() => setWeekStart(mondayOf(today))} style={{ whiteSpace: 'nowrap' }}>This week</button>
        <button type="button" className={buttonClass.secondary} onClick={() => setWeekStart(addDaysToDateString(weekStart, 7))} aria-label="Next week">›</button>
        <span className="ml-1 text-sm font-semibold text-text">{formatDay(`${weekStart}T12:00:00`).replace(/^\w+, /, '')} – {formatDay(`${days[6]}T12:00:00`).replace(/^\w+, /, '')}</span>
        {loading && <span className="text-xs text-text-muted">Loading…</span>}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs text-text-muted">
        <span>{booked} booked · {openCount} open slots</span>
        {data.access.canManage && <button type="button" className={editing ? buttonClass.primary : buttonClass.secondary} onClick={() => setEditing(!editing)}>{editing ? 'Done editing' : 'Edit availability'}</button>}
      </div>
    </div>

    {editing && <Notice tone="info"><div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <span>{isMobile ? 'Tap' : 'Click or drag over'} empty time to open it; over green time to close it. Booked slots cannot be closed.</span>
      <div className="flex overflow-hidden rounded-card border border-border text-xs">
        <button type="button" onClick={() => setScope('week')} className={`px-3 py-1.5 ${scope === 'week' ? 'bg-primary text-white' : 'bg-surface text-text'}`}>Every week</button>
        <button type="button" onClick={() => setScope('day')} className={`px-3 py-1.5 ${scope === 'day' ? 'bg-primary text-white' : 'bg-surface text-text'}`}>This day only</button>
      </div>
    </div></Notice>}

    {isMobile && <div className="flex items-center justify-between"><button type="button" className={buttonClass.secondary} disabled={mobileDay === 0} onClick={() => setMobileDay(mobileDay - 1)}>‹ Prev day</button><span className="text-sm font-semibold">{formatDay(`${days[mobileDay]}T12:00:00`)}</span><button type="button" className={buttonClass.secondary} disabled={mobileDay === 6} onClick={() => setMobileDay(mobileDay + 1)}>Next day ›</button></div>}

    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <div className="grid min-w-full select-none" style={{ gridTemplateColumns: `56px repeat(${shownDays.length}, minmax(${isMobile ? 0 : 120}px, 1fr))` }}>
        <div className="sticky left-0 z-10 border-b border-border bg-surface" />
        {shownDays.map((date) => {
          const dayOff = data.exceptions.some((item) => item.date === date && item.kind === 'blocked' && item.startTime === null)
          return <div key={date} className={`border-b border-l border-border px-2 py-2 text-center ${date === today ? 'bg-primary/5' : ''}`}>
            <p className="text-[11px] uppercase text-text-muted">{DAY_NAMES[weekdayOf(date)]}</p>
            <p className={`text-sm font-semibold ${date === today ? 'text-primary' : 'text-text'}`}>{Number(date.slice(8))}</p>
            {editing && <button type="button" disabled={saving} onClick={() => void toggleDayOff(date)} className="mt-1 text-[11px] text-primary underline">{dayOff ? 'Undo day off' : 'Day off'}</button>}
            {!editing && dayOff && <p className="mt-1 text-[11px] text-text-muted">Day off</p>}
          </div>
        })}

        <div className="sticky left-0 z-10 bg-surface">{rows.map((minute) => <div key={minute} style={{ height: ROW_PX }} className="border-b border-border/60 pr-1 text-right text-[10px] leading-[26px] text-text-muted">{minute % 60 === 0 ? formatTimeOfDay(minute) : ''}</div>)}</div>
        {shownDays.map((date) => {
          const open = intervals.get(date) ?? []
          return <div key={date} className="relative border-l border-border">
            {rows.map((minute) => {
              const isOpen = isOpenAt(open, minute)
              const blocked = !isOpen && blockedBy(date, minute)
              return <div key={minute} style={{ height: ROW_PX }}
                onPointerDown={(event) => { event.preventDefault(); startDrag(date, minute) }}
                onPointerEnter={() => moveDrag(date, minute)}
                className={`border-b border-border/60 ${isOpen ? 'bg-emerald-50' : blocked ? 'bg-[repeating-linear-gradient(135deg,#f1f1f1_0,#f1f1f1_4px,#fafafa_4px,#fafafa_8px)]' : ''} ${inDrag(date, minute) ? (drag?.adding ? '!bg-emerald-200' : '!bg-rose-100') : ''} ${editing ? 'cursor-pointer hover:outline hover:outline-1 hover:outline-primary/40' : ''}`} />
            })}
            {(bookingsByDay.get(date) ?? []).map((booking) => {
              const top = (minutesInZone(new Date(booking.startsAt), tz) - startMinute) / STEP * ROW_PX
              const height = Math.max(ROW_PX, (new Date(booking.endsAt).getTime() - new Date(booking.startsAt).getTime()) / 60000 / STEP * ROW_PX)
              const cancelled = booking.status === 'cancelled'
              return <button key={booking.id} type="button" onClick={() => onSelect(booking)} style={{ top: top + 1, height: height - 2 }}
                className={`absolute left-1 right-1 z-[5] overflow-hidden truncate whitespace-nowrap rounded-md px-1.5 py-0.5 text-left text-[11px] leading-tight shadow-sm ${cancelled ? 'border border-dashed border-rose-300 bg-white text-rose-700 line-through opacity-70' : booking.status === 'confirmed' ? 'bg-primary text-white' : 'bg-slate-200 text-slate-700'} ${editing ? 'pointer-events-none' : ''}`}
                title={`${booking.doctorName} · ${topicLabel(booking.topic)}`}>
                <span className="font-semibold">{formatTime(booking.startsAt, tz)}</span> {booking.doctorName}
              </button>
            })}
          </div>
        })}
      </div>
    </div>
    <div className="flex flex-wrap gap-4 text-[11px] text-text-muted">
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-emerald-200 bg-emerald-50" />Bookable</span>
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-primary" />Booked</span>
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-[repeating-linear-gradient(135deg,#e5e5e5_0,#e5e5e5_3px,#fafafa_3px,#fafafa_6px)]" />Blocked</span>
      <span className="flex items-center gap-1"><span className="h-3 w-3 rounded bg-slate-200" />Completed / no-show</span>
    </div>
  </section>
}

// ---------- List ----------

function BookingList({ bookings, timeZone, onSelect }: { bookings: Booking[]; timeZone: string; onSelect: (booking: Booking) => void }) {
  const [status, setStatus] = useState('all')
  const rows = bookings.filter((booking) => status === 'all' || booking.status === status)
  return <section className="space-y-3">
    <div className="flex items-center gap-2 text-sm"><span className="text-text-muted">Last 30 days and next 90 days ·</span><select className={`${inputClass} w-40`} value={status} onChange={(event) => setStatus(event.target.value)}><option value="all">All statuses</option><option value="confirmed">Confirmed</option><option value="completed">Completed</option><option value="no_show">No-show</option><option value="cancelled">Cancelled</option></select></div>
    {rows.length === 0 && <p className="text-sm text-text-muted">No consultations.</p>}
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="bg-bg text-left text-xs uppercase text-text-muted"><tr><th className="px-3 py-2">When</th><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Topic</th><th className="px-3 py-2">Case</th><th className="px-3 py-2">Status</th></tr></thead>
        <tbody>{rows.map((booking) => <tr key={booking.id} onClick={() => onSelect(booking)} className="cursor-pointer border-t border-border hover:bg-bg">
          <td className="px-3 py-2 font-medium">{formatDateTime(booking.startsAt, timeZone)}</td>
          <td className="px-3 py-2">{booking.doctorName}{booking.clinicName ? <span className="block text-xs text-text-muted">{booking.clinicName}</span> : null}</td>
          <td className="px-3 py-2">{topicLabel(booking.topic)}</td>
          <td className="px-3 py-2">{booking.caseOrderNo ?? '—'}</td>
          <td className="px-3 py-2"><StatusPill status={booking.status} /></td>
        </tr>)}</tbody>
      </table>
    </div>
  </section>
}

// ---------- Booking detail ----------

function BookingDrawer({ booking, consultant, canManage, onClose, onChanged }: { booking: Booking; consultant: NonNullable<CalendarData['consultant']>; canManage: boolean; onClose: () => void; onChanged: (text: string) => Promise<void> }) {
  const [meetingUrl, setMeetingUrl] = useState(booking.meetingUrl ?? '')
  const [reason, setReason] = useState('')
  const [mode, setMode] = useState<'view' | 'cancel' | 'reschedule'>('view')
  const [slots, setSlots] = useState<Array<{ startsAt: string }>>([])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const started = new Date(booking.startsAt).getTime() <= Date.now()
  const doctorTz = booking.doctorTimezone

  async function act(body: Record<string, unknown>, done: string) {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch(`/api/admin/consultations/${booking.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? 'Unable to save.')
      await onChanged(done)
    } catch (actionError) {
      setError(errorText(actionError))
      setSaving(false)
    }
  }

  useEffect(() => {
    if (mode !== 'reschedule') return
    const params = new URLSearchParams({ consultantId: String(consultant.id), from: new Date().toISOString(), to: new Date(Date.now() + 45 * 86400_000).toISOString(), excludeBookingId: String(booking.id) })
    fetch(`/api/admin/consultations/slots?${params}`, { cache: 'no-store' }).then(readJson).then((payload) => setSlots(payload.slots ?? [])).catch(() => setSlots([]))
  }, [mode, consultant.id, booking.id])

  const slotsByDay = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const slot of slots) { const key = dateInZone(new Date(slot.startsAt), consultant.timezone); map.set(key, [...(map.get(key) ?? []), slot.startsAt]) }
    return [...map.entries()]
  }, [slots, consultant.timezone])

  return <Modal title={`Consultation ${booking.bookingNo}`} onClose={onClose} wide>
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2"><StatusPill status={booking.status} />{booking.rescheduleCount > 0 && <span className="text-xs text-text-muted">Rescheduled by doctor {booking.rescheduleCount}×</span>}</div>
      <dl className="grid gap-x-4 gap-y-2 sm:grid-cols-[140px_1fr]">
        <dt className="text-text-muted">Time ({consultant.timezone === 'Asia/Shanghai' ? 'Beijing' : consultant.timezone})</dt><dd className="font-semibold">{formatDateTime(booking.startsAt, consultant.timezone)}–{formatTime(booking.endsAt, consultant.timezone)}</dd>
        {doctorTz && doctorTz !== consultant.timezone && <><dt className="text-text-muted">Doctor&apos;s time</dt><dd>{formatDateTime(booking.startsAt, doctorTz)} ({doctorTz})</dd></>}
        <dt className="text-text-muted">Doctor</dt><dd>{booking.doctorName}{booking.clinicName ? ` · ${booking.clinicName}` : ''}{booking.doctorEmail ? <span className="block text-xs text-text-muted">{booking.doctorEmail}</span> : null}</dd>
        <dt className="text-text-muted">Topic</dt><dd>{topicLabel(booking.topic)}</dd>
        {booking.caseId && <><dt className="text-text-muted">Case</dt><dd><a className="text-primary underline" href={`/admin/idesign/orders/${booking.caseId}`}>{booking.caseOrderNo}{booking.casePatientName ? ` — ${booking.casePatientName}` : ''}</a></dd></>}
        <dt className="text-text-muted">Doctor&apos;s notes</dt><dd className="whitespace-pre-wrap">{booking.notes || '—'}</dd>
        {booking.attachmentUrls.length > 0 && <><dt className="text-text-muted">Attachments</dt><dd className="space-y-1">{booking.attachmentUrls.map((url) => <a key={url} href={url} target="_blank" rel="noreferrer" className="block truncate text-primary underline">{decodeURIComponent(url.split('/').pop() ?? url)}</a>)}</dd></>}
        <dt className="text-text-muted">Meeting link</dt><dd className="break-all">{booking.joinUrl ? <a href={booking.joinUrl} target="_blank" rel="noreferrer" className="text-primary underline">{booking.joinUrl}</a> : 'No link yet — set a default in “Availability & link”.'}{!booking.meetingUrl && booking.joinUrl ? <span className="block text-xs text-text-muted">Default link</span> : null}</dd>
        {booking.cancelReason && <><dt className="text-text-muted">Cancel reason</dt><dd>{booking.cancelReason}</dd></>}
      </dl>

      {canManage && booking.status === 'confirmed' && mode === 'view' && <div className="space-y-2 rounded-card border border-border p-3">
        <label className="block"><span className="mb-1 block font-medium">Link for this meeting <span className="font-normal text-text-muted">(empty = default)</span></span>
          <div className="flex gap-2"><input className={inputClass} value={meetingUrl} placeholder={consultant.defaultMeetingUrl ?? 'https://zoom.us/j/…'} onChange={(event) => setMeetingUrl(event.target.value)} /><button type="button" className={buttonClass.secondary} disabled={saving} onClick={() => void act({ action: 'meeting_url', meetingUrl: meetingUrl.trim() || null }, 'Meeting link saved.')}>Save</button></div>
        </label>
      </div>}

      {mode === 'cancel' && <div className="space-y-2 rounded-card border border-rose-200 p-3">
        <p>Cancel this consultation? The doctor gets their credit back and everyone is emailed.</p>
        <input className={inputClass} placeholder="Reason (shared with the doctor)" value={reason} maxLength={500} onChange={(event) => setReason(event.target.value)} />
        <div className="flex justify-end gap-2"><button type="button" className={buttonClass.secondary} onClick={() => setMode('view')}>Back</button><button type="button" className={buttonClass.danger} disabled={saving} onClick={() => void act({ action: 'cancel', reason }, 'Consultation cancelled; the credit was returned.')}>Cancel consultation</button></div>
      </div>}

      {mode === 'reschedule' && <div className="space-y-2 rounded-card border border-border p-3">
        <p className="font-medium">Pick a new open time (next 45 days, {consultant.timezone === 'Asia/Shanghai' ? 'Beijing time' : consultant.timezone})</p>
        {slotsByDay.length === 0 && <p className="text-text-muted">No open times. Open more hours on the calendar first.</p>}
        <div className="max-h-72 space-y-2 overflow-y-auto">{slotsByDay.map(([day, list]) => <div key={day}><p className="text-xs font-semibold text-text-muted">{formatDay(`${day}T12:00:00`)}</p><div className="mt-1 flex flex-wrap gap-1">{list.map((startsAt) => <button key={startsAt} type="button" disabled={saving} className="rounded-card border border-emerald-300 px-2 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" onClick={() => void act({ action: 'reschedule', startsAt }, `Moved to ${formatDateTime(startsAt, consultant.timezone)}; everyone has been emailed.`)}>{formatTime(startsAt, consultant.timezone)}</button>)}</div></div>)}</div>
        <div className="flex justify-end"><button type="button" className={buttonClass.secondary} onClick={() => setMode('view')}>Back</button></div>
      </div>}

      {error && <Notice tone="error">{error}</Notice>}
      {canManage && mode === 'view' && <div className="flex flex-wrap justify-end gap-2 border-t border-border pt-3">
        {booking.status === 'confirmed' && !started && <><button type="button" className={buttonClass.secondary} onClick={() => setMode('reschedule')}>Reschedule</button><button type="button" className={buttonClass.danger} onClick={() => setMode('cancel')}>Cancel</button></>}
        {started && booking.status !== 'cancelled' && <><button type="button" className={buttonClass.secondary} disabled={saving || booking.status === 'completed'} onClick={() => void act({ action: 'complete' }, 'Marked as completed.')}>Mark completed</button><button type="button" className={buttonClass.secondary} disabled={saving || booking.status === 'no_show'} onClick={() => void act({ action: 'no_show' }, 'Marked as no-show.')}>Mark no-show</button></>}
      </div>}
    </div>
  </Modal>
}

// ---------- Settings ----------

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

/** Weekly hours merged per weekday (overlapping or touching ranges become one). */
function normalizeWeekly(weekly: WeeklySlot[]) {
  return weekly.reduce<WeeklySlot[]>((result, slot) => {
    const start = parseTimeOfDay(slot.startTime)
    const end = parseTimeOfDay(slot.endTime)
    return start === null || end === null || end <= start ? result : addWeeklyRange(result, slot.weekday, start, end)
  }, [])
}

/** Groups consecutive whole-day exclusions with the same note into one row, e.g. a holiday week. */
function groupExceptions(items: Exception[]) {
  const groups: Array<{ ids: number[]; from: string; to: string; label: string; note: string | null }> = []
  for (const item of [...items].sort((a, b) => a.date.localeCompare(b.date))) {
    const wholeDay = item.kind === 'blocked' && item.startTime === null
    const last = groups.at(-1)
    if (wholeDay && last && last.label === 'Excluded' && last.note === item.note && addDaysToDateString(last.to, 1) === item.date) {
      last.to = item.date
      last.ids.push(item.id)
      continue
    }
    groups.push({
      ids: [item.id], from: item.date, to: item.date, note: item.note,
      label: wholeDay ? 'Excluded' : item.kind === 'blocked' ? `Blocked ${item.startTime}–${item.endTime}` : `Extra hours ${item.startTime}–${item.endTime}`,
    })
  }
  return groups
}

function SettingsPanel({ data, onSaved, onError }: { data: CalendarData; onSaved: (text: string) => Promise<void>; onError: (text: string) => void }) {
  const consultant = data.consultant!
  const zoneName = consultant.timezone === 'Asia/Shanghai' ? 'Beijing time' : consultant.timezone
  const [defaultMeetingUrl, setDefaultMeetingUrl] = useState(consultant.defaultMeetingUrl ?? '')
  const [displayTitle, setDisplayTitle] = useState(consultant.displayTitle ?? '')
  const [weekly, setWeekly] = useState<WeeklySlot[]>(data.weekly)
  const [dirty, setDirty] = useState(false)
  const [batchDays, setBatchDays] = useState<number[]>([1, 2, 3, 4, 5])
  const [batchStart, setBatchStart] = useState('10:00')
  const [batchEnd, setBatchEnd] = useState('14:00')
  const [upcoming, setUpcoming] = useState<Exception[]>([])
  const [excludeFrom, setExcludeFrom] = useState('')
  const [excludeTo, setExcludeTo] = useState('')
  const [excludeNote, setExcludeNote] = useState('')
  const [saving, setSaving] = useState(false)

  const loadExceptions = useCallback(async () => {
    const params = new URLSearchParams({ consultantId: String(consultant.id), from: new Date().toISOString(), to: new Date(Date.now() + 99 * 86400_000).toISOString() })
    const payload = await readJson(await fetch(`/api/admin/consultations?${params}`, { cache: 'no-store' }))
    setUpcoming(payload.exceptions ?? [])
  }, [consultant.id])
  useEffect(() => { void loadExceptions() }, [loadExceptions])

  const changeWeekly = (next: WeeklySlot[]) => { setWeekly(next); setDirty(true) }

  function applyBatch(replace: boolean) {
    const start = parseTimeOfDay(batchStart)
    const end = parseTimeOfDay(batchEnd)
    if (start === null || end === null || end <= start) return onError('Choose a start time before the end time.')
    if (!batchDays.length) return onError('Choose at least one day.')
    let next = weekly
    for (const day of batchDays) {
      if (replace) next = removeWeeklyRange(next, day, 0, 24 * 60)
      next = addWeeklyRange(next, day, start, end)
    }
    changeWeekly(next)
  }

  async function save() {
    setSaving(true)
    try {
      const invalid = weekly.find((slot) => (parseTimeOfDay(slot.startTime) ?? -1) >= (parseTimeOfDay(slot.endTime) ?? -1))
      if (invalid) throw new Error(`${DAY_NAMES[invalid.weekday]}: the start must be before the end.`)
      const normalized = normalizeWeekly(weekly)
      const response = await fetch('/api/admin/consultations/availability', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consultantId: consultant.id, weekly: normalized, defaultMeetingUrl: defaultMeetingUrl.trim() || null, displayTitle }) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? 'Unable to save.')
      setWeekly(normalized)
      setDirty(false)
      await onSaved('Weekly hours and meeting link saved.')
    } catch (error) {
      onError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  async function exclude() {
    if (!excludeFrom) return onError('Choose the first date to exclude.')
    setSaving(true)
    try {
      const response = await fetch('/api/admin/consultations/exceptions', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ consultantId: consultant.id, date: excludeFrom, dateTo: excludeTo || excludeFrom, kind: 'blocked', note: excludeNote.trim() || 'Holiday' }) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? 'Unable to exclude these dates.')
      setExcludeFrom('')
      setExcludeTo('')
      setExcludeNote('')
      await loadExceptions()
      await onSaved(excludeTo && excludeTo !== excludeFrom ? `Excluded ${formatDay(`${excludeFrom}T12:00:00`)} – ${formatDay(`${excludeTo}T12:00:00`)}.` : `Excluded ${formatDay(`${excludeFrom}T12:00:00`)}.`)
    } catch (error) {
      onError(errorText(error))
    } finally {
      setSaving(false)
    }
  }

  async function removeGroup(ids: number[]) {
    for (const id of ids) {
      const response = await fetch(`/api/admin/consultations/exceptions/${id}`, { method: 'DELETE' })
      if (!response.ok) return onError((await readJson(response)).error ?? 'Unable to remove.')
    }
    await loadExceptions()
    await onSaved('Removed.')
  }

  const daySlots = (day: number) => weekly.map((slot, index) => ({ slot, index })).filter(({ slot }) => slot.weekday === day)
  const update = (index: number, patch: Partial<WeeklySlot>) => changeWeekly(weekly.map((slot, i) => i === index ? { ...slot, ...patch } : slot))
  const toggleDay = (day: number) => setBatchDays(batchDays.includes(day) ? batchDays.filter((item) => item !== day) : [...batchDays, day])
  const todayKey = dateInZone(new Date(), consultant.timezone)

  return <section className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
    <div className="min-w-0 space-y-4">
      <div className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="font-semibold text-text">Weekly bookable hours</h2><span className="text-xs text-text-muted">{zoneName} · 30-minute slots</span></div>

        <div className="space-y-3 rounded-card bg-bg p-3">
          <p className="text-sm font-medium text-text">Set several days at once</p>
          <div className="flex flex-wrap items-center gap-1.5">
            {WEEK_ORDER.map((day) => <button key={day} type="button" onClick={() => toggleDay(day)} className={`h-9 w-12 rounded-card border text-sm ${batchDays.includes(day) ? 'border-primary bg-primary text-white' : 'border-border bg-surface text-text'}`}>{DAY_NAMES[day]}</button>)}
            <span className="mx-1 h-5 border-l border-border" />
            <button type="button" className="text-xs text-primary underline" onClick={() => setBatchDays([1, 2, 3, 4, 5])}>Weekdays</button>
            <button type="button" className="text-xs text-primary underline" onClick={() => setBatchDays(WEEK_ORDER)}>Every day</button>
            <button type="button" className="text-xs text-text-muted underline" onClick={() => setBatchDays([])}>None</button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input type="time" step={1800} className="w-32 rounded-card border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary" value={batchStart} onChange={(event) => setBatchStart(event.target.value)} aria-label="From" />
            <span className="text-text-muted">to</span>
            <input type="time" step={1800} className="w-32 rounded-card border border-border bg-surface px-3 py-2 text-sm outline-none focus:border-primary" value={batchEnd} onChange={(event) => setBatchEnd(event.target.value)} aria-label="To" />
            <button type="button" className={buttonClass.secondary} onClick={() => applyBatch(true)} title="The selected days get exactly these hours">Set for selected days</button>
            <button type="button" className={buttonClass.secondary} onClick={() => applyBatch(false)} title="Keep existing hours and add these">Add to selected days</button>
          </div>
        </div>

        <div className="divide-y divide-border rounded-card border border-border">
          {WEEK_ORDER.map((day) => {
            const items = daySlots(day)
            return <div key={day} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center">
              <span className="w-12 text-sm font-semibold text-text">{DAY_NAMES[day]}</span>
              <div className="flex flex-1 flex-wrap items-center gap-2">
                {items.length === 0 && <span className="text-sm text-text-muted">Not available</span>}
                {items.map(({ slot, index }) => <span key={index} className="flex items-center gap-1 rounded-card border border-emerald-200 bg-emerald-50 px-1.5 py-1">
                  <input type="time" step={1800} className="w-[92px] rounded border border-transparent bg-transparent px-1 text-sm focus:border-primary" value={slot.startTime} onChange={(event) => update(index, { startTime: event.target.value })} aria-label={`${DAY_NAMES[day]} start`} />
                  <span className="text-text-muted">–</span>
                  <input type="time" step={1800} className="w-[92px] rounded border border-transparent bg-transparent px-1 text-sm focus:border-primary" value={slot.endTime} onChange={(event) => update(index, { endTime: event.target.value })} aria-label={`${DAY_NAMES[day]} end`} />
                  <button type="button" className="px-1 text-rose-700" aria-label="Remove range" onClick={() => changeWeekly(weekly.filter((_, i) => i !== index))}>✕</button>
                </span>)}
                <button type="button" className="text-xs text-primary underline" onClick={() => changeWeekly([...weekly, { weekday: day, startTime: items.at(-1)?.slot.endTime ?? '10:00', endTime: '14:00' }])}>+ Add</button>
              </div>
            </div>
          })}
        </div>
      </div>

      <div className="space-y-3 rounded-card border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Meeting link</h2>
        <label className="block text-sm"><span className="mb-1 block font-medium">Default Zoom link</span><input className={inputClass} value={defaultMeetingUrl} placeholder="https://zoom.us/j/…" onChange={(event) => { setDefaultMeetingUrl(event.target.value); setDirty(true) }} /><span className="mt-1 block text-xs text-text-muted">Used for every booking unless you set a different link on that booking.</span></label>
        <label className="block text-sm"><span className="mb-1 block font-medium">Title shown to doctors</span><input className={inputClass} value={displayTitle} maxLength={120} onChange={(event) => { setDisplayTitle(event.target.value); setDirty(true) }} /></label>
      </div>

      <div className="sticky bottom-2 flex items-center justify-end gap-3 rounded-card border border-border bg-surface/95 p-3 shadow-sm">
        {dirty && <span className="text-xs text-amber-700">Unsaved changes</span>}
        <button type="button" className={buttonClass.primary} disabled={saving || !dirty} onClick={() => void save()}>{saving ? 'Saving…' : 'Save hours & link'}</button>
      </div>
    </div>

    <div className="min-w-0 space-y-3 rounded-card border border-border bg-surface p-4">
      <h2 className="font-semibold text-text">Excluded dates</h2>
      <p className="text-xs text-text-muted">Holidays and days off: no one can book on these dates. Leave “To” empty for a single day.</p>
      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block text-sm"><span className="mb-1 block font-medium">From</span><input type="date" min={todayKey} className={inputClass} value={excludeFrom} onChange={(event) => { setExcludeFrom(event.target.value); if (excludeTo && excludeTo < event.target.value) setExcludeTo('') }} /></label>
        <label className="block text-sm"><span className="mb-1 block font-medium">To <span className="font-normal text-text-muted">(optional)</span></span><input type="date" min={excludeFrom || todayKey} className={inputClass} value={excludeTo} onChange={(event) => setExcludeTo(event.target.value)} /></label>
      </div>
      <label className="block text-sm"><span className="mb-1 block font-medium">Note</span><input className={inputClass} value={excludeNote} maxLength={100} placeholder="e.g. Chinese New Year" onChange={(event) => setExcludeNote(event.target.value)} /></label>
      <div className="flex justify-end"><button type="button" className={buttonClass.primary} disabled={saving || !excludeFrom} onClick={() => void exclude()}>Exclude dates</button></div>

      <h3 className="pt-2 text-sm font-semibold text-text">Upcoming</h3>
      {upcoming.length === 0 && <p className="text-sm text-text-muted">No excluded dates or one-off changes.</p>}
      <ul className="divide-y divide-border">{groupExceptions(upcoming).map((group) => <li key={group.ids.join('-')} className="flex items-center justify-between gap-2 py-2 text-sm">
        <span><b>{formatDay(`${group.from}T12:00:00`)}{group.to !== group.from ? ` – ${formatDay(`${group.to}T12:00:00`)}` : ''}</b><span className="block text-xs text-text-muted">{group.label}{group.note ? ` · ${group.note}` : ''}</span></span>
        <button type="button" className="text-xs text-rose-700" onClick={() => void removeGroup(group.ids)}>Remove</button>
      </li>)}</ul>
    </div>
  </section>
}

// ---------- Credits ----------

interface DoctorCredit { id: number; name: string; clinicName: string | null; country: string | null; balance: number; tier: 'member' | 'regular'; bookings: number; pendingOrders: number }
interface LedgerRow { id: number; delta: number; reason: string; periodKey: string | null; note: string | null; createdAt: string }
const REASONS: Record<string, string> = {
  member_monthly_grant: 'Monthly member credit', regular_quarterly_grant: 'Quarterly credit', paid_order_bonus: 'Paid orders bonus', booking: 'Booked',
  booking_refund: 'Refund (cancelled)', manual_adjust: 'Manual adjustment', yearly_expire: 'Year-end expiry',
}

function CreditsPanel() {
  const [doctors, setDoctors] = useState<DoctorCredit[]>([])
  const [canAdjust, setCanAdjust] = useState(false)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState<DoctorCredit | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [perCredit, setPerCredit] = useState(2)

  const load = useCallback(async () => {
    const response = await fetch('/api/admin/consultations/credits', { cache: 'no-store' })
    const payload = await readJson(response)
    if (!response.ok) return setError(payload.error ?? 'Unable to load credits.')
    setDoctors(payload.doctors ?? [])
    setCanAdjust(Boolean(payload.canAdjust))
    if (payload.paidOrdersPerCredit) setPerCredit(payload.paidOrdersPerCredit)
  }, [])
  useEffect(() => { void load() }, [load])

  const rows = doctors.filter((doctor) => `${doctor.name} ${doctor.clinicName ?? ''} ${doctor.country ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()))
  return <section className="space-y-3">
    {error && <Notice tone="error">{error}</Notice>}
    <p className="text-xs text-text-muted">Member tier (CRM tag Member / VIP / OEM / Distributor): 1 credit each month. Others: 1 credit each quarter. Every {perCredit} clear aligner orders paid in full (since launch) earn 1 extra credit. Unused credits and uncounted orders expire on Dec 31.</p>
    <input className={`${inputClass} sm:w-72`} placeholder="Search doctor, clinic, country" value={query} onChange={(event) => setQuery(event.target.value)} />
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[600px] text-sm">
        <thead className="bg-bg text-left text-xs uppercase text-text-muted"><tr><th className="px-3 py-2">Doctor</th><th className="px-3 py-2">Tier</th><th className="px-3 py-2 text-right">Credits</th><th className="px-3 py-2 text-right" title="Paid aligner orders not yet turned into a credit">Paid orders toward bonus</th><th className="px-3 py-2 text-right">Consultations</th></tr></thead>
        <tbody>{rows.map((doctor) => <tr key={doctor.id} onClick={() => setSelected(doctor)} className="cursor-pointer border-t border-border hover:bg-bg">
          <td className="px-3 py-2">{doctor.name}<span className="block text-xs text-text-muted">{[doctor.clinicName, doctor.country].filter(Boolean).join(' · ')}</span></td>
          <td className="px-3 py-2">{doctor.tier === 'member' ? <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">Member</span> : <span className="text-xs text-text-muted">Regular</span>}</td>
          <td className="px-3 py-2 text-right font-semibold">{doctor.balance}</td>
          <td className="px-3 py-2 text-right text-text-muted">{doctor.pendingOrders}/{perCredit}</td>
          <td className="px-3 py-2 text-right">{doctor.bookings}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {selected && <LedgerModal doctor={selected} canAdjust={canAdjust} onClose={() => setSelected(null)} onChanged={load} />}
  </section>
}

function LedgerModal({ doctor, canAdjust, onClose, onChanged }: { doctor: DoctorCredit; canAdjust: boolean; onClose: () => void; onChanged: () => Promise<void> }) {
  const [ledger, setLedger] = useState<LedgerRow[]>([])
  const [balance, setBalance] = useState(doctor.balance)
  const [delta, setDelta] = useState('1')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const payload = await readJson(await fetch(`/api/admin/consultations/credits?doctorId=${doctor.id}`, { cache: 'no-store' }))
    setLedger(payload.ledger ?? [])
    if (payload.summary) setBalance(payload.summary.balance)
  }, [doctor.id])
  useEffect(() => { void load() }, [load])

  async function adjust() {
    setSaving(true)
    setError(null)
    try {
      const response = await fetch('/api/admin/consultations/credits', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ doctorId: doctor.id, delta: Number(delta), note }) })
      const payload = await readJson(response)
      if (!response.ok) throw new Error(payload.error ?? 'Unable to adjust.')
      setNote('')
      await load()
      await onChanged()
    } catch (adjustError) {
      setError(errorText(adjustError))
    } finally {
      setSaving(false)
    }
  }

  return <Modal title={`${doctor.name} — ${balance} credit${balance === 1 ? '' : 's'}`} onClose={onClose} wide>
    <div className="space-y-3 text-sm">
      {canAdjust && <div className="flex flex-col gap-2 rounded-card border border-border p-3 sm:flex-row sm:items-end">
        <label className="block sm:w-24"><span className="mb-1 block text-xs font-medium">Change</span><input type="number" min={-20} max={20} className={inputClass} value={delta} onChange={(event) => setDelta(event.target.value)} /></label>
        <label className="block flex-1"><span className="mb-1 block text-xs font-medium">Note (required)</span><input className={inputClass} value={note} maxLength={500} onChange={(event) => setNote(event.target.value)} placeholder="e.g. Goodwill credit for event" /></label>
        <button type="button" className={buttonClass.primary} disabled={saving || !note.trim()} onClick={() => void adjust()}>Apply</button>
      </div>}
      {error && <Notice tone="error">{error}</Notice>}
      <ul className="divide-y divide-border">{ledger.map((row) => <li key={row.id} className="flex items-center justify-between gap-3 py-2">
        <span>{REASONS[row.reason] ?? row.reason}{row.periodKey ? <span className="text-text-muted"> · {row.periodKey}</span> : null}{row.note ? <span className="block text-xs text-text-muted">{row.note}</span> : null}</span>
        <span className="text-right"><b className={row.delta > 0 ? 'text-emerald-700' : 'text-rose-700'}>{row.delta > 0 ? `+${row.delta}` : row.delta}</b><span className="block text-xs text-text-muted">{formatDateTime(row.createdAt)}</span></span>
      </li>)}</ul>
      {ledger.length === 0 && <p className="text-text-muted">No credit history yet.</p>}
    </div>
  </Modal>
}
