import { addDaysToDate, calculateTreatmentSteps } from './schedule'

// Occlusal positioner wear rules: one set by default, each set worn for three calendar months. Client-safe.

export const POSITIONER_DEFAULT_SETS = 1
export const POSITIONER_MONTHS_PER_SET = 3
/** Longest three-month period in days (e.g. 1 July to 30 September). */
export const POSITIONER_MAX_SET_DAYS = 92

const DAY_MS = 86_400_000

/** Adds calendar months; a day the target month lacks becomes that month's last day (30 Nov + 3 = 28 Feb). */
export function addMonthsToDate(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number)
  const lastDay = new Date(Date.UTC(year, month - 1 + months + 1, 0)).getUTCDate()
  return new Date(Date.UTC(year, month - 1 + months, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS)
}

/** Days each set is worn when every set lasts three calendar months from the first wear date. */
export function positionerDurations(startDate: string, sets: number = POSITIONER_DEFAULT_SETS) {
  return Array.from({ length: sets }, (_, index) => daysBetween(
    addMonthsToDate(startDate, index * POSITIONER_MONTHS_PER_SET),
    addMonthsToDate(startDate, (index + 1) * POSITIONER_MONTHS_PER_SET),
  ))
}

export function positionerStages(startDate: string, sets: number = POSITIONER_DEFAULT_SETS) {
  return calculateTreatmentSteps(startDate, positionerDurations(startDate, sets))
}

/** Day x of y between two dates, both included. Before the start it is day 0; after the end, the last day. */
export function wearDays(startDate: string, finishDate: string, today: string) {
  const totalDays = daysBetween(startDate, finishDate) + 1
  return { day: Math.min(totalDays, Math.max(0, daysBetween(startDate, today) + 1)), totalDays }
}

export interface PositionerDefaultWear {
  sets: number
  monthsPerSet: number
  status: 'not_started' | 'active' | 'completed'
  startDate: string | null
  finishDate: string | null
  day: number
  totalDays: number | null
}

/**
 * Wear of a positioner nobody set a schedule for: one set for three months from the day it was delivered.
 * Without a delivery date there is nothing to count from yet, so only the default length is known.
 */
export function defaultPositionerWear(latestProgress: string, deliveredOn: string | null | undefined, today: string): PositionerDefaultWear {
  const base = { sets: POSITIONER_DEFAULT_SETS, monthsPerSet: POSITIONER_MONTHS_PER_SET }
  if (!deliveredOn || !['Delivered', 'Completed'].includes(latestProgress)) {
    return { ...base, status: 'not_started', startDate: null, finishDate: null, day: 0, totalDays: null }
  }
  const finishDate = addDaysToDate(addMonthsToDate(deliveredOn, POSITIONER_DEFAULT_SETS * POSITIONER_MONTHS_PER_SET), -1)
  return { ...base, status: today > finishDate ? 'completed' : 'active', startDate: deliveredOn, finishDate, ...wearDays(deliveredOn, finishDate, today) }
}

export interface PositionerWearText { progress: string; detail: string; /** Share of the wear period already done, 0 to 100. */ percent: number }

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`
const shortDate = (value: string) => value.split('-').reverse().join('/')

/** What a positioner's wear looks like in lists and on the case page, with or without a set schedule. */
export function positionerWearText(
  course: { status: string; currentStep: number; totalSteps: number; startDate: string; finishDate: string } | null,
  defaultWear: PositionerDefaultWear | null,
  today: string,
): PositionerWearText {
  if (course) {
    const progress = `Set ${course.currentStep} of ${course.totalSteps}`
    if (course.status === 'completed') return { progress, detail: `Completed ${shortDate(course.finishDate)}`, percent: 100 }
    // The finish date moves when a paused schedule resumes, so days are not counted meanwhile.
    if (course.status === 'paused') return { progress, detail: 'Paused', percent: (course.currentStep - 1) / course.totalSteps * 100 }
    const { day, totalDays } = wearDays(course.startDate, course.finishDate, today)
    return { progress, detail: day === 0 ? `Starts ${shortDate(course.startDate)}` : `Day ${day} of ${totalDays} · until ${shortDate(course.finishDate)}`, percent: day / totalDays * 100 }
  }
  const sets = defaultWear?.sets ?? POSITIONER_DEFAULT_SETS
  const months = defaultWear?.monthsPerSet ?? POSITIONER_MONTHS_PER_SET
  const progress = `${plural(sets, 'set')} · ${plural(sets * months, 'month')}`
  if (!defaultWear?.finishDate || !defaultWear.totalDays) return { progress, detail: 'Starts on delivery', percent: 0 }
  if (defaultWear.status === 'completed') return { progress, detail: `Completed ${shortDate(defaultWear.finishDate)}`, percent: 100 }
  return { progress, detail: `Day ${defaultWear.day} of ${defaultWear.totalDays} · until ${shortDate(defaultWear.finishDate)}`, percent: defaultWear.day / defaultWear.totalDays * 100 }
}
