import { EnquiriesBoard } from '@/components/clinicLocator/EnquiriesBoard'
import { canPublishClinics } from '@/lib/clinicLocator/locator'
import { requireClinicLocatorPage, serialize } from '@/lib/clinicLocator/pages'
import { enquiryNotes, getLocatorSettings, listEnquiries, salesPeople } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Clinic enquiries | BrightArk Order Portal' }

export default async function ClinicEnquiriesPage({ searchParams }: { searchParams: { id?: string } }) {
  const access = await requireClinicLocatorPage()
  const admin = canPublishClinics(access.role)
  const [enquiries, people, settings] = await Promise.all([listEnquiries(access), salesPeople(), admin ? getLocatorSettings() : Promise.resolve(null)])
  const notes = await enquiryNotes(enquiries.map((enquiry) => enquiry.id))
  const assignees = admin ? people : people.filter((person) => access.salesIds.includes(person.id))
  return <EnquiriesBoard enquiries={serialize(enquiries)} notes={serialize(notes)} assignees={assignees} canAdmin={admin} settings={settings} initialId={searchParams.id} />
}
