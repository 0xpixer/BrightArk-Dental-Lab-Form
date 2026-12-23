import { NextResponse } from 'next/server'
import { requireSession } from '@/lib/admin/session'
import { canManageSalesAssets } from './salesAssets'

export { readJson, routeId } from '@/lib/academy/api'

/** Write access to Sales Assets: admins and superadmins. */
export async function requireSalesAssetsManager() {
  const result = await requireSession()
  if (result.error) return result
  if (!canManageSalesAssets(result.session!.user.role)) return { session: null, error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  return result
}

export function badRequest(error: string, status = 400) {
  return NextResponse.json({ error }, { status })
}
