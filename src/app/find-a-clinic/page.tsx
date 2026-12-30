import { BrowseLinks, FinderHero } from '@/components/clinicFinder/FinderShell'
import { ClinicFinder } from '@/components/clinicFinder/ClinicFinder'
import { groupClinics } from '@/lib/clinicLocator/finder'
import { finderClinics } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

export default async function FindAClinicPage({ searchParams }: { searchParams: { country?: string; q?: string } }) {
  const clinics = await finderClinics()
  const countries = groupClinics(clinics)
  const country = countries.some((item) => item.slug === searchParams.country) ? searchParams.country! : ''
  return (
    <>
      <FinderHero />
      <ClinicFinder clinics={clinics} initialCountry={country} initialQuery={(searchParams.q ?? '').slice(0, 80)} />
      <BrowseLinks countries={countries} />
    </>
  )
}
