import { NextResponse } from 'next/server'
import { getSalesDoctorIds } from '@/lib/sales/access'
import { badRequest, bookingJson, parseInstant } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { addDaysToDateString, dateInZone } from '@/lib/consultations/time'
import { canManageConsultant, consultantName, getConsultationRules, listBookings, listConsultants, loadAvailability } from '@/lib/consultations/server'

const MAX_RANGE_MS = 100 * 24 * 3600_000

/** Calendar data for one consultant between ?from and ?to: bookings plus weekly hours and exceptions. */
export async function GET(request: Request) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const params = new URL(request.url).searchParams
  const from = parseInstant(params.get('from'))
  const to = parseInstant(params.get('to'))
  if (!from || !to || to <= from || to.getTime() - from.getTime() > MAX_RANGE_MS) return badRequest('Choose a valid date range.')

  const all = await listConsultants({ activeOnly: !who.access.canManageAll })
  const visible = all.filter((row) => row.isActive || canManageConsultant(who.access, row.id))
  const requested = Number(params.get('consultantId'))
  const consultant = visible.find((row) => row.id === requested) ?? visible.find((row) => row.id === who.access.ownConsultantId) ?? visible[0] ?? null
  const canManage = consultant ? canManageConsultant(who.access, consultant.id) : false

  const doctorIds = who.access.salesReadOnly ? await getSalesDoctorIds(who.userId) : undefined
  const [bookings, availability, rules] = await Promise.all([
    consultant ? listBookings({ consultantId: consultant.id, doctorIds, from, to }) : [],
    consultant ? loadAvailability(consultant.id, addDaysToDateString(dateInZone(from, consultant.timezone), -1), addDaysToDateString(dateInZone(to, consultant.timezone), 1)) : { weekly: [], exceptions: [] },
    getConsultationRules(),
  ])

  return NextResponse.json({
    access: { canManage, canManageAll: who.access.canManageAll, readOnly: !canManage, salesView: who.access.salesReadOnly },
    rules: { minLeadHours: rules.minLeadHours, maxDaysAhead: rules.maxDaysAhead },
    consultants: visible.map((row) => ({ id: row.id, name: consultantName(row), isActive: row.isActive })),
    consultant: consultant ? {
      id: consultant.id,
      name: consultantName(consultant),
      timezone: consultant.timezone,
      slotMinutes: consultant.slotMinutes,
      displayTitle: consultant.displayTitle,
      bio: consultant.bio,
      isActive: consultant.isActive,
      defaultMeetingUrl: canManage || who.access.salesReadOnly ? consultant.defaultMeetingUrl : null,
    } : null,
    weekly: availability.weekly.map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime })),
    exceptions: availability.exceptions.map(({ id, date, startTime, endTime, kind, note }) => ({ id, date, startTime, endTime, kind, note })),
    bookings: bookings.map(bookingJson),
  })
}
