import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { crmDoctors, crmWeeklyUpdates } from '@/lib/db/schema'
import { crmWeeklySchema } from '@/lib/crm/crm'
import { isCrmWeekStart } from '@/lib/crm/weeks'
import { firstIssue, listCrmWeeklyUpdates, requireCrmRecord } from '@/lib/crm/server'

export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const record = await requireCrmRecord(params)
  if (record.error) return record.error
  return NextResponse.json({ updates: await listCrmWeeklyUpdates(record.id) })
}

/** Saves the update of one week (one per doctor per week; saving again replaces it). */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const record = await requireCrmRecord(params)
  if (record.error) return record.error
  const parsed = crmWeeklySchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 })
  const db = getDb()
  const now = new Date()
  const { weekStart, body } = parsed.data
  await db.insert(crmWeeklyUpdates).values({ crmDoctorId: record.id, weekStart, body, authorId: record.access.userId })
    .onConflictDoUpdate({ target: [crmWeeklyUpdates.crmDoctorId, crmWeeklyUpdates.weekStart], set: { body, authorId: record.access.userId, updatedAt: now } })
  await db.update(crmDoctors).set({ updatedAt: now }).where(eq(crmDoctors.id, record.id))
  return NextResponse.json({ updates: await listCrmWeeklyUpdates(record.id) })
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const record = await requireCrmRecord(params)
  if (record.error) return record.error
  const weekStart = new URL(request.url).searchParams.get('week') ?? ''
  if (!isCrmWeekStart(weekStart)) return NextResponse.json({ error: 'Choose a valid week' }, { status: 400 })
  await getDb().delete(crmWeeklyUpdates).where(and(eq(crmWeeklyUpdates.crmDoctorId, record.id), eq(crmWeeklyUpdates.weekStart, weekStart)))
  return NextResponse.json({ updates: await listCrmWeeklyUpdates(record.id) })
}
