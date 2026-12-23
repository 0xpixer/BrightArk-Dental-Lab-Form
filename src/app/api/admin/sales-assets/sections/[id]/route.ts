import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries, salesAssetSections } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager, routeId } from '@/lib/salesAssets/api'
import { sectionInputSchema } from '@/lib/salesAssets/salesAssets'
import { deleteSalesAssetFiles } from '@/lib/salesAssets/storage'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid section.')
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const parsed = sectionInputSchema.safeParse(body)
  if (!parsed.success) return badRequest(parsed.error.issues[0]?.message ?? 'Invalid section.')
  const [section] = await getDb().update(salesAssetSections).set({ ...parsed.data, updatedAt: new Date() }).where(eq(salesAssetSections.id, id)).returning()
  if (!section) return badRequest('Section not found.', 404)
  return NextResponse.json({ section })
}

/** Deletes the section with its groups and entries (cascade), then their files. */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid section.')
  const db = getDb()
  const files = await db.select({ file: salesAssetEntries.file, secondaryFile: salesAssetEntries.secondaryFile }).from(salesAssetEntries).where(eq(salesAssetEntries.sectionId, id))
  const [deleted] = await db.delete(salesAssetSections).where(eq(salesAssetSections.id, id)).returning({ id: salesAssetSections.id })
  if (!deleted) return badRequest('Section not found.', 404)
  await deleteSalesAssetFiles(files.flatMap((row) => [row.file, row.secondaryFile]))
  return NextResponse.json({ success: true })
}
