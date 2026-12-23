import { and, eq, inArray, type SQL } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { z } from 'zod'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries, salesAssetGroups, salesAssetSections } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager } from '@/lib/salesAssets/api'

const schema = z.object({
  type: z.enum(['section', 'group', 'entry']),
  /** Sections: none. Groups and entries: the section whose items are reordered (all ids must be in it). */
  sectionId: z.coerce.number().int().positive().optional(),
  ids: z.array(z.coerce.number().int().positive()).min(1).max(500),
})

/** Sets position = index for the ids given, in order. */
export async function POST(request: Request) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = schema.safeParse(body)
  if (!parsed.success) return badRequest('Invalid order.')
  const { type, sectionId, ids } = parsed.data
  if (new Set(ids).size !== ids.length) return badRequest('Invalid order.')
  if (type !== 'section' && !sectionId) return badRequest('Invalid order.')

  const table = type === 'section' ? salesAssetSections : type === 'group' ? salesAssetGroups : salesAssetEntries
  const scope = (id: number): SQL | undefined => type === 'section'
    ? eq(salesAssetSections.id, id)
    : and(eq(type === 'group' ? salesAssetGroups.id : salesAssetEntries.id, id), eq(type === 'group' ? salesAssetGroups.sectionId : salesAssetEntries.sectionId, sectionId!))
  const db = getDb()
  const idColumn = type === 'section' ? salesAssetSections.id : type === 'group' ? salesAssetGroups.id : salesAssetEntries.id
  const sectionColumn = type === 'group' ? salesAssetGroups.sectionId : type === 'entry' ? salesAssetEntries.sectionId : null
  const found = await db.select({ id: idColumn }).from(table).where(and(inArray(idColumn, ids), sectionColumn ? eq(sectionColumn, sectionId!) : undefined))
  if (found.length !== ids.length) return badRequest('Some items were not found. Refresh and try again.', 409)
  for (const [position, id] of ids.entries()) await db.update(table).set({ position }).where(scope(id))
  return NextResponse.json({ success: true })
}
