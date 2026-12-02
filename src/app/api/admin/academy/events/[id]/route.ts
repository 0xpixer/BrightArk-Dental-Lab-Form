import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { parseEventInput } from '@/lib/academy/academy'
import { readJson, routeId, statusOnly } from '@/lib/academy/api'
import { getDb } from '@/lib/db/client'
import { academyEvents } from '@/lib/db/schema'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireAdmin()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const status = statusOnly(body)
  let values: Partial<typeof academyEvents.$inferInsert>
  if (status) values = { status }
  else {
    const parsed = parseEventInput(body)
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
    values = parsed.values
  }
  const [event] = await getDb().update(academyEvents)
    .set({ ...values, updatedBy: Number(session!.user.id), updatedAt: new Date() })
    .where(eq(academyEvents.id, id)).returning()
  if (!event) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  return NextResponse.json({ event })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireAdmin()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return NextResponse.json({ error: 'Invalid event.' }, { status: 400 })
  const [deleted] = await getDb().delete(academyEvents).where(eq(academyEvents.id, id)).returning({ id: academyEvents.id })
  if (!deleted) return NextResponse.json({ error: 'Event not found.' }, { status: 404 })
  return NextResponse.json({ success: true })
}
