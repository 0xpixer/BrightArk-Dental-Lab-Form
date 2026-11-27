import { SubmissionsTable } from '@/components/admin/SubmissionsTable'
import { auth } from '@/auth'
import { normalizeOrderStatusFilters } from '@/lib/orderStatus'
import { isDesignerRole } from '@/lib/admin/roles'
import { parseLabListFilters } from '@/lib/overview/links'
import { redirect } from 'next/navigation'

export default async function SubmissionsPage({ searchParams }: { searchParams?: Record<string, string | string[] | undefined> }) {
  const session = await auth()
  const role = session?.user.role
  if (isDesignerRole(role)) redirect('/admin/idesign/orders')
  // Overview links open this list with a date range and doctor / sales / country filters.
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams ?? {})) for (const item of Array.isArray(value) ? value : value ? [value] : []) params.append(key, item)
  return <SubmissionsTable canUpdateStatus={role === 'admin' || role === 'superadmin'} canEditNotes={role === 'admin' || role === 'superadmin'} canDelete={role === 'superadmin'} initialStatuses={normalizeOrderStatusFilters(searchParams?.status)} initialFilters={parseLabListFilters(params)} />
}
