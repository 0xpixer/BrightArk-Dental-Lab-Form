import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { consultantExceptions } from '@/lib/db/schema'
import { badRequest, optionalText, readBody } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { addDaysToDateString, parseTimeOfDay, zonedTimeToUtc } from '@/lib/consultations/time'
import { canManageConsultant, getConsultant, listBookings } from '@/lib/consultations/server'

/**
 * Adds a one-day change: kind 'blocked' (whole day when no times) or 'extra' hours.
 * With dateTo (inclusive), blocks every whole day from date to dateTo, e.g. a holiday.
 */
export async function POST(request: Request) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  const consultant = await getConsultant(Number(body.consultantId))
  if (!consultant || !canManageConsultant(who.access, consultant.id)) return badRequest('Consultant not found.', 404)
  const date = typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : null
  if (!date) return badRequest('Choose a date.')
  if (body.kind !== 'blocked' && body.kind !== 'extra') return badRequest('Choose whether to block or add time.')
  const wholeDay = body.startTime == null && body.endTime == null
  const start = wholeDay ? 0 : parseTimeOfDay(body.startTime as string)
  const end = wholeDay ? 24 * 60 : parseTimeOfDay(body.endTime as string)
  if (start === null || end === null || end <= start) return badRequest('Choose a start time before the end time.')
  if (body.kind === 'extra' && wholeDay) return badRequest('Choose the hours to add.')
  const dateTo = typeof body.dateTo === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.dateTo) ? body.dateTo : date
  if (dateTo < date) return badRequest('The end date must be on or after the start date.')
  if (dateTo !== date && (body.kind !== 'blocked' || !wholeDay)) return badRequest('Date ranges can only exclude whole days.')
  const dates: string[] = []
  for (let day = date; day <= dateTo; day = addDaysToDateString(day, 1)) {
    dates.push(day)
    if (dates.length > 62) return badRequest('Exclude at most 62 days at a time.')
  }

  if (body.kind === 'blocked') {
    const from = zonedTimeToUtc(date, start, consultant.timezone)
    const to = zonedTimeToUtc(wholeDay ? addDaysToDateString(dateTo, 1) : date, wholeDay ? 0 : end, consultant.timezone)
    const clashing = await listBookings({ consultantId: consultant.id, from, to, statuses: ['confirmed'] })
    if (clashing.length) return badRequest(`${clashing.length} booked consultation${clashing.length === 1 ? ' is' : 's are'} in that time. Reschedule or cancel ${clashing.length === 1 ? 'it' : 'them'} first.`, 409)
  }

  const rows = await getDb().insert(consultantExceptions).values(dates.map((day) => ({
    consultantId: consultant.id,
    date: day,
    startTime: wholeDay ? null : body.startTime as string,
    endTime: wholeDay ? null : body.endTime as string,
    kind: body.kind as string,
    note: optionalText(body.note, 300) ?? null,
    createdBy: who.userId,
  }))).returning({ id: consultantExceptions.id })
  return NextResponse.json({ ids: rows.map((row) => row.id), id: rows[0]?.id }, { status: 201 })
}
