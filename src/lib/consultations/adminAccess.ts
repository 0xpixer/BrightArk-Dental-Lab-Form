import { requireDashboardUser } from '@/lib/admin/session'
import { badRequest } from './api'
import { getConsultationAccess, type ConsultationAccess } from './server'

/** Signed-in dashboard user with consultation access (admins, consultants, sales). */
export async function requireConsultationUser(): Promise<{ error: Response } | { userId: number; role: string; access: ConsultationAccess }> {
  const { session, error } = await requireDashboardUser()
  if (error) return { error }
  const userId = parseInt(session!.user.id, 10)
  const access = await getConsultationAccess(userId, session!.user.role)
  if (!access) return { error: badRequest('Forbidden', 403) }
  return { userId, role: session!.user.role, access }
}
