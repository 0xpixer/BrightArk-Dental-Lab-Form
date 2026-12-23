import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries, salesAssetGroups } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager, routeId } from '@/lib/salesAssets/api'
import { groupUpdateSchema } from '@/lib/salesAssets/salesAssets'
import { deleteSalesAssetFiles } from '@/lib/salesAssets/storage'

/** Edits the title, emoji and colour. A group stays in its section. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid group.')
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = groupUpdateSchema.safeParse(body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid group.')
  const [group] = await getDb().update(salesAssetGroups).set({ ...parsed.data, updatedAt: new Date() }).where(eq(salesAssetGroups.id, id)).returning()
  if (!group) return badRequest('Group not found.', 404)
  return NextResponse.json({ group })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid group.')
  const db = getDb()
  const files = await db.select({ file: salesAssetEntries.file, secondaryFile: salesAssetEntries.secondaryFile }).from(salesAssetEntries).where(eq(salesAssetEntries.groupId, id))
  const [deleted] = await db.delete(salesAssetGroups).where(eq(salesAssetGroups.id, id)).returning({ id: salesAssetGroups.id })
  if (!deleted) return badRequest('Group not found.', 404)
  await deleteSalesAssetFiles(files.flatMap((row) => [row.file, row.secondaryFile]))
  return NextResponse.json({ success: true })
}
