import type { MetadataRoute } from 'next'
import { FINDER_PATH, clinicPath, groupClinics } from '@/lib/clinicLocator/finder'
import { finderClinics } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

/** /find-a-clinic/sitemap.xml: the finder, every country and city page, and each published clinic. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL ?? 'https://order.thebrightark.com'
  const clinics = await finderClinics()
  const countries = groupClinics(clinics)
  const latest = (items: { updatedAt: string }[]) => new Date(Math.max(...items.map((item) => Date.parse(item.updatedAt))))
  return [
    { url: `${base}${FINDER_PATH}`, lastModified: clinics.length ? latest(clinics) : undefined, changeFrequency: 'daily', priority: 0.8 },
    ...countries.flatMap((country) => [
      { url: `${base}${FINDER_PATH}/${country.slug}`, lastModified: latest(country.clinics), changeFrequency: 'weekly' as const, priority: 0.6 },
      ...country.cities.map((city) => ({ url: `${base}${FINDER_PATH}/${country.slug}/${city.slug}`, lastModified: latest(city.clinics), changeFrequency: 'weekly' as const, priority: 0.6 })),
    ]),
    ...clinics.map((clinic) => ({ url: `${base}${clinicPath(clinic)}`, lastModified: new Date(clinic.updatedAt), changeFrequency: 'weekly' as const, priority: 0.7 })),
  ]
}
