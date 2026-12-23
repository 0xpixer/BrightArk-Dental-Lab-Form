import { SalesAssetsLibrary } from '@/components/salesAssets/SalesAssetsLibrary'
import { requireSalesAssetsReader } from '@/lib/salesAssets/guard'
import { canManageSalesAssets } from '@/lib/salesAssets/salesAssets'
import { loadSalesAssetsLibrary } from '@/lib/salesAssets/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Sales Assets | BrightArk Order Portal' }

export default async function SalesAssetsPage() {
  const session = await requireSalesAssetsReader()
  const library = await loadSalesAssetsLibrary(session.user.role)
  return <SalesAssetsLibrary library={library} canManage={canManageSalesAssets(session.user.role)} />
}
