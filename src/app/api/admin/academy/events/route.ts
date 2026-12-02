import { NextResponse } from 'next/server'
import { requireAdmin } from '@/lib/admin/session'
import { parseEventInput } from '@/lib/academy/academy'
import { readJson } from '@/lib/academy/api'
import { getDb } from '@/lib/db/client'
import { academyEvents } from '@/lib/db/schema'

export async function POST(request: Request) {
  const { session, error } = await requireAdmin()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = parseEventInput(body)
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 })
  const [event] = await getDb().insert(academyEvents).values({ ...parsed.values, updatedBy: Number(session!.user.id) }).returning()
  return NextResponse.json({ event }, { status: 201 })
}
