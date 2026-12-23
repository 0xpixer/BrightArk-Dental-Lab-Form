import { eq } from 'drizzle-orm'
import { NextResponse } from 'next/server'
import { getDb } from '@/lib/db/client'
import { salesAssetEntries } from '@/lib/db/schema'
import { badRequest, readJson, requireSalesAssetsManager, routeId } from '@/lib/salesAssets/api'
import { entryToInput, parseEntryInput, publishStamps, quickEntryChange, replacedFiles } from '@/lib/salesAssets/salesAssets'
import { loadSalesAssetEntry, validPlacement } from '@/lib/salesAssets/server'
import { deleteSalesAssetFiles } from '@/lib/salesAssets/storage'

/** Full save from the editor, or a one-click { status } / { expired } / { important } change from the list. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid entry.')
  const body = await readJson(request)
  if (body instanceof NextResponse) return body
  const previous = await loadSalesAssetEntry(id)
  if (!previous) return badRequest('Entry not found.', 404)

  const quick = quickEntryChange(body)
  const parsed = parseEntryInput(quick ? { ...entryToInput(previous), ...quick } : body)
  if (!parsed.ok) return badRequest(parsed.error)
  const { values, markNew } = parsed
  if (!quick && !(await validPlacement(values.sectionId, values.groupId))) return badRequest('Choose a section and group that exist.')

  const [entry] = await getDb().update(salesAssetEntries)
    .set({ ...values, ...publishStamps(previous, values.status, markNew), updatedBy: Number(session!.user.id), updatedAt: new Date() })
    .where(eq(salesAssetEntries.id, id)).returning()
  if (!entry) return badRequest('Entry not found.', 404)
  await deleteSalesAssetFiles(replacedFiles(previous, entry))
  return NextResponse.json({ entry: { id: entry.id } })
}

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { error } = await requireSalesAssetsManager()
  if (error) return error
  const id = routeId(params.id)
  if (!id) return badRequest('Invalid entry.')
  const [deleted] = await getDb().delete(salesAssetEntries).where(eq(salesAssetEntries.id, id)).returning()
  if (!deleted) return badRequest('Entry not found.', 404)
  await deleteSalesAssetFiles([deleted.file, deleted.secondaryFile])
  return NextResponse.json({ success: true })
}
