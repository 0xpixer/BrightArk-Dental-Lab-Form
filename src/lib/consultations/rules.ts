// Credit and booking rules for consultations. Pure: no database access.
import { dateInZone, hoursUntil } from './time'

export interface ConsultationRules {
  memberPerMonth: number
  regularPerQuarter: number
  paidOrdersPerCredit: number
  refundCutoffHours: number
  rescheduleCutoffHours: number
  maxReschedules: number
  minLeadHours: number
  maxDaysAhead: number
  /** Calendar months, quarters and years for grants and expiry follow this zone. */
  periodTimezone: string
}

export const DEFAULT_CONSULTATION_RULES: ConsultationRules = {
  memberPerMonth: 1,
  regularPerQuarter: 1,
  paidOrdersPerCredit: 2,
  refundCutoffHours: 12,
  rescheduleCutoffHours: 12,
  maxReschedules: 2,
  minLeadHours: 24,
  maxDaysAhead: 30,
  periodTimezone: 'Asia/Jakarta',
}

export const CONSULTATION_RULES_SETTING = 'consultation_credit_rules'
export const CONSULTATION_LAUNCH_SETTING = 'consultation_launch_at'

/** Stored rules (app_settings JSON) over the defaults; bad values fall back to the default. */
export function parseConsultationRules(raw: string | null | undefined): ConsultationRules {
  let stored: Record<string, unknown> = {}
  try {
    const parsed = raw ? JSON.parse(raw) : {}
    if (parsed && typeof parsed === 'object') stored = parsed as Record<string, unknown>
  } catch { /* defaults */ }
  const result = { ...DEFAULT_CONSULTATION_RULES }
  for (const key of Object.keys(result) as Array<keyof ConsultationRules>) {
    const value = stored[key]
    if (key === 'periodTimezone') { if (typeof value === 'string' && value) result.periodTimezone = value; continue }
    if (typeof value === 'number' && Number.isFinite(value) && value >= 0) (result[key] as number) = value
  }
  return result
}

export const CONSULTATION_TOPICS = [
  { value: 'treatment_plan', label: 'Treatment plan review' },
  { value: 'case_progress', label: 'Case progress / refinement' },
  { value: 'clinical', label: 'Clinical question' },
  { value: 'product', label: 'Product & workflow' },
  { value: 'other', label: 'Other' },
] as const
export type ConsultationTopic = (typeof CONSULTATION_TOPICS)[number]['value']

export function isConsultationTopic(value: unknown): value is ConsultationTopic {
  return CONSULTATION_TOPICS.some((topic) => topic.value === value)
}

export function topicLabel(value: string) {
  return CONSULTATION_TOPICS.find((topic) => topic.value === value)?.label ?? value
}

export const BOOKING_STATUSES = ['confirmed', 'completed', 'cancelled', 'no_show'] as const
export type BookingStatus = (typeof BOOKING_STATUSES)[number]

/** CRM tags that earn the Member tier: Member, VIP, OEM and Distributor. */
const MEMBER_TAGS = new Set(['member', 'vip', 'oem', 'distributor'])
export type CreditTier = 'member' | 'regular'

export function creditTier(accountType: string | null | undefined): CreditTier {
  return accountType && MEMBER_TAGS.has(accountType.trim().toLowerCase()) ? 'member' : 'regular'
}

function periodParts(now: Date, timeZone: string) {
  const [year, month] = dateInZone(now, timeZone).split('-').map(Number)
  return { year, month, quarter: Math.floor((month - 1) / 3) + 1 }
}

export type GrantReason = 'member_monthly_grant' | 'regular_quarterly_grant'

/** The grant a tier is owed for the period containing now. */
export function currentGrant(tier: CreditTier, now: Date, rules: ConsultationRules): { reason: GrantReason; periodKey: string; amount: number } {
  const { year, month, quarter } = periodParts(now, rules.periodTimezone)
  return tier === 'member'
    ? { reason: 'member_monthly_grant', periodKey: `${year}-${String(month).padStart(2, '0')}`, amount: rules.memberPerMonth }
    : { reason: 'regular_quarterly_grant', periodKey: `${year}-Q${quarter}`, amount: rules.regularPerQuarter }
}

/** First day ("YYYY-MM-DD") of the next grant period for a tier. */
export function nextGrantDate(tier: CreditTier, now: Date, rules: ConsultationRules) {
  const { year, month, quarter } = periodParts(now, rules.periodTimezone)
  const nextMonth = tier === 'member' ? month + 1 : quarter * 3 + 1
  return nextMonth > 12 ? `${year + 1}-01-01` : `${year}-${String(nextMonth).padStart(2, '0')}-01`
}

export function currentYear(now: Date, rules: ConsultationRules) {
  return periodParts(now, rules.periodTimezone).year
}

/** Credits expire at the end of the calendar year (period timezone). */
export function creditExpiryDate(now: Date, rules: ConsultationRules) {
  return `${currentYear(now, rules)}-12-31`
}

/** Expiry reminder due today, if any: about 30 and 7 days before Dec 31 (Dec 1 and Dec 24). */
export function expiryReminderDue(now: Date, rules: ConsultationRules): { key: string; daysLeft: number } | null {
  const today = dateInZone(now, rules.periodTimezone)
  const [year, month, day] = today.split('-').map(Number)
  if (month !== 12) return null
  if (day >= 24) return { key: `expiry-${year}-7d`, daysLeft: 31 - day + 1 }
  return { key: `expiry-${year}-30d`, daysLeft: 31 - day + 1 }
}

/** December banner: shown while credits are about to expire. */
export function isExpiryMonth(now: Date, rules: ConsultationRules) {
  return dateInZone(now, rules.periodTimezone).slice(5, 7) === '12'
}

export interface BookingTiming { startsAt: Date; status: string; rescheduleCount: number }

/** A doctor's own cancellation refunds the credit when made at least the cutoff before the start. */
export function doctorCancelRefunds(booking: BookingTiming, now: Date, rules: ConsultationRules) {
  return hoursUntil(booking.startsAt, now) >= rules.refundCutoffHours
}

export function doctorRescheduleError(booking: BookingTiming, now: Date, rules: ConsultationRules): string | null {
  if (booking.status !== 'confirmed') return 'Only upcoming consultations can be rescheduled.'
  if (hoursUntil(booking.startsAt, now) < rules.rescheduleCutoffHours) return `Consultations can be rescheduled up to ${rules.rescheduleCutoffHours} hours before they start.`
  if (booking.rescheduleCount >= rules.maxReschedules) return `This consultation has already been rescheduled ${rules.maxReschedules} times. Cancel it and book again instead.`
  return null
}

export function doctorCancelError(booking: BookingTiming, now: Date): string | null {
  if (booking.status !== 'confirmed') return 'Only upcoming consultations can be cancelled.'
  if (booking.startsAt.getTime() <= now.getTime()) return 'This consultation has already started.'
  return null
}

export function bookingNumber(now: Date, random: () => number = Math.random) {
  const stamp = now.toISOString().slice(2, 10).replace(/-/g, '')
  const suffix = Math.floor(random() * 36 ** 4).toString(36).toUpperCase().padStart(4, '0')
  return `CS${stamp}-${suffix}`
}

/** Where a doctor stands toward the next paid-order bonus credit. */
export function orderBonusProgress(countedOrders: number, rules: ConsultationRules) {
  const perCredit = Math.max(1, rules.paidOrdersPerCredit)
  const towardNext = ((countedOrders % perCredit) + perCredit) % perCredit
  return { perCredit, towardNext, ordersToNext: perCredit - towardNext }
}
