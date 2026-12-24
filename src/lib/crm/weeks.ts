// CRM weeks run Monday–Sunday in the team's timezone, so everyone sees the same "this week". Client-safe.

export const CRM_TIMEZONE = 'Asia/Jakarta'

/** Calendar date (YYYY-MM-DD) in the team's timezone. */
export function crmToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: CRM_TIMEZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now)
}

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

/** Monday of the week, `offset` weeks away (-1 = last week). */
export function crmWeekStart(now = new Date(), offset = 0) {
  const today = crmToday(now)
  const weekday = (new Date(`${today}T00:00:00Z`).getUTCDay() + 6) % 7
  return addDays(today, offset * 7 - weekday)
}

export function isCrmWeekStart(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date.getUTCDay() === 1
}

/** "21–27 Dec", or "28 Dec – 3 Jan" across months. The year is added when it is not the current one. */
export function crmWeekRange(weekStart: string, now = new Date()) {
  const end = addDays(weekStart, 6)
  const format = (date: string, month: boolean) => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', ...(month ? { month: 'short' } : {}), timeZone: 'UTC' })
  const range = weekStart.slice(0, 7) === end.slice(0, 7) ? `${format(weekStart, false)}–${format(end, true)}` : `${format(weekStart, true)} – ${format(end, true)}`
  return end.slice(0, 4) === crmToday(now).slice(0, 4) || weekStart === crmWeekStart(now) ? range : `${range} ${end.slice(0, 4)}`
}

/** "This week", "Last week" or the date range. */
export function crmWeekLabel(weekStart: string, now = new Date()) {
  if (weekStart === crmWeekStart(now)) return 'This week'
  if (weekStart === crmWeekStart(now, -1)) return 'Last week'
  return crmWeekRange(weekStart, now)
}
