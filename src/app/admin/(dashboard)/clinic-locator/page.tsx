import { ListingsBoard } from '@/components/clinicLocator/ListingsBoard'
import { canPublishClinics } from '@/lib/clinicLocator/locator'
import { countNewEnquiries, requireClinicLocatorPage, serialize } from '@/lib/clinicLocator/pages'
import { listListings } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Clinic Locator | BrightArk Order Portal' }

export default async function ClinicLocatorPage() {
  const access = await requireClinicLocatorPage()
  const [listings, newEnquiries] = await Promise.all([listListings(access), countNewEnquiries(access)])
  return <ListingsBoard listings={serialize(listings)} canPublish={canPublishClinics(access.role)} newEnquiries={newEnquiries} />
}
