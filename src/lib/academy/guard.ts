import { redirect } from 'next/navigation'
import { auth } from '@/auth'
import { canManageAcademy } from './academy'

/** Server pages under /admin/academy/manage: admins and superadmins only. */
export async function requireAcademyManager() {
  const session = await auth()
  if (!session?.user || !canManageAcademy(session.user.role)) redirect('/admin/academy')
  return session
}
