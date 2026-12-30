import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'
import { ClinicDetail } from '@/components/clinicFinder/ClinicDetail'
import { Breadcrumbs } from '@/components/clinicFinder/FinderShell'
import { FINDER_PATH, citySlug, clinicPath, countryName, countrySlug, dentistJsonLd, findClinic, formatAddressLines, jsonLdString, nearbyClinics, upcomingClosures } from '@/lib/clinicLocator/finder'
import { finderClinics } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

type Params = { params: { country: string; city: string; slug: string } }

async function load(params: Params['params']) {
  const clinics = await finderClinics()
  const clinic = findClinic(clinics, params.country, params.city, params.slug)
  // A clinic that moved city keeps working links: send its old address to the new one.
  const moved = clinic ? null : clinics.find((item) => item.slug === params.slug) ?? null
  return { clinics, clinic, moved }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { clinic } = await load(params)
  if (!clinic) return { title: 'Clinic not found', robots: { index: false } }
  const image = clinic.photos[0] ?? clinic.logoUrl
  return {
    title: `${clinic.name} · ${clinic.address.city ?? countryName(clinic)}`,
    description: clinic.description?.slice(0, 160) || `${clinic.name}, ${formatAddressLines(clinic).join(', ')}. Opening hours, treatments and contact details.`,
    alternates: { canonical: clinicPath(clinic) },
    openGraph: { title: clinic.name, type: 'website', url: clinicPath(clinic), ...(image ? { images: [image] } : {}) },
  }
}

export default async function ClinicPage({ params }: Params) {
  const { clinics, clinic, moved } = await load(params)
  if (moved) permanentRedirect(clinicPath(moved))
  if (!clinic) notFound()
  const base = process.env.APP_URL ?? 'https://order.thebrightark.com'
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdString(dentistJsonLd(clinic, `${base}${clinicPath(clinic)}`)) }} />
      <Breadcrumbs items={[
        { href: FINDER_PATH, label: 'Find a clinic' },
        { href: `${FINDER_PATH}/${countrySlug(clinic)}`, label: countryName(clinic) },
        { href: `${FINDER_PATH}/${countrySlug(clinic)}/${citySlug(clinic)}`, label: clinic.address.city ?? 'Other' },
        { label: clinic.name },
      ]} />
      <ClinicDetail clinic={clinic} nearby={nearbyClinics(clinic, clinics)} closures={upcomingClosures(clinic, new Date())} />
    </>
  )
}
