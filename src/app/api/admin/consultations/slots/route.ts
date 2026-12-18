import { NextResponse } from 'next/server'
import { badRequest, parseInstant } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { canManageConsultant, computeSlots, getConsultant, getConsultationRules } from '@/lib/consultations/server'

/** Free slots for staff rescheduling: any open future slot, without the doctor-side lead time and horizon. */
export async function GET(request: Request) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const params = new URL(request.url).searchParams
  const consultant = await getConsultant(Number(params.get('consultantId')))
  if (!consultant || !canManageConsultant(who.access, consultant.id)) return badRequest('Consultant not found.', 404)
  const from = parseInstant(params.get('from'))
  const to = parseInstant(params.get('to'))
  if (!from || !to || to <= from || to.getTime() - from.getTime() > 100 * 24 * 3600_000) return badRequest('Choose a valid date range.')
  const excludeBookingId = Number(params.get('excludeBookingId')) || undefined
  const slots = await computeSlots(consultant, from, to, await getConsultationRules(), { excludeBookingId, ignoreLimits: true })
  return NextResponse.json({ slots: slots.map((slot) => ({ startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() })) })
}
