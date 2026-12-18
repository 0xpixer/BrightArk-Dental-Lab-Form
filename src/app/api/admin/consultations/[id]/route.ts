import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { consultationBookings } from '@/lib/db/schema'
import { badRequest, optionalText, parseInstant, parseUrl, readBody, routeId } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { cancelBooking, canManageConsultant, getBooking, getConsultant, getConsultationRules, rescheduleBooking } from '@/lib/consultations/server'
import { notifyBookingChange } from '@/lib/consultations/notify'

/**
 * Staff actions on a booking: cancel (credit always returned), complete, no_show,
 * meeting_url (this booking's link; empty uses the default) and reschedule.
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const id = routeId(params.id)
  const booking = id ? await getBooking(id) : null
  if (!booking || !id) return badRequest('Consultation not found.', 404)
  if (!canManageConsultant(who.access, booking.consultantId)) return badRequest('You can only view this consultation.', 403)
  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  const db = getDb()

  switch (body.action) {
    case 'cancel': {
      const result = await cancelBooking(id, who.userId, true, optionalText(body.reason, 500) ?? null)
      if (!result.cancelled) return badRequest('Only upcoming consultations can be cancelled.', 409)
      await notifyBookingChange('cancelled', id, { refunded: result.refunded })
      return NextResponse.json({ ok: true })
    }
    case 'complete':
    case 'no_show': {
      if (!['confirmed', 'completed', 'no_show'].includes(booking.status)) return badRequest('A cancelled consultation cannot be marked.', 409)
      if (booking.startsAt > new Date()) return badRequest('Mark the consultation after it has started.', 409)
      await db.update(consultationBookings).set({ status: body.action === 'complete' ? 'completed' : 'no_show', updatedAt: new Date() }).where(eq(consultationBookings.id, id))
      return NextResponse.json({ ok: true })
    }
    case 'meeting_url': {
      const meetingUrl = parseUrl(body.meetingUrl)
      if (meetingUrl === undefined) return badRequest('Enter a valid meeting link (https://…).')
      await db.update(consultationBookings).set({ meetingUrl, updatedAt: new Date() }).where(eq(consultationBookings.id, id))
      return NextResponse.json({ ok: true })
    }
    case 'reschedule': {
      const startsAt = parseInstant(body.startsAt)
      if (!startsAt) return badRequest('Choose a new time slot.')
      const consultant = await getConsultant(booking.consultantId)
      if (!consultant) return badRequest('Consultant not found.', 404)
      const result = await rescheduleBooking(booking, consultant, startsAt, await getConsultationRules(), { countAsDoctorReschedule: false, ignoreLimits: true })
      if (!result.ok) return badRequest(result.error, result.status)
      await notifyBookingChange('rescheduled', id, { previousStartsAt: booking.startsAt })
      return NextResponse.json({ ok: true })
    }
    default:
      return badRequest('Unknown action.')
  }
}
