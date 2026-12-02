import { AcademyManager } from '@/components/academy/AcademyManager'
import { requireAcademyManager } from '@/lib/academy/guard'
import { loadAcademyHome } from '@/lib/academy/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Academy Articles | BrightArk Order Portal' }

export default async function AcademyManagePage() {
  await requireAcademyManager()
  const { articles, events } = await loadAcademyHome(true)
  return <AcademyManager articles={articles} events={events} />
}
