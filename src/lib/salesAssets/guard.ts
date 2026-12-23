import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { canManageSalesAssets, canViewSalesAssets } from './salesAssets'

/** Server pages under /admin/sales-assets: admins and sales. Everyone else goes back to their overview. */
export async function requireSalesAssetsReader() {
  const session = await auth()
  if (!session?.user) redirect('/admin/login')
  if (!canViewSalesAssets(session.user.role)) redirect('/admin/overview')
  return session
}

/** The entry editor: admins and superadmins only. */
export async function requireSalesAssetsEditor() {
  const session = await requireSalesAssetsReader()
  if (!canManageSalesAssets(session.user.role)) redirect('/admin/sales-assets')
  return session
}
