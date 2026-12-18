import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { consultants, consultantWeeklySlots } from '@/lib/db/schema'
import { badRequest, optionalText, parseUrl, readBody } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { parseTimeOfDay } from '@/lib/consultations/time'
import { canManageConsultant, getConsultant } from '@/lib/consultations/server'

/** Replaces a consultant's weekly hours and, when sent, their default meeting link, title and bio. */
export async function PUT(request: Request) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  const consultant = await getConsultant(Number(body.consultantId))
  if (!consultant || !canManageConsultant(who.access, consultant.id)) return badRequest('Consultant not found.', 404)

  let weekly: Array<{ weekday: number; startTime: string; endTime: string }> | null = null
  if (body.weekly !== undefined) {
    if (!Array.isArray(body.weekly) || body.weekly.length > 100) return badRequest('Weekly hours are not valid.')
    weekly = []
    for (const item of body.weekly as Array<Record<string, unknown>>) {
      const weekday = Number(item?.weekday)
      const start = parseTimeOfDay(item?.startTime as string)
      const end = parseTimeOfDay(item?.endTime as string)
      if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6 || start === null || end === null || end <= start) return badRequest('Each weekly range needs a day and a start before its end.')
      weekly.push({ weekday, startTime: item.startTime as string, endTime: item.endTime as string })
    }
  }
  const defaultMeetingUrl = body.defaultMeetingUrl === undefined ? undefined : parseUrl(body.defaultMeetingUrl)
  if (body.defaultMeetingUrl !== undefined && defaultMeetingUrl === undefined) return badRequest('Enter a valid default meeting link (https://…).')
  const displayTitle = optionalText(body.displayTitle, 120)
  const bio = optionalText(body.bio, 2000)

  const db = getDb()
  const settings = {
    ...(defaultMeetingUrl !== undefined ? { defaultMeetingUrl } : {}),
    ...(displayTitle !== undefined ? { displayTitle } : {}),
    ...(bio !== undefined ? { bio } : {}),
  }
  await db.batch([
    db.update(consultants).set({ ...settings, updatedAt: new Date() }).where(eq(consultants.id, consultant.id)),
    ...(weekly ? [db.delete(consultantWeeklySlots).where(eq(consultantWeeklySlots.consultantId, consultant.id))] : []),
    ...(weekly?.length ? [db.insert(consultantWeeklySlots).values(weekly.map((item) => ({ ...item, consultantId: consultant.id })))] : []),
  ])
  return NextResponse.json({ ok: true })
}
