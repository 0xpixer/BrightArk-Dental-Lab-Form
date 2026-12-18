import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { requirePortalUser } from '@/lib/admin/session'
import { getOrderOwnerId } from '@/lib/portal/access'
import { getDb } from '@/lib/db/client'
import { idesignCases } from '@/lib/db/schema'
import { badRequest, bookingJson, optionalText, parseAttachmentUrls, parseInstant, readBody } from '@/lib/consultations/api'
import { CONSULTATION_TOPICS, isConsultationTopic } from '@/lib/consultations/rules'
import { isValidTimeZone } from '@/lib/consultations/time'
import { consultantName, createBooking, creditSummary, doctorCases, ensureCredits, getConsultant, getConsultationRules, listBookings, listConsultants } from '@/lib/consultations/server'
import { notifyBookingChange } from '@/lib/consultations/notify'

async function portalDoctor() {
  const { session, error } = await requirePortalUser()
  if (error) return { error }
  const userId = parseInt(session!.user.id, 10)
  const doctorId = await getOrderOwnerId(userId, session!.user.role)
  if (!doctorId) return { error: badRequest('Clinic staff is not linked to a doctor', 403) }
  return { userId, doctorId }
}

/** Page data: consultants, the doctor's credits and bookings, and cases to link. `?summary=1` returns credits only. */
export async function GET(request: Request) {
  const who = await portalDoctor()
  if ('error' in who) return who.error
  const rules = await getConsultationRules()
  await ensureCredits([who.doctorId], new Date(), rules)
  const credits = await creditSummary(who.doctorId, rules)
  if (new URL(request.url).searchParams.get('summary') === '1') return NextResponse.json({ credits })

  const [consultantRows, bookings, cases] = await Promise.all([
    listConsultants({ activeOnly: true }),
    listBookings({ doctorIds: [who.doctorId] }),
    doctorCases(who.doctorId),
  ])
  return NextResponse.json({
    credits,
    rules: { minLeadHours: rules.minLeadHours, maxDaysAhead: rules.maxDaysAhead, refundCutoffHours: rules.refundCutoffHours, rescheduleCutoffHours: rules.rescheduleCutoffHours, maxReschedules: rules.maxReschedules },
    topics: CONSULTATION_TOPICS,
    consultants: consultantRows.map((row) => ({ id: row.id, name: consultantName(row), title: row.displayTitle, bio: row.bio, slotMinutes: row.slotMinutes, timezone: row.timezone })),
    // Doctors never see internal notes beyond their own; cancelled bookings stay listed for history.
    bookings: bookings.map((booking) => {
      const { doctorEmail: _email, doctorUsername: _username, consultantAccountId: _account, ...rest } = bookingJson(booking)
      return rest
    }),
    cases,
  })
}

export async function POST(request: Request) {
  const who = await portalDoctor()
  if ('error' in who) return who.error
  const body = await readBody(request)
  if (body instanceof NextResponse) return body

  const consultantId = Number(body.consultantId)
  const consultant = Number.isSafeInteger(consultantId) ? await getConsultant(consultantId) : null
  if (!consultant || !consultant.isActive) return badRequest('Choose a consultant.')
  const startsAt = parseInstant(body.startsAt)
  if (!startsAt) return badRequest('Choose a time slot.')
  if (!isConsultationTopic(body.topic)) return badRequest('Choose a topic.')
  const notes = optionalText(body.notes, 4000) ?? null
  const attachmentUrls = parseAttachmentUrls(body.attachmentUrls)
  if (!attachmentUrls) return badRequest('Attachments are not valid.')
  const doctorTimezone = isValidTimeZone(body.timezone) ? body.timezone : null

  let caseId: number | null = null
  if (body.caseId !== undefined && body.caseId !== null && body.caseId !== '') {
    caseId = Number(body.caseId)
    const [ownCase] = Number.isSafeInteger(caseId)
      ? await getDb().select({ id: idesignCases.id }).from(idesignCases).where(and(eq(idesignCases.id, caseId), eq(idesignCases.doctorAccountId, who.doctorId))).limit(1)
      : []
    if (!ownCase) return badRequest('That case is not one of yours.')
  }

  const rules = await getConsultationRules()
  await ensureCredits([who.doctorId], new Date(), rules)
  const result = await createBooking({ consultant, doctorId: who.doctorId, bookedById: who.userId, caseId, topic: body.topic, notes, attachmentUrls, startsAt, doctorTimezone, rules })
  if (!result.ok) return badRequest(result.error, result.status)
  await notifyBookingChange('booked', result.id)
  return NextResponse.json({ id: result.id }, { status: 201 })
}
