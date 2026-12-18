import { NextResponse } from 'next/server'
import { requirePortalUser } from '@/lib/admin/session'
import { getOrderOwnerId } from '@/lib/portal/access'
import { badRequest, optionalText, parseInstant, readBody, routeId } from '@/lib/consultations/api'
import { doctorCancelError, doctorCancelRefunds, doctorRescheduleError } from '@/lib/consultations/rules'
import { cancelBooking, getBooking, getConsultant, getConsultationRules, rescheduleBooking } from '@/lib/consultations/server'
import { notifyBookingChange } from '@/lib/consultations/notify'

/** A doctor cancels or reschedules one of their own consultations: { action: 'cancel' | 'reschedule', startsAt? }. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requirePortalUser()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Consultation not found.', 404)
  const userId = parseInt(session!.user.id, 10)
  const doctorId = await getOrderOwnerId(userId, session!.user.role)
  const booking = await getBooking(id)
  if (!booking || !doctorId || booking.doctorAccountId !== doctorId) return badRequest('Consultation not found.', 404)
  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  const rules = await getConsultationRules()
  const now = new Date()

  if (body.action === 'cancel') {
    const blocked = doctorCancelError(booking, now)
    if (blocked) return badRequest(blocked, 409)
    const refund = doctorCancelRefunds(booking, now, rules)
    const result = await cancelBooking(id, userId, refund, optionalText(body.reason, 500) ?? null)
    if (!result.cancelled) return badRequest('This consultation can no longer be cancelled.', 409)
    await notifyBookingChange('cancelled', id, { refunded: result.refunded })
    return NextResponse.json({ ok: true, refunded: result.refunded })
  }

  if (body.action === 'reschedule') {
    const blocked = doctorRescheduleError(booking, now, rules)
    if (blocked) return badRequest(blocked, 409)
    const startsAt = parseInstant(body.startsAt)
    if (!startsAt) return badRequest('Choose a new time slot.')
    const consultant = await getConsultant(booking.consultantId)
    if (!consultant) return badRequest('Consultant not found.', 404)
    const result = await rescheduleBooking(booking, consultant, startsAt, rules, { countAsDoctorReschedule: true })
    if (!result.ok) return badRequest(result.error, result.status)
    await notifyBookingChange('rescheduled', id, { previousStartsAt: booking.startsAt })
    return NextResponse.json({ ok: true })
  }

  return badRequest('Unknown action.')
}
