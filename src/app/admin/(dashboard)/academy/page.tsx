import { auth } from '@/auth'
import { AcademyHome } from '@/components/academy/AcademyHome'
import { canManageAcademy } from '@/lib/academy/academy'
import { loadAcademyHome } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Academy | BrightArk Order Portal' }

export default async function AdminAcademyPage() {
  const session = await auth()
  const canManage = canManageAcademy(session?.user.role)
  const { articles, events } = await loadAcademyHome(canManage)
  return <AcademyHome basePath="/admin/academy" articles={articles} events={events} manageHref={canManage ? '/admin/academy/manage' : undefined} />
}
