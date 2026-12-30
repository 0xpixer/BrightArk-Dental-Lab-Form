import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { Breadcrumbs, BrowseLinks, FinderHero } from '@/components/clinicFinder/FinderShell'
import { ClinicFinder } from '@/components/clinicFinder/ClinicFinder'
import { FINDER_PATH, groupClinics } from '@/lib/clinicLocator/finder'
import { finderClinics } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

type Params = { params: { country: string } }

async function load(slug: string) {
  const countries = groupClinics(await finderClinics())
  return { country: countries.find((item) => item.slug === slug), countries }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { country } = await load(params.country)
  if (!country) return { title: 'Clinic not found', robots: { index: false } }
  return {
    title: `BrightArk clinics in ${country.name}`,
    description: `${country.clinics.length} dental ${country.clinics.length === 1 ? 'clinic' : 'clinics'} in ${country.name} offering BrightArk clear aligners and treatments.`,
    alternates: { canonical: `${FINDER_PATH}/${country.slug}` },
  }
}

export default async function CountryPage({ params }: Params) {
  const { country, countries } = await load(params.country)
  if (!country) notFound()
  return (
    <>
      <Breadcrumbs items={[{ href: FINDER_PATH, label: 'Find a clinic' }, { label: country.name }]} />
      <FinderHero title={`BrightArk clinics in ${country.name}`} subtitle={`${country.clinics.length} partner ${country.clinics.length === 1 ? 'clinic' : 'clinics'} in ${country.cities.map((city) => city.name).slice(0, 4).join(', ')}${country.cities.length > 4 ? ' and more' : ''}.`} />
      <ClinicFinder clinics={country.clinics} initialCountry={country.slug} lockCountry />
      <BrowseLinks countries={countries} />
    </>
  )
}
