// Overview period filter: a calendar month, a Monday-to-Sunday week, this year to date or a custom range, in UTC dates (YYYY-MM-DD),
// matching how the overview already buckets cases by month. Pure and client-safe.

export type PeriodKind = 'month' | 'week' | 'ytd' | 'range'

export interface OverviewPeriod {
  /** URL value: "month:2026-11", "week:2026-11-23" (the Monday), "ytd" (1 Jan to today) or "range:2026-11-03_2026-11-20". */
  value: string
  kind: PeriodKind
  /** First day, inclusive. */
  start: string
  /** Last day, inclusive. */
  end: string
  label: string
}

const DAY = 86_400_000

const iso = (date: Date) => date.toISOString().slice(0, 10)
const utcDate = (value: string) => new Date(`${value}T00:00:00Z`)

function mondayOf(date: Date) {
  const day = date.getUTCDay() || 7
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() - (day - 1)))
}

function monthPeriod(year: number, month: number): Omit<OverviewPeriod, 'label'> {
  const first = new Date(Date.UTC(year, month, 1))
  const last = new Date(Date.UTC(year, month + 1, 0))
  return { value: `month:${iso(first).slice(0, 7)}`, kind: 'month', start: iso(first), end: iso(last) }
}

function weekPeriod(monday: Date): Omit<OverviewPeriod, 'label'> {
  return { value: `week:${iso(monday)}`, kind: 'week', start: iso(monday), end: iso(new Date(monday.getTime() + 6 * DAY)) }
}

/** 1 January to the given day (today for this year). */
function ytdPeriod(end: Date): Omit<OverviewPeriod, 'label'> {
  return { value: 'ytd', kind: 'ytd', start: `${end.getUTCFullYear()}-01-01`, end: iso(end) }
}

function rangePeriod(start: string, end: string): Omit<OverviewPeriod, 'label'> {
  return { value: `range:${start}_${end}`, kind: 'range', start, end }
}

const daysIn = (period: Pick<OverviewPeriod, 'start' | 'end'>) => Math.round((utcDate(period.end).getTime() - utcDate(period.start).getTime()) / DAY) + 1

function longDay(value: string) {
  return utcDate(value).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

function shortDay(value: string) {
  return utcDate(value).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', timeZone: 'UTC' })
}

function withLabel(period: Omit<OverviewPeriod, 'label'>, now: Date): OverviewPeriod {
  if (period.kind === 'ytd') {
    const year = period.start.slice(0, 4)
    return { ...period, label: year === String(now.getUTCFullYear()) ? `Year to date (${year})` : `${shortDay(period.start)} – ${shortDay(period.end)} ${year}` }
  }
  if (period.kind === 'range') {
    if (period.start === period.end) return { ...period, label: longDay(period.start) }
    const sameYear = period.start.slice(0, 4) === period.end.slice(0, 4)
    return { ...period, label: `${sameYear ? shortDay(period.start) : longDay(period.start)} – ${longDay(period.end)}` }
  }
  if (period.kind === 'month') {
    const current = monthPeriod(now.getUTCFullYear(), now.getUTCMonth()).value
    const last = monthPeriod(now.getUTCFullYear(), now.getUTCMonth() - 1).value
    const name = utcDate(period.start).toLocaleDateString('en-AU', { month: 'short', year: 'numeric', timeZone: 'UTC' })
    return { ...period, label: period.value === current ? `This month (${name})` : period.value === last ? `Last month (${name})` : name }
  }
  const thisWeek = weekPeriod(mondayOf(now)).value
  const lastWeek = weekPeriod(new Date(mondayOf(now).getTime() - 7 * DAY)).value
  const range = `${shortDay(period.start)} – ${shortDay(period.end)}`
  return { ...period, label: period.value === thisWeek ? `This week (${range})` : period.value === lastWeek ? `Last week (${range})` : range }
}

export function defaultPeriod(now = new Date()): OverviewPeriod {
  return withLabel(monthPeriod(now.getUTCFullYear(), now.getUTCMonth()), now)
}

/** Reads a URL value; anything malformed or in the future falls back to this month. */
export function parsePeriod(value: string | null | undefined, now = new Date()): OverviewPeriod {
  if (value === 'ytd') return withLabel(ytdPeriod(now), now)
  const range = /^range:(\d{4}-\d{2}-\d{2})_(\d{4}-\d{2}-\d{2})$/.exec(value ?? '')
  if (range) {
    const start = parseDateParam(range[1])
    const end = parseDateParam(range[2])
    // An end after today is read as today; the start must not be in the future.
    if (start && end && start <= end && start <= iso(now)) return withLabel(rangePeriod(start, end > iso(now) ? iso(now) : end), now)
  }
  const month = /^month:(\d{4})-(\d{2})$/.exec(value ?? '')
  if (month) {
    const period = monthPeriod(Number(month[1]), Number(month[2]) - 1)
    if (period.value === value && period.start <= iso(now)) return withLabel(period, now)
  }
  const week = /^week:(\d{4}-\d{2}-\d{2})$/.exec(value ?? '')
  if (week) {
    const date = utcDate(week[1])
    if (!Number.isNaN(date.getTime()) && iso(date) === week[1] && date.getUTCDay() === 1 && week[1] <= iso(now)) return withLabel(weekPeriod(date), now)
  }
  return defaultPeriod(now)
}

/** The same length of time just before this period, for "vs last month / week" deltas. */
export function previousPeriod(period: OverviewPeriod, now = new Date()): OverviewPeriod {
  const start = utcDate(period.start)
  if (period.kind === 'range') {
    // The same number of days just before the range.
    const previousEnd = new Date(start.getTime() - DAY)
    return withLabel(rangePeriod(iso(new Date(previousEnd.getTime() - (daysIn(period) - 1) * DAY)), iso(previousEnd)), now)
  }
  if (period.kind === 'ytd') {
    // The same stretch of last year: 1 Jan to the same day.
    const end = utcDate(period.end)
    return withLabel(ytdPeriod(new Date(Date.UTC(end.getUTCFullYear() - 1, end.getUTCMonth(), end.getUTCDate()))), now)
  }
  return period.kind === 'month'
    ? withLabel(monthPeriod(start.getUTCFullYear(), start.getUTCMonth() - 1), now)
    : withLabel(weekPeriod(new Date(start.getTime() - 7 * DAY)), now)
}

/** The presets the period filter offers (a custom range is picked separately). */
export function periodOptions(now = new Date()): OverviewPeriod[] {
  const monday = mondayOf(now)
  return [
    withLabel(ytdPeriod(now), now),
    withLabel(monthPeriod(now.getUTCFullYear(), now.getUTCMonth()), now),
    withLabel(monthPeriod(now.getUTCFullYear(), now.getUTCMonth() - 1), now),
    withLabel(weekPeriod(monday), now),
    withLabel(weekPeriod(new Date(monday.getTime() - 7 * DAY)), now),
  ]
}

/** True when a date or timestamp string falls inside the period (compared on its UTC day). */
export function inPeriod(value: string | null | undefined, period: Pick<OverviewPeriod, 'start' | 'end'>) {
  if (!value) return false
  const day = value.slice(0, 10)
  return day >= period.start && day <= period.end
}

/** Short noun for hints: "this month", "this week", or the label. */
export function periodNoun(period: OverviewPeriod, now = new Date()) {
  if (period.value === defaultPeriod(now).value) return 'this month'
  if (period.value === weekPeriod(mondayOf(now)).value) return 'this week'
  if (period.kind === 'ytd') return 'year to date'
  if (period.kind === 'range') return 'in the range'
  return period.kind === 'month' ? 'in the month' : 'in the week'
}

/** A monthly target scaled to the period: whole months keep it, year to date adds up every month so far
 * (the current month in full), a week gets its share of that month and a custom range its share of a year (rounded up). */
export function periodTarget(monthlyTarget: number, period: OverviewPeriod) {
  if (!monthlyTarget || period.kind === 'month') return monthlyTarget
  if (period.kind === 'ytd') return monthlyTarget * (utcDate(period.end).getUTCMonth() + 1)
  // A custom range gets its share of a year of monthly targets.
  if (period.kind === 'range') return Math.ceil(monthlyTarget * 12 * daysIn(period) / 365)
  const start = utcDate(period.start)
  const daysInMonth = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 0)).getUTCDate()
  return Math.ceil(monthlyTarget * 7 / daysInMonth)
}

/** Validates a YYYY-MM-DD list filter value from a URL. */
export function parseDateParam(value: string | null | undefined) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = utcDate(value)
  return Number.isNaN(date.getTime()) || iso(date) !== value ? null : value
}
