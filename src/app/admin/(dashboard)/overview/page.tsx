import { auth } from '@/auth'
import { AdminOverview } from '@/components/overview/AdminOverview'
import { isDesignerRole, isSalesRole } from '@/lib/admin/roles'

export default async function AdminOverviewPage() {
  const session = await auth()
  const role = session?.user.role
  // Sales and Sales Directors get the same overview as admins, scoped to their own doctors and cases.
  return <AdminOverview viewer={isDesignerRole(role) ? 'designer' : isSalesRole(role) ? 'sales' : 'admin'} />
}
