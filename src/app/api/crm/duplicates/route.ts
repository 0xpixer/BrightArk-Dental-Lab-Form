import { NextResponse } from 'next/server'
import { inArray } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '@/lib/db/client'
import { crmDoctors } from '@/lib/db/schema'
import { getCrmDuplicateGroups, requireCrmAccess } from '@/lib/crm/server'

/** Superadmin only: CRM records that look like the same doctor (same name). */
export async function GET() {
  const { access, error } = await requireCrmAccess()
  if (error) return error
  if (!access.all) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  return NextResponse.json({ groups: await getCrmDuplicateGroups(access) })
}

const notDuplicateSchema = z.object({ key: z.string().min(1).max(400), ids: z.array(z.number().int().positive()).min(2).max(50) })

/** "Not duplicates": remembers the name for these records so the group stops showing until a name changes. */
export async function POST(request: Request) {
  const { access, error } = await requireCrmAccess()
  if (error) return error
  if (!access.all) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
  const parsed = notDuplicateSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  // Recompute on the server so a stale dialog cannot mark records outside the current group.
  const group = (await getCrmDuplicateGroups(access)).find((candidate) => candidate.key === parsed.data.key)
  const ids = group ? group.rows.map((row) => row.id).filter((id) => parsed.data.ids.includes(id)) : []
  if (ids.length < 2) return NextResponse.json({ error: 'This group has changed. Refresh and try again.' }, { status: 409 })
  await getDb().update(crmDoctors).set({ duplicateOkKey: parsed.data.key }).where(inArray(crmDoctors.id, ids))
  return NextResponse.json({ success: true })
}
