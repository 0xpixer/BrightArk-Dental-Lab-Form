import { auth } from '@/auth'
import OrderForm from '@/components/OrderForm'
import { getIDesignOverviewPath, getLoginPath, isIDesignHostname } from '@/lib/siteRouting'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export default async function HomePage({ searchParams }: { searchParams: { oppref?: string | string[] } }) {
  const session = await auth()
  const requestHeaders = headers()
  const hostname = requestHeaders.get('x-forwarded-host') ?? requestHeaders.get('host')

  if (isIDesignHostname(hostname)) {
    const overviewPath = getIDesignOverviewPath(session?.user.role)
    // Keep the ChatGPT ad click id so the pixel on the login page can record it.
    const clickId = typeof searchParams.oppref === 'string' ? `&oppref=${encodeURIComponent(searchParams.oppref)}` : ''
    redirect(session?.user ? overviewPath : getLoginPath(overviewPath) + clickId)
  }

  const account = session?.user
    ? { username: session.user.username, role: session.user.role }
    : undefined

  return <OrderForm account={account} />
}
