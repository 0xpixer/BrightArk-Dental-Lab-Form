import { auth } from '@/auth'
import { InstallAppPrompt } from '@/components/InstallAppPrompt'
import { AssistantWidget } from '@/components/assistant/AssistantWidget'
import { redirect } from 'next/navigation'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { BackToOverview } from '@/components/overview/BackToOverview'
import { isDashboardRole } from '@/lib/admin/roles'
import { getConsultantForAccount } from '@/lib/consultations/server'
import { getDb } from '@/lib/db/client'
import { adminUsers } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'

export default async function AdminDashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const session = await auth()
  if (!session?.user) {
    redirect('/admin/login')
  }
  if (!isDashboardRole(session.user.role)) redirect('/portal/overview')
  const [me] = await getDb().select({ fullName: adminUsers.fullName }).from(adminUsers).where(eq(adminUsers.id, Number(session.user.id))).limit(1)

  return (
    <div className="flex min-h-screen flex-col bg-bg md:flex-row">
      <AdminSidebar username={session.user.username} displayName={me?.fullName} role={session.user.role} isConsultant={Boolean(await getConsultantForAccount(Number(session.user.id)).catch(() => null))} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-auto p-3 sm:p-4 md:p-6"><BackToOverview />{children}</main>
      </div>
      <InstallAppPrompt />
      <AssistantWidget canAskAboutOrders={false} />
    </div>
  )
}
