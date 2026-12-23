import { eq, sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetGroups, salesAssetSections } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager } from '@/lib/salesAssets/api'
import { groupInputSchema } from '@/lib/salesAssets/salesAssets'

export async function POST(request: Request) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = groupInputSchema.safeParse(body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid group.')
  const db = getDb()
  const [section] = await db.select({ id: salesAssetSections.id }).from(salesAssetSections).where(eq(salesAssetSections.id, parsed.data.sectionId)).limit(1)
  if (!section) return badRequest('Section not found.', 404)
  const [group] = await db.insert(salesAssetGroups).values({
    ...parsed.data,
    position: sql`(SELECT coalesce(max(position), -1) + 1 FROM sales_asset_groups WHERE section_id = ${parsed.data.sectionId})`,
  }).returning()
  return NextResponse.json({ group }, { status: 201 })
}
