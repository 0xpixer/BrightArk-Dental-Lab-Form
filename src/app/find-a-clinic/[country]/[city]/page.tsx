import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Breadcrumbs, BrowseLinks, FinderHero } from '@/components/clinicFinder/FinderShell'
import { ClinicFinder } from '@/components/clinicFinder/ClinicFinder'
import { FINDER_PATH, groupClinics } from '@/lib/clinicLocator/finder'
import { finderClinics } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

type Params = { params: { country: string; city: string } }

async function load(params: Params['params']) {
  const countries = groupClinics(await finderClinics())
  const country = countries.find((item) => item.slug === params.country)
  return { country, city: country?.cities.find((item) => item.slug === params.city), countries }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { country, city } = await load(params)
  if (!country || !city) return { title: 'Clinic not found', robots: { index: false } }
  return {
    title: `BrightArk clinics in ${city.name}, ${country.name}`,
    description: `Dental clinics in ${city.name} offering BrightArk clear aligners and treatments: addresses, opening hours and contact details.`,
    alternates: { canonical: `${FINDER_PATH}/${country.slug}/${city.slug}` },
  }
}

export default async function CityPage({ params }: Params) {
  const { country, city, countries } = await load(params)
  if (!country || !city) notFound()
  return (
    <>
      <Breadcrumbs items={[{ href: FINDER_PATH, label: 'Find a clinic' }, { href: `${FINDER_PATH}/${country.slug}`, label: country.name }, { label: city.name }]} />
      <FinderHero title={`BrightArk clinics in ${city.name}`} subtitle={`${city.clinics.length} partner ${city.clinics.length === 1 ? 'clinic' : 'clinics'} in ${city.name}, ${country.name}.`} />
      <ClinicFinder clinics={city.clinics} initialCountry={country.slug} lockCountry />
      <BrowseLinks countries={countries} />
    </>
  )
}
