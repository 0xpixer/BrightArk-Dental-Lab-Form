import { NextResponse } from 'next/server'
import { requirePortalUser } from '@/lib/admin/session'
import { badRequest, parseInstant } from '@/lib/consultations/api'
import { computeSlots, getConsultant, getConsultationRules } from '@/lib/consultations/server'

const MAX_RANGE_MS = 45 * 24 * 3600_000

/** Open slots for one consultant between ?from and ?to (ISO instants). */
export async function GET(request: Request) {
  const { error } = await requirePortalUser()
  if (error) return error
  const params = new URL(request.url).searchParams
  const consultant = await getConsultant(Number(params.get('consultantId')))
  if (!consultant || !consultant.isActive) return badRequest('Consultant not found.', 404)
  const from = parseInstant(params.get('from'))
  const to = parseInstant(params.get('to'))
  if (!from || !to || to <= from || to.getTime() - from.getTime() > MAX_RANGE_MS) return badRequest('Choose a valid date range.')
  const excludeBookingId = Number(params.get('excludeBookingId')) || undefined
  const slots = await computeSlots(consultant, from, to, await getConsultationRules(), { excludeBookingId })
  return NextResponse.json({ slots: slots.map((slot) => ({ startsAt: slot.startsAt.toISOString(), endsAt: slot.endsAt.toISOString() })) })
}
