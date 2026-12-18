// Pure time helpers for consultation booking. Availability is written as wall-clock times in the
// consultant's timezone; bookings are stored in UTC; each viewer sees their own local time.

export interface WeeklySlot { weekday: number; startTime: string; endTime: string }
export interface AvailabilityException { date: string; startTime: string | null; endTime: string | null; kind: 'blocked' | 'extra' | string }
export interface Interval { start: number; end: number }
export interface TimeRange { startsAt: Date; endsAt: Date }

const MINUTE = 60_000
const HOUR = 60 * MINUTE

/** "HH:MM" (00:00–24:00) to minutes after midnight, or null when malformed. */
export function parseTimeOfDay(value: string | null | undefined): number | null {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value?.trim() ?? '')
  if (!match) return null
  const hours = Number(match[1])
  const minutes = Number(match[2])
  if (minutes > 59 || hours > 24 || (hours === 24 && minutes !== 0)) return null
  return hours * 60 + minutes
}

export function formatTimeOfDay(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}

export function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value || value.length > 64) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function wallParts(value: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(value)
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour') % 24, minute: get('minute'), second: get('second') }
}

/** Milliseconds the zone is ahead of UTC at this instant. */
export function timeZoneOffsetMs(value: Date, timeZone: string) {
  const p = wallParts(value, timeZone)
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return asUtc - Math.floor(value.getTime() / 1000) * 1000
}

/** The instant a wall-clock time on a calendar date happens in a timezone. */
export function zonedTimeToUtc(date: string, minutes: number, timeZone: string): Date {
  const [year, month, day] = date.split('-').map(Number)
  const naive = Date.UTC(year, month - 1, day, 0, minutes)
  let result = naive - timeZoneOffsetMs(new Date(naive), timeZone)
  // A second pass settles instants near a DST change.
  result = naive - timeZoneOffsetMs(new Date(result), timeZone)
  return new Date(result)
}

/** Calendar date ("YYYY-MM-DD") of an instant in a timezone. */
export function dateInZone(value: Date, timeZone: string) {
  const p = wallParts(value, timeZone)
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`
}

/** Minutes after local midnight of an instant in a timezone. */
export function minutesInZone(value: Date, timeZone: string) {
  const p = wallParts(value, timeZone)
  return p.hour * 60 + p.minute
}

export function addDaysToDateString(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/** 0 = Sunday … 6 = Saturday, for a calendar date. */
export function weekdayOf(date: string) {
  return new Date(`${date}T00:00:00Z`).getUTCDay()
}

function mergeIntervals(intervals: Interval[]) {
  const sorted = intervals.filter((item) => item.end > item.start).sort((a, b) => a.start - b.start)
  const merged: Interval[] = []
  for (const item of sorted) {
    const last = merged.at(-1)
    if (last && item.start <= last.end) last.end = Math.max(last.end, item.end)
    else merged.push({ ...item })
  }
  return merged
}

function subtractInterval(intervals: Interval[], cut: Interval) {
  return intervals.flatMap((item) => {
    if (cut.end <= item.start || cut.start >= item.end) return [item]
    const pieces: Interval[] = []
    if (cut.start > item.start) pieces.push({ start: item.start, end: cut.start })
    if (cut.end < item.end) pieces.push({ start: cut.end, end: item.end })
    return pieces
  })
}

function exceptionInterval(exception: AvailabilityException): Interval | null {
  const start = parseTimeOfDay(exception.startTime)
  const end = parseTimeOfDay(exception.endTime)
  if (start === null || end === null) return null
  return { start, end }
}

/**
 * Open hours (minutes after midnight, consultant's wall clock) on one date:
 * the weekday's recurring hours plus 'extra' exceptions, minus 'blocked' ones.
 * A 'blocked' exception without times blocks the whole day.
 */
export function openIntervalsForDate(date: string, weekly: WeeklySlot[], exceptions: AvailabilityException[]): Interval[] {
  const weekday = weekdayOf(date)
  const sameDay = exceptions.filter((item) => item.date === date)
  if (sameDay.some((item) => item.kind === 'blocked' && (item.startTime === null || item.endTime === null))) return []
  let open = mergeIntervals([
    ...weekly.filter((slot) => slot.weekday === weekday).flatMap((slot) => {
      const start = parseTimeOfDay(slot.startTime)
      const end = parseTimeOfDay(slot.endTime)
      return start === null || end === null ? [] : [{ start, end }]
    }),
    ...sameDay.filter((item) => item.kind === 'extra').flatMap((item) => {
      const interval = exceptionInterval(item)
      return interval ? [interval] : []
    }),
  ])
  for (const item of sameDay.filter((entry) => entry.kind === 'blocked')) {
    const interval = exceptionInterval(item)
    if (interval) open = subtractInterval(open, interval)
  }
  return open
}

export interface SlotOptions {
  timeZone: string
  slotMinutes: number
  weekly: WeeklySlot[]
  exceptions: AvailabilityException[]
  /** Live bookings that make time unavailable. */
  busy: TimeRange[]
  from: Date
  to: Date
  now: Date
  minLeadHours: number
  maxDaysAhead: number
}

/** Bookable slots between from and to, aligned to the start of each open interval. */
export function generateSlots(options: SlotOptions): TimeRange[] {
  const { timeZone, slotMinutes, weekly, exceptions, busy, now } = options
  if (slotMinutes <= 0) return []
  const earliest = now.getTime() + options.minLeadHours * HOUR
  const latest = now.getTime() + options.maxDaysAhead * 24 * HOUR
  const from = Math.max(options.from.getTime(), earliest)
  const to = Math.min(options.to.getTime(), latest)
  if (from >= to) return []

  const slots: TimeRange[] = []
  // One extra day on each side covers zones far from the viewer's.
  const lastDate = addDaysToDateString(dateInZone(new Date(to), timeZone), 1)
  for (let date = addDaysToDateString(dateInZone(new Date(from), timeZone), -1); date <= lastDate; date = addDaysToDateString(date, 1)) {
    for (const interval of openIntervalsForDate(date, weekly, exceptions)) {
      for (let minute = interval.start; minute + slotMinutes <= interval.end; minute += slotMinutes) {
        const startsAt = zonedTimeToUtc(date, minute, timeZone)
        const endsAt = new Date(startsAt.getTime() + slotMinutes * MINUTE)
        if (startsAt.getTime() < from || startsAt.getTime() >= to) continue
        if (busy.some((range) => range.startsAt < endsAt && range.endsAt > startsAt)) continue
        slots.push({ startsAt, endsAt })
      }
    }
  }
  return slots.sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())
}

/** True when a requested start lines up with one of the generated slots. */
export function isOfferedSlot(startsAt: Date, slots: TimeRange[]) {
  return slots.some((slot) => slot.startsAt.getTime() === startsAt.getTime())
}

export function hoursUntil(value: Date, now: Date) {
  return (value.getTime() - now.getTime()) / HOUR
}

/** Weekly hours with [start, end) minutes added on one weekday, merged and sorted. */
export function addWeeklyRange(weekly: WeeklySlot[], weekday: number, start: number, end: number): WeeklySlot[] {
  const others = weekly.filter((slot) => slot.weekday !== weekday)
  const day = mergeIntervals([
    ...weekly.filter((slot) => slot.weekday === weekday).flatMap((slot) => {
      const s = parseTimeOfDay(slot.startTime)
      const e = parseTimeOfDay(slot.endTime)
      return s === null || e === null ? [] : [{ start: s, end: e }]
    }),
    { start, end },
  ])
  return sortWeekly([...others, ...day.map((item) => ({ weekday, startTime: formatTimeOfDay(item.start), endTime: formatTimeOfDay(item.end) }))])
}

/** Weekly hours with [start, end) minutes removed from one weekday. */
export function removeWeeklyRange(weekly: WeeklySlot[], weekday: number, start: number, end: number): WeeklySlot[] {
  const others = weekly.filter((slot) => slot.weekday !== weekday)
  let day = weekly.filter((slot) => slot.weekday === weekday).flatMap((slot) => {
    const s = parseTimeOfDay(slot.startTime)
    const e = parseTimeOfDay(slot.endTime)
    return s === null || e === null ? [] : [{ start: s, end: e }]
  })
  day = subtractInterval(mergeIntervals(day), { start, end })
  return sortWeekly([...others, ...day.map((item) => ({ weekday, startTime: formatTimeOfDay(item.start), endTime: formatTimeOfDay(item.end) }))])
}

function sortWeekly(weekly: WeeklySlot[]) {
  return [...weekly].sort((a, b) => a.weekday - b.weekday || a.startTime.localeCompare(b.startTime))
}

/** Whether [start, end) on a date sits inside the open hours. */
export function isOpenAt(intervals: Interval[], minute: number) {
  return intervals.some((item) => minute >= item.start && minute < item.end)
}
