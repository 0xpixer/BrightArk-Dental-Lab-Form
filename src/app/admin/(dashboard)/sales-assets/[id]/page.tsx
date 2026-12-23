import { notFound } from 'next/navigation'
import { SalesAssetDocumentView } from '@/components/salesAssets/SalesAssetDocumentView'
import { requireSalesAssetsReader } from '@/lib/salesAssets/guard'
import { loadSalesAssetDocument } from '@/lib/salesAssets/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Sales Assets | BrightArk Order Portal' }

export default async function SalesAssetDocumentPage({ params }: { params: { id: string } }) {
  const session = await requireSalesAssetsReader()
  const id = Number(params.id)
  const document = Number.isInteger(id) && id > 0 ? await loadSalesAssetDocument(id, session.user.role) : null
  if (!document || document.view.kind !== 'doc') notFound()
  return <SalesAssetDocumentView {...document} />
}
