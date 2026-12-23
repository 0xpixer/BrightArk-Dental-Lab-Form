import { notFound } from 'next/navigation'
import { SalesAssetEntryEditor } from '@/components/salesAssets/SalesAssetEntryEditor'
import { requireSalesAssetsEditor } from '@/lib/salesAssets/guard'
import { entryToInput } from '@/lib/salesAssets/salesAssets'
import { loadSalesAssetEntry, loadSalesAssetsLibrary } from '@/lib/salesAssets/server'
import { salesAssetUploadAccess } from '@/lib/salesAssets/storage'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Edit Sales Asset | BrightArk Order Portal' }

export default async function EditSalesAssetEntryPage({ params }: { params: { id: string } }) {
  const session = await requireSalesAssetsEditor()
  const id = Number(params.id)
  const entry = Number.isInteger(id) && id > 0 ? await loadSalesAssetEntry(id) : null
  if (!entry) notFound()
  const { sections, groups } = await loadSalesAssetsLibrary(session.user.role)
  return <SalesAssetEntryEditor key={entry.id} entry={{ id: entry.id, ...entryToInput(entry) }} library={{ sections, groups }} defaultSectionId={entry.sectionId} defaultGroupId={entry.groupId} uploadAccess={salesAssetUploadAccess()} />
}
