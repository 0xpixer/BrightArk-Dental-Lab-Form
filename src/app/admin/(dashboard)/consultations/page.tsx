import { auth } from '@/auth'
import { redirect } from 'next/navigation'
import { ConsultationsAdmin } from '@/components/consultations/ConsultationsAdmin'
import { getConsultationAccess } from '@/lib/consultations/server'

export default async function AdminConsultationsPage() {
  const session = await auth()
  if (!session?.user) redirect('/admin/login')
  const access = await getConsultationAccess(Number(session.user.id), session.user.role)
  if (!access) redirect('/admin/overview')
  return <ConsultationsAdmin role={session.user.role} />
}
