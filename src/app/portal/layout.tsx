import { auth } from '@/auth'
import { InstallAppPrompt } from '@/components/InstallAppPrompt'
import { AssistantWidget } from '@/components/assistant/AssistantWidget'
import { redirect } from 'next/navigation'
import { PortalSidebar } from '@/components/portal/PortalSidebar'
import { loadFinanceGate } from '@/lib/finance/accessServer'
import { isTourEligible } from '@/lib/onboarding/tourServer'
import { getDb } from '@/lib/db/client'
import { adminUsers } from '@/lib/db/schema'
import { eq } from 'drizzle-orm'
import { LocaleProvider } from '@/lib/i18n/client'
import { DICTIONARIES } from '@/lib/i18n/dictionaries'
import { accountLocale } from '@/lib/i18n/server'

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user) redirect('/admin/login?callbackUrl=/portal/orders')
  if (!['doctor', 'clinic_staff'].includes(session.user.role)) redirect('/admin/overview')
  // Clinic staff only see Finance when their doctor shares it.
  const financeVisible = session.user.role !== 'clinic_staff' || !(await loadFinanceGate(Number(session.user.id), session.user.role)).gate.hidden
  const tourEligible = await isTourEligible(Number(session.user.id))
  const [me] = await getDb().select({ fullName: adminUsers.fullName }).from(adminUsers).where(eq(adminUsers.id, Number(session.user.id))).limit(1)
  const locale = await accountLocale(Number(session.user.id))
  return <LocaleProvider locale={locale} dictionary={DICTIONARIES[locale]}><div className="flex min-h-screen flex-col bg-bg md:flex-row"><PortalSidebar userId={session.user.id} tourEligible={tourEligible} username={session.user.username} displayName={me?.fullName} role={session.user.role} financeVisible={financeVisible} /><div className="flex min-w-0 flex-1 flex-col"><main className="flex-1 overflow-auto p-3 sm:p-4 md:p-6">{children}</main></div><InstallAppPrompt /><AssistantWidget canAskAboutOrders /></div></LocaleProvider>
}
