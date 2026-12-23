import { sql } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetSections } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager } from '@/lib/salesAssets/api'
import { sectionInputSchema } from '@/lib/salesAssets/salesAssets'

export async function POST(request: Request) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = sectionInputSchema.safeParse(body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid section.')
  const [section] = await getDb().insert(salesAssetSections).values({
    ...parsed.data,
    position: sql`(SELECT coalesce(max(position), -1) + 1 FROM sales_asset_sections)`,
  }).returning()
  return NextResponse.json({ section }, { status: 201 })
}
