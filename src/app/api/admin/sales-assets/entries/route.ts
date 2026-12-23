import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager } from '@/lib/salesAssets/api'
import { parseEntryInput, publishStamps } from '@/lib/salesAssets/salesAssets'
import { validPlacement } from '@/lib/salesAssets/server'

export async function POST(request: Request) {
  const { session, error } = await requireSalesAssetsManager()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = parseEntryInput(body)
  if (!parsed.ok) return badRequest(parsed.error)
  const { values, markNew } = parsed
  if (!(await validPlacement(values.sectionId, values.groupId))) return badRequest('Choose a section and group that exist.')
  const userId = Number(session!.user.id)
  const [entry] = await getDb().insert(salesAssetEntries).values({
    ...values,
    ...publishStamps(null, values.status, markNew),
    position: sql`(SELECT coalesce(max(position), -1) + 1 FROM sales_asset_entries WHERE section_id = ${values.sectionId})`,
    createdBy: userId,
    updatedBy: userId,
  }).returning({ id: salesAssetEntries.id })
  return NextResponse.json({ entry }, { status: 201 })
}
