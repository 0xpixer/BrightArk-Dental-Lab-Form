import { AcademyHome } from '@/components/academy/AcademyHome'
import { loadAcademyHome } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Academy | BrightArk Order Portal' }

export default async function PortalAcademyPage() {
  const { articles, events } = await loadAcademyHome()
  return <AcademyHome basePath="/portal/academy" articles={articles} events={events} />
}
