import { auth } from '@/auth'
import { FaqPage } from '@/components/faq/FaqPage'
import { faqForLocale } from '@/lib/faq/localized'
import { accountLocale } from '@/lib/i18n/server'

export const metadata = { title: 'FAQ | BrightArk Order Portal' }

export default async function PortalFaqPage() {
  const session = await auth()
  const locale = await accountLocale(Number(session?.user.id))
  return <FaqPage academyBasePath="/portal/academy" categories={faqForLocale(locale)} />
}
