import { auth } from '@/auth'
import { InstallAppPrompt } from '@/components/InstallAppPrompt'
import { redirect } from 'next/navigation'
import { AdminSidebar } from '@/components/admin/AdminSidebar'
import { BackToOverview } from '@/components/overview/BackToOverview'
import { isDashboardRole } from '@/lib/admin/roles'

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

  return (
    <div className="flex min-h-screen flex-col bg-bg md:flex-row">
      <AdminSidebar username={session.user.username} role={session.user.role} />
      <div className="flex min-w-0 flex-1 flex-col">
        <main className="flex-1 overflow-auto p-3 sm:p-4 md:p-6"><BackToOverview />{children}</main>
      </div>
      <InstallAppPrompt />
    </div>
  )
}
