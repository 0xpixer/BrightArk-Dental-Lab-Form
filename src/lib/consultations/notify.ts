import { and, eq, gt, inArray, isNull, lte, lt, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers, consultationBookings } from '@/lib/db/schema'
import { accountEmail, appLink, sendTransactionalEmail } from '@/lib/email'
import { sendLarkText } from '@/lib/lark'
import { getDoctorSalesIds } from '@/lib/relationships/server'
import { bookingEmail, bookingLarkText, buildIcs, creditExpiryEmail, type BookingEvent, type BookingMessageInput, type Recipient } from './messages'
import { creditExpiryDate, expiryReminderDue, type ConsultationRules } from './rules'
import { effectiveMeetingUrl, getBooking, listBookings, type BookingDetail } from './server'

const DOCTOR_FALLBACK_TZ = 'Asia/Jakarta'
const SALES_TZ = 'Asia/Jakarta'

function messageInput(booking: BookingDetail): BookingMessageInput {
  return {
    id: booking.id,
    bookingNo: booking.bookingNo,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    topic: booking.topic,
    meetingUrl: effectiveMeetingUrl(booking),
    doctorName: booking.doctorName,
    clinicName: booking.clinicName,
    consultantName: booking.consultantName,
    caseLabel: booking.caseOrderNo ? `${booking.caseOrderNo}${booking.casePatientName ? ` — ${booking.casePatientName}` : ''}` : null,
  }
}

async function accountsById(ids: number[]) {
  const wanted = [...new Set(ids.filter((id) => Number.isSafeInteger(id) && id > 0))]
  if (!wanted.length) return new Map<number, { email: string | null; username: string; role: string; isActive: boolean }>()
  const rows = await getDb().select({ id: adminUsers.id, email: adminUsers.email, username: adminUsers.username, role: adminUsers.role, isActive: adminUsers.isActive })
    .from(adminUsers).where(inArray(adminUsers.id, wanted))
  return new Map(rows.map((row) => [row.id, row]))
}

/** Emails the doctor (and the staff member who booked), the consultant and the doctor's sales rep. */
async function emailBooking(event: BookingEvent, booking: BookingDetail, context: { previousStartsAt?: Date | null; refunded?: boolean; recipients?: Recipient[] }) {
  const recipients = context.recipients ?? ['doctor', 'consultant', 'sales']
  const salesId = recipients.includes('sales') ? (await getDoctorSalesIds([booking.doctorAccountId])).get(booking.doctorAccountId) ?? null : null
  const accounts = await accountsById([booking.doctorAccountId, booking.bookedByAccountId ?? 0, booking.consultantAccountId, salesId ?? 0])
  const input = messageInput(booking)
  const cancelled = event === 'cancelled'
  const ics = buildIcs(input, { cancelled, sequence: booking.rescheduleCount + (cancelled ? 10 : 0) + (event === 'rescheduled' ? 1 : 0), link: appLink('/portal/consultations') })
  const attachments = event === 'reminder_1h' ? undefined : [{ filename: cancelled ? 'consultation-cancelled.ics' : 'consultation.ics', content: ics, contentType: 'text/calendar' }]

  const sends: Array<Promise<boolean>> = []
  const sent = new Set<string>()
  const send = (accountId: number | null | undefined, recipient: Recipient, timeZone: string, path: string) => {
    const account = accountId ? accounts.get(accountId) : null
    const to = account && account.isActive ? accountEmail(account) : null
    if (!to || sent.has(to.toLowerCase())) return
    sent.add(to.toLowerCase())
    const email = bookingEmail(event, recipient, input, { timeZone, link: appLink(path), previousStartsAt: context.previousStartsAt, refunded: context.refunded })
    sends.push(sendTransactionalEmail({ to, subject: email.subject, text: email.text, attachments }))
  }
  const doctorTz = booking.doctorTimezone || DOCTOR_FALLBACK_TZ
  if (recipients.includes('doctor')) {
    send(booking.doctorAccountId, 'doctor', doctorTz, '/portal/consultations')
    if (booking.bookedByAccountId && booking.bookedByAccountId !== booking.doctorAccountId) send(booking.bookedByAccountId, 'doctor', doctorTz, '/portal/consultations')
  }
  if (recipients.includes('consultant')) send(booking.consultantAccountId, 'consultant', booking.consultantTimezone, '/admin/consultations')
  if (recipients.includes('sales') && salesId) send(salesId, 'sales', SALES_TZ, '/admin/consultations')
  await Promise.allSettled(sends)
}

/** Email everyone involved and post to the orders Lark group. Never throws. */
export async function notifyBookingChange(event: 'booked' | 'rescheduled' | 'cancelled', bookingId: number, context: { previousStartsAt?: Date | null; refunded?: boolean } = {}) {
  try {
    const booking = await getBooking(bookingId)
    if (!booking) return
    await Promise.allSettled([
      emailBooking(event, booking, context),
      sendLarkText(process.env.LARK_WEBHOOK_URL, bookingLarkText(event, messageInput(booking), appLink('/admin/consultations'), context.previousStartsAt)),
    ])
  } catch (error) {
    console.error(`Consultation ${event} notification failed for booking ${bookingId}:`, error)
  }
}

/** Claims due reminders first (so reruns never resend), then emails the doctor and the consultant. */
export async function sendMeetingReminders(now = new Date()) {
  const db = getDb()
  const in24h = new Date(now.getTime() + 24 * 3600_000)
  const in1h = new Date(now.getTime() + 3600_000)
  const day = await db.update(consultationBookings).set({ reminder24hSentAt: now })
    .where(and(
      eq(consultationBookings.status, 'confirmed'),
      isNull(consultationBookings.reminder24hSentAt),
      lte(consultationBookings.startsAt, in24h),
      gt(consultationBookings.startsAt, in1h),
      // Just-booked meetings already got a confirmation.
      lt(consultationBookings.createdAt, new Date(now.getTime() - 2 * 3600_000)),
    )).returning({ id: consultationBookings.id })
  const hour = await db.update(consultationBookings).set({ reminder1hSentAt: now })
    .where(and(
      eq(consultationBookings.status, 'confirmed'),
      isNull(consultationBookings.reminder1hSentAt),
      lte(consultationBookings.startsAt, in1h),
      gt(consultationBookings.startsAt, now),
    )).returning({ id: consultationBookings.id })
  const bookings = await listBookings({ ids: [...day, ...hour].map((row) => row.id) })
  const hourIds = new Set(hour.map((row) => row.id))
  await Promise.allSettled(bookings.map((booking) => emailBooking(hourIds.has(booking.id) ? 'reminder_1h' : 'reminder_24h', booking, { recipients: ['doctor', 'consultant'] })))
  return { reminders24h: day.length, reminders1h: hour.length }
}

/** In December, reminds doctors with unused credits (once around Dec 1 and once around Dec 24). */
export async function sendCreditExpiryReminders(rules: ConsultationRules, now = new Date()) {
  const due = expiryReminderDue(now, rules)
  if (!due) return { expiryReminders: 0 }
  const result = await getDb().execute(sql`
    WITH balances AS (
      SELECT l.doctor_account_id AS id, SUM(l.delta)::int AS balance
      FROM consultation_credit_ledger l JOIN admin_users u ON u.id = l.doctor_account_id
      WHERE u.role = 'doctor' AND u.is_active
      GROUP BY l.doctor_account_id HAVING SUM(l.delta) > 0
    ), claimed AS (
      INSERT INTO consultation_notices (doctor_account_id, notice_key)
      SELECT id, ${due.key}::text FROM balances
      ON CONFLICT DO NOTHING
      RETURNING doctor_account_id
    )
    SELECT b.id, b.balance, u.email, u.username, COALESCE(NULLIF(trim(u.full_name), ''), u.username) AS name
    FROM balances b JOIN claimed c ON c.doctor_account_id = b.id JOIN admin_users u ON u.id = b.id`)
  const rows = result.rows as Array<{ id: number; balance: number; email: string | null; username: string; name: string }>
  const expiresOn = creditExpiryDate(now, rules)
  await Promise.allSettled(rows.map((row) => {
    const to = accountEmail(row)
    if (!to) return Promise.resolve(false)
    const email = creditExpiryEmail({ doctorName: row.name, balance: Number(row.balance), expiresOn, daysLeft: due.daysLeft, link: appLink('/portal/consultations') })
    return sendTransactionalEmail({ to, subject: email.subject, text: email.text })
  }))
  return { expiryReminders: rows.length }
}
