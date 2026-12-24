import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { crmReorderSchema } from '@/lib/crm/crm'
import { reorderCrmQuery } from '@/lib/crm/queries'
import { firstIssue, getCrmDoctor, requireCrmAccess } from '@/lib/crm/server'

/** Drag-to-sort: places a record before / after another one in the shared order. */
export async function POST(request: Request) {
  const { access, error } = await requireCrmAccess()
  if (error) return error
  const parsed = crmReorderSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: firstIssue(parsed.error) }, { status: 400 })
  const { id, anchorId, place } = parsed.data
  const [record, anchor] = await Promise.all([getCrmDoctor(access, id), getCrmDoctor(access, anchorId)])
  if (!record || !anchor) return NextResponse.json({ error: 'Record not found' }, { status: 404 })
  await getDb().execute(reorderCrmQuery(id, anchorId, place))
  return NextResponse.json({ success: true })
}
