import Link from 'next/link'
import { SalesAssetEntryEditor } from '@/components/salesAssets/SalesAssetEntryEditor'
import { requireSalesAssetsEditor } from '@/lib/salesAssets/guard'
import { loadSalesAssetsLibrary } from '@/lib/salesAssets/server'
import { salesAssetUploadAccess } from '@/lib/salesAssets/storage'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'New Sales Asset | BrightArk Order Portal' }

export default async function NewSalesAssetEntryPage({ searchParams }: { searchParams: { section?: string; group?: string } }) {
  const session = await requireSalesAssetsEditor()
  const { sections, groups } = await loadSalesAssetsLibrary(session.user.role)
  if (sections.length === 0) return <p className="mx-auto max-w-4xl text-sm text-text-muted">Add a section first on the <Link href="/admin/sales-assets" className="font-semibold text-text underline">Sales Assets</Link> page.</p>
  const section = sections.find((item) => item.id === Number(searchParams.section)) ?? sections[0]
  const group = groups.find((item) => item.id === Number(searchParams.group) && item.sectionId === section.id)
  return <SalesAssetEntryEditor entry={null} library={{ sections, groups }} defaultSectionId={section.id} defaultGroupId={group?.id ?? null} uploadAccess={salesAssetUploadAccess()} />
}
