import { notFound } from 'next/navigation'
import { ListingEditor } from '@/components/clinicLocator/ListingEditor'
import { geocodingConfigured } from '@/lib/clinicLocator/geocode'
import { canPublishClinics } from '@/lib/clinicLocator/locator'
import { requireClinicLocatorPage, serialize } from '@/lib/clinicLocator/pages'
import { getListingForEditor, linkableDoctors, salesPeople } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'Clinic listing | BrightArk Order Portal' }

export default async function ClinicListingPage({ params }: { params: { id: string } }) {
  const access = await requireClinicLocatorPage()
  const [data, linkable, people] = await Promise.all([getListingForEditor(access, params.id), linkableDoctors(access), salesPeople()])
  if (!data) notFound()
  return <ListingEditor
    data={serialize({ listing: data.listing, flags: data.summary.flags, orders12: data.summary.orders12, lastOrderAt: data.summary.lastOrderAt, suggestedLevel: data.summary.suggestedLevel, ownerSalesName: data.summary.ownerSalesName, doctors: data.doctors, events: data.events, consentByName: data.consentByName })}
    canPublish={canPublishClinics(access.role)}
    linkable={linkable}
    salesPeople={people.filter((person) => person.role === 'sales' || person.role === 'sales_director')}
    geocodingReady={geocodingConfigured()}
  />
}
