import { and, asc, desc, eq, gt, gte, inArray, lt, ne, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import {
  adminUsers, appSettings, consultantExceptions, consultants, consultantWeeklySlots, consultationBookings,
  consultationCreditLedger, crmDoctors, idesignCases,
} from '@/lib/db/schema'
import { isAdminRole } from '@/lib/admin/roles'
import {
  CONSULTATION_RULES_SETTING, bookingNumber, creditExpiryDate, creditTier, currentGrant, currentYear, isExpiryMonth,
  nextGrantDate, parseConsultationRules, type ConsultationRules, type CreditTier,
} from './rules'
import { addDaysToDateString, dateInZone, generateSlots, isOfferedSlot, zonedTimeToUtc, type TimeRange } from './time'

const DAY = 24 * 60 * 60 * 1000

export async function getConsultationRules(): Promise<ConsultationRules> {
  const [row] = await getDb().select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, CONSULTATION_RULES_SETTING)).limit(1)
  return parseConsultationRules(row?.value)
}

const consultantColumns = {
  id: consultants.id,
  accountId: consultants.accountId,
  displayTitle: consultants.displayTitle,
  bio: consultants.bio,
  timezone: consultants.timezone,
  slotMinutes: consultants.slotMinutes,
  defaultMeetingUrl: consultants.defaultMeetingUrl,
  isActive: consultants.isActive,
  name: adminUsers.fullName,
  username: adminUsers.username,
  email: adminUsers.email,
}

export type ConsultantRow = Awaited<ReturnType<typeof listConsultants>>[number]

export async function listConsultants(options: { activeOnly?: boolean } = {}) {
  return getDb().select(consultantColumns).from(consultants)
    .innerJoin(adminUsers, eq(adminUsers.id, consultants.accountId))
    .where(options.activeOnly ? and(eq(consultants.isActive, true), eq(adminUsers.isActive, true)) : undefined)
    .orderBy(asc(consultants.position), asc(consultants.id))
}

export async function getConsultant(id: number) {
  const [row] = await getDb().select(consultantColumns).from(consultants)
    .innerJoin(adminUsers, eq(adminUsers.id, consultants.accountId)).where(eq(consultants.id, id)).limit(1)
  return row ?? null
}

export function consultantName(row: { name: string | null; username: string }) {
  return row.name?.trim() || row.username
}

/** The consultant record of a signed-in account, if it is one. */
export async function getConsultantForAccount(accountId: number) {
  const [row] = await getDb().select({ id: consultants.id }).from(consultants).where(eq(consultants.accountId, accountId)).limit(1)
  return row?.id ?? null
}

export type ConsultationAccess = { canManageAll: boolean; ownConsultantId: number | null; salesReadOnly: boolean }

/** Admins manage everything; a consultant manages their own calendar; sales see their doctors' bookings. */
export async function getConsultationAccess(userId: number, role: string): Promise<ConsultationAccess | null> {
  const ownConsultantId = await getConsultantForAccount(userId)
  if (isAdminRole(role)) return { canManageAll: true, ownConsultantId, salesReadOnly: false }
  if (ownConsultantId) return { canManageAll: false, ownConsultantId, salesReadOnly: false }
  if (role === 'sales' || role === 'sales_director') return { canManageAll: false, ownConsultantId: null, salesReadOnly: true }
  return null
}

export function canManageConsultant(access: ConsultationAccess, consultantId: number) {
  return access.canManageAll || access.ownConsultantId === consultantId
}

export async function loadAvailability(consultantId: number, fromDate: string, toDate: string) {
  const db = getDb()
  const [weekly, exceptions] = await Promise.all([
    db.select().from(consultantWeeklySlots).where(eq(consultantWeeklySlots.consultantId, consultantId)).orderBy(asc(consultantWeeklySlots.weekday), asc(consultantWeeklySlots.startTime)),
    db.select().from(consultantExceptions).where(and(eq(consultantExceptions.consultantId, consultantId), gte(consultantExceptions.date, fromDate), lt(consultantExceptions.date, addDaysToDateString(toDate, 1)))).orderBy(asc(consultantExceptions.date), asc(consultantExceptions.startTime)),
  ])
  return { weekly, exceptions }
}

async function loadBusy(consultantId: number, from: Date, to: Date, excludeBookingId?: number): Promise<TimeRange[]> {
  return getDb().select({ startsAt: consultationBookings.startsAt, endsAt: consultationBookings.endsAt }).from(consultationBookings)
    .where(and(
      eq(consultationBookings.consultantId, consultantId),
      eq(consultationBookings.status, 'confirmed'),
      lt(consultationBookings.startsAt, to),
      gt(consultationBookings.endsAt, from),
      excludeBookingId ? ne(consultationBookings.id, excludeBookingId) : undefined,
    ))
}

/** Open slots for a consultant between two instants, honouring lead time, horizon and existing bookings. */
export async function computeSlots(consultant: { id: number; timezone: string; slotMinutes: number }, from: Date, to: Date, rules: ConsultationRules, options: { now?: Date; excludeBookingId?: number; ignoreLimits?: boolean } = {}) {
  const now = options.now ?? new Date()
  const fromDate = addDaysToDateString(dateInZone(from, consultant.timezone), -1)
  const toDate = addDaysToDateString(dateInZone(to, consultant.timezone), 1)
  const [{ weekly, exceptions }, busy] = await Promise.all([
    loadAvailability(consultant.id, fromDate, toDate),
    loadBusy(consultant.id, from, to, options.excludeBookingId),
  ])
  return generateSlots({
    timeZone: consultant.timezone,
    slotMinutes: consultant.slotMinutes,
    weekly,
    exceptions: exceptions.map((item) => ({ date: item.date, startTime: item.startTime, endTime: item.endTime, kind: item.kind })),
    busy,
    from,
    to,
    now,
    minLeadHours: options.ignoreLimits ? 0 : rules.minLeadHours,
    maxDaysAhead: options.ignoreLimits ? 3650 : rules.maxDaysAhead,
  })
}

export async function isSlotAvailable(consultant: { id: number; timezone: string; slotMinutes: number }, startsAt: Date, rules: ConsultationRules, options: { excludeBookingId?: number; ignoreLimits?: boolean } = {}) {
  const slots = await computeSlots(consultant, new Date(startsAt.getTime() - DAY), new Date(startsAt.getTime() + DAY), rules, options)
  return isOfferedSlot(startsAt, slots)
}

// ---------- Credits ----------

function yearStart(year: number, rules: ConsultationRules) {
  return zonedTimeToUtc(`${year}-01-01`, 0, rules.periodTimezone)
}

/**
 * Brings credits up to date for the given doctors (or every active doctor): expires what was left from
 * earlier years, then adds this period's grant. Unique indexes make every step safe to repeat.
 */
export async function ensureCredits(doctorIds: number[] | 'all', now = new Date(), rulesInput?: ConsultationRules) {
  const rules = rulesInput ?? await getConsultationRules()
  if (Array.isArray(doctorIds) && !doctorIds.length) return
  const db = getDb()
  const year = currentYear(now, rules)
  const start = yearStart(year, rules)
  const doctorFilter = doctorIds === 'all' ? sql`TRUE` : sql`l.doctor_account_id IN (${sql.join(doctorIds.map((id) => sql`${id}`), sql`, `)})`
  const accountFilter = doctorIds === 'all' ? sql`TRUE` : sql`u.id IN (${sql.join(doctorIds.map((id) => sql`${id}`), sql`, `)})`

  // Yearly reset: everything earned before this year that is still unused.
  await db.execute(sql`
    INSERT INTO consultation_credit_ledger (doctor_account_id, delta, reason, period_key, note)
    SELECT l.doctor_account_id, -SUM(l.delta), 'yearly_expire', ${String(year - 1)}::text, 'Unused credits expire at year end'
    FROM consultation_credit_ledger l
    WHERE l.created_at < ${start.toISOString()}::timestamptz AND ${doctorFilter}
    GROUP BY l.doctor_account_id
    HAVING SUM(l.delta) > 0
    ON CONFLICT DO NOTHING`)
  await db.execute(sql`
    UPDATE consultation_order_credits SET expired_at = now()
    WHERE ledger_id IS NULL AND expired_at IS NULL AND created_at < ${start.toISOString()}::timestamptz
      ${doctorIds === 'all' ? sql`` : sql`AND doctor_account_id IN (${sql.join(doctorIds.map((id) => sql`${id}`), sql`, `)})`}`)

  const memberTags = sql`lower(trim(c.account_type)) IN ('member', 'vip', 'oem', 'distributor')`
  for (const tier of ['member', 'regular'] as CreditTier[]) {
    const grant = currentGrant(tier, now, rules)
    if (grant.amount <= 0) continue
    await db.execute(sql`
      INSERT INTO consultation_credit_ledger (doctor_account_id, delta, reason, period_key)
      SELECT u.id, ${grant.amount}::int, ${grant.reason}::text, ${grant.periodKey}::text
      FROM admin_users u
      WHERE u.role = 'doctor' AND u.is_active AND ${accountFilter}
        AND ${tier === 'member' ? sql`` : sql`NOT`} EXISTS (SELECT 1 FROM crm_doctors c WHERE c.doctor_account_id = u.id AND ${memberTags})
      ON CONFLICT DO NOTHING`)
  }
}

export async function creditBalance(doctorId: number) {
  const [row] = await getDb().select({ balance: sql<number>`COALESCE(SUM(${consultationCreditLedger.delta}), 0)::int` })
    .from(consultationCreditLedger).where(eq(consultationCreditLedger.doctorAccountId, doctorId))
  return Number(row?.balance ?? 0)
}

export async function doctorTier(doctorId: number): Promise<CreditTier> {
  const rows = await getDb().select({ accountType: crmDoctors.accountType }).from(crmDoctors).where(eq(crmDoctors.doctorAccountId, doctorId))
  return rows.some((row) => creditTier(row.accountType) === 'member') ? 'member' : 'regular'
}

export async function creditSummary(doctorId: number, rules: ConsultationRules, now = new Date()) {
  const [balance, tier] = await Promise.all([creditBalance(doctorId), doctorTier(doctorId)])
  return {
    balance,
    tier,
    nextGrantDate: nextGrantDate(tier, now, rules),
    expiresOn: creditExpiryDate(now, rules),
    expiringSoon: balance > 0 && isExpiryMonth(now, rules),
  }
}

export async function creditLedger(doctorId: number, limit = 100) {
  return getDb().select({
    id: consultationCreditLedger.id,
    delta: consultationCreditLedger.delta,
    reason: consultationCreditLedger.reason,
    periodKey: consultationCreditLedger.periodKey,
    bookingId: consultationCreditLedger.bookingId,
    note: consultationCreditLedger.note,
    createdAt: consultationCreditLedger.createdAt,
  }).from(consultationCreditLedger).where(eq(consultationCreditLedger.doctorAccountId, doctorId))
    .orderBy(desc(consultationCreditLedger.createdAt), desc(consultationCreditLedger.id)).limit(limit)
}

// ---------- Bookings ----------

export type BookingDetail = Awaited<ReturnType<typeof listBookings>>[number]

export async function listBookings(filter: { consultantId?: number; doctorIds?: number[]; from?: Date; to?: Date; ids?: number[]; statuses?: string[] }) {
  if (filter.doctorIds && !filter.doctorIds.length) return []
  const consultantAccount = sql<string>`(SELECT COALESCE(NULLIF(trim(a.full_name), ''), a.username) FROM admin_users a WHERE a.id = ${consultants.accountId})`
  return getDb().select({
    id: consultationBookings.id,
    bookingNo: consultationBookings.bookingNo,
    consultantId: consultationBookings.consultantId,
    consultantName: consultantAccount,
    consultantTimezone: consultants.timezone,
    consultantAccountId: consultants.accountId,
    defaultMeetingUrl: consultants.defaultMeetingUrl,
    doctorAccountId: consultationBookings.doctorAccountId,
    doctorName: sql<string>`COALESCE(NULLIF(trim(${adminUsers.fullName}), ''), ${adminUsers.username})`,
    doctorEmail: adminUsers.email,
    doctorUsername: adminUsers.username,
    clinicName: adminUsers.clinicName,
    bookedByAccountId: consultationBookings.bookedByAccountId,
    caseId: consultationBookings.caseId,
    caseOrderNo: idesignCases.orderNo,
    casePatientName: idesignCases.patientName,
    topic: consultationBookings.topic,
    notes: consultationBookings.notes,
    attachmentUrls: consultationBookings.attachmentUrls,
    startsAt: consultationBookings.startsAt,
    endsAt: consultationBookings.endsAt,
    doctorTimezone: consultationBookings.doctorTimezone,
    status: consultationBookings.status,
    meetingUrl: consultationBookings.meetingUrl,
    rescheduleCount: consultationBookings.rescheduleCount,
    cancelReason: consultationBookings.cancelReason,
    cancelledAt: consultationBookings.cancelledAt,
    createdAt: consultationBookings.createdAt,
  }).from(consultationBookings)
    .innerJoin(consultants, eq(consultants.id, consultationBookings.consultantId))
    .innerJoin(adminUsers, eq(adminUsers.id, consultationBookings.doctorAccountId))
    .leftJoin(idesignCases, eq(idesignCases.id, consultationBookings.caseId))
    .where(and(
      filter.consultantId ? eq(consultationBookings.consultantId, filter.consultantId) : undefined,
      filter.doctorIds ? inArray(consultationBookings.doctorAccountId, filter.doctorIds) : undefined,
      filter.ids ? inArray(consultationBookings.id, filter.ids) : undefined,
      filter.statuses ? inArray(consultationBookings.status, filter.statuses) : undefined,
      filter.from ? gt(consultationBookings.endsAt, filter.from) : undefined,
      filter.to ? lt(consultationBookings.startsAt, filter.to) : undefined,
    ))
    .orderBy(asc(consultationBookings.startsAt))
}

export async function getBooking(id: number) {
  const [row] = await listBookings({ ids: [id] })
  return row ?? null
}

/** The link a booking uses: its own, else the consultant's default. */
export function effectiveMeetingUrl(booking: { meetingUrl: string | null; defaultMeetingUrl: string | null }) {
  return booking.meetingUrl?.trim() || booking.defaultMeetingUrl?.trim() || null
}

function isOverlapViolation(error: unknown) {
  const code = (error as { code?: string } | null)?.code ?? (error as { cause?: { code?: string } } | null)?.cause?.code
  return code === '23P01'
}

export type BookingResult = { ok: true; id: number } | { ok: false; status: number; error: string }

export async function createBooking(input: {
  consultant: { id: number; timezone: string; slotMinutes: number }
  doctorId: number
  bookedById: number
  caseId: number | null
  topic: string
  notes: string | null
  attachmentUrls: string[]
  startsAt: Date
  doctorTimezone: string | null
  rules: ConsultationRules
}): Promise<BookingResult> {
  const { consultant, rules } = input
  if (!await isSlotAvailable(consultant, input.startsAt, rules)) return { ok: false, status: 409, error: 'That time is no longer available. Please pick another slot.' }
  const endsAt = new Date(input.startsAt.getTime() + consultant.slotMinutes * 60_000)
  const db = getDb()
  let rows: Array<{ id: number }>
  try {
    // One statement: the booking is only written while the doctor still has a credit, and the debit goes with it.
    const result = await db.execute(sql`
      WITH bal AS (
        SELECT COALESCE(SUM(delta), 0) AS balance FROM consultation_credit_ledger WHERE doctor_account_id = ${input.doctorId}
      ), ins AS (
        INSERT INTO consultation_bookings (booking_no, consultant_id, doctor_account_id, booked_by_account_id, case_id, topic, notes, attachment_urls, starts_at, ends_at, doctor_timezone, status)
        SELECT ${bookingNumber(new Date())}::text, ${consultant.id}::int, ${input.doctorId}::int, ${input.bookedById}::int, ${input.caseId}::int, ${input.topic}::text, ${input.notes}::text,
          ${JSON.stringify(input.attachmentUrls)}::jsonb, ${input.startsAt.toISOString()}::timestamptz, ${endsAt.toISOString()}::timestamptz, ${input.doctorTimezone}::text, 'confirmed'
        FROM bal WHERE bal.balance >= 1
        RETURNING id
      ), debit AS (
        INSERT INTO consultation_credit_ledger (doctor_account_id, delta, reason, booking_id, created_by)
        SELECT ${input.doctorId}::int, -1, 'booking', ins.id, ${input.bookedById}::int FROM ins
        RETURNING id
      )
      SELECT ins.id FROM ins`)
    rows = result.rows as Array<{ id: number }>
  } catch (error) {
    if (isOverlapViolation(error)) return { ok: false, status: 409, error: 'That time was just booked by someone else. Please pick another slot.' }
    throw error
  }
  const id = Number(rows[0]?.id)
  if (!id) return { ok: false, status: 402, error: 'You have no consultation credits left.' }

  // Two bookings sent at the same moment can both pass the balance check; undo this one if so.
  if (await creditBalance(input.doctorId) < 0) {
    await db.batch([
      db.delete(consultationCreditLedger).where(and(eq(consultationCreditLedger.bookingId, id), eq(consultationCreditLedger.reason, 'booking'))),
      db.delete(consultationBookings).where(eq(consultationBookings.id, id)),
    ])
    return { ok: false, status: 402, error: 'You have no consultation credits left.' }
  }
  return { ok: true, id }
}

export async function rescheduleBooking(booking: { id: number; consultantId: number }, consultant: { id: number; timezone: string; slotMinutes: number }, startsAt: Date, rules: ConsultationRules, options: { countAsDoctorReschedule: boolean; ignoreLimits?: boolean }): Promise<BookingResult> {
  if (!await isSlotAvailable(consultant, startsAt, rules, { excludeBookingId: booking.id, ignoreLimits: options.ignoreLimits })) {
    return { ok: false, status: 409, error: 'That time is not available. Please pick another slot.' }
  }
  const endsAt = new Date(startsAt.getTime() + consultant.slotMinutes * 60_000)
  try {
    const rows = await getDb().update(consultationBookings).set({
      startsAt,
      endsAt,
      rescheduleCount: options.countAsDoctorReschedule ? sql`${consultationBookings.rescheduleCount} + 1` : consultationBookings.rescheduleCount,
      reminder24hSentAt: null,
      reminder1hSentAt: null,
      updatedAt: new Date(),
    }).where(and(eq(consultationBookings.id, booking.id), eq(consultationBookings.status, 'confirmed'))).returning({ id: consultationBookings.id })
    if (!rows.length) return { ok: false, status: 409, error: 'Only upcoming consultations can be rescheduled.' }
    return { ok: true, id: booking.id }
  } catch (error) {
    if (isOverlapViolation(error)) return { ok: false, status: 409, error: 'That time was just booked by someone else. Please pick another slot.' }
    throw error
  }
}

/** Cancels a confirmed booking and, when refund is true, returns its credit in the same statement. */
export async function cancelBooking(bookingId: number, actorId: number, refund: boolean, reason: string | null) {
  const result = await getDb().execute(sql`
    WITH upd AS (
      UPDATE consultation_bookings SET status = 'cancelled', cancelled_by = ${actorId}::int, cancel_reason = ${reason}::text, cancelled_at = now(), updated_at = now()
      WHERE id = ${bookingId} AND status = 'confirmed'
      RETURNING id, doctor_account_id
    ), credit AS (
      INSERT INTO consultation_credit_ledger (doctor_account_id, delta, reason, booking_id, created_by)
      SELECT upd.doctor_account_id, 1, 'booking_refund', upd.id, ${actorId}::int FROM upd WHERE ${refund}::boolean
      RETURNING id
    )
    SELECT upd.id, (SELECT count(*) FROM credit)::int AS refunded FROM upd`)
  const row = (result.rows as Array<{ id: number; refunded: number }>)[0]
  return row ? { cancelled: true, refunded: Number(row.refunded) > 0 } : { cancelled: false, refunded: false }
}

export async function adjustCredits(doctorId: number, delta: number, note: string, actorId: number) {
  await getDb().insert(consultationCreditLedger).values({ doctorAccountId: doctorId, delta, reason: 'manual_adjust', note, createdBy: actorId })
}

/** Doctors with their balance, tier and last activity, for the admin Credits page. */
export async function listDoctorCredits(doctorIds?: number[]) {
  if (doctorIds && !doctorIds.length) return []
  const result = await getDb().execute(sql`
    SELECT u.id, COALESCE(NULLIF(trim(u.full_name), ''), u.username) AS name, u.clinic_name AS "clinicName", u.country,
      COALESCE((SELECT SUM(l.delta) FROM consultation_credit_ledger l WHERE l.doctor_account_id = u.id), 0)::int AS balance,
      EXISTS (SELECT 1 FROM crm_doctors c WHERE c.doctor_account_id = u.id AND lower(trim(c.account_type)) IN ('member', 'vip', 'oem', 'distributor')) AS member,
      (SELECT count(*) FROM consultation_bookings b WHERE b.doctor_account_id = u.id AND b.status IN ('confirmed', 'completed'))::int AS bookings
    FROM admin_users u
    WHERE u.role = 'doctor' AND u.is_active ${doctorIds ? sql`AND u.id IN (${sql.join(doctorIds.map((id) => sql`${id}`), sql`, `)})` : sql``}
    ORDER BY name`)
  return (result.rows as Array<{ id: number; name: string; clinicName: string | null; country: string | null; balance: number; member: boolean; bookings: number }>)
    .map((row) => ({ ...row, id: Number(row.id), balance: Number(row.balance), bookings: Number(row.bookings), tier: row.member ? 'member' as const : 'regular' as const }))
}

/** The doctor's own clear aligner cases, to link a consultation to. */
export async function doctorCases(doctorId: number) {
  return getDb().select({ id: idesignCases.id, orderNo: idesignCases.orderNo, patientName: idesignCases.patientName })
    .from(idesignCases).where(eq(idesignCases.doctorAccountId, doctorId)).orderBy(desc(idesignCases.createdAt)).limit(200)
}
