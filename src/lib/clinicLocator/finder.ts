import { CLINIC_COUNTRIES, TREATMENT_LABEL, slugify, type PublicClinic } from './locator'

// Pure helpers for the public "Find a BrightArk clinic" pages (no database, safe in client components).

export const FINDER_PATH = '/find-a-clinic'
export const FINDER_CACHE_TAG = 'clinic-finder'

export const PARTNER_LABEL: Record<string, string> = { certified: 'Certified Partner', premier: 'Premier Partner' }
export const PATIENT_TREATMENT_LABEL: Record<string, string> = { ...TREATMENT_LABEL, lab_restorations: 'Crowns and restorations' }
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export const CONSENT_TEXT = 'I agree that BrightArk and the clinic may contact me about this enquiry, and that BrightArk keeps my details for up to 24 months to follow it up.'

export function countryName(clinic: Pick<PublicClinic, 'address'>) {
  const code = clinic.address.countryCode ?? ''
  return CLINIC_COUNTRIES[code] ?? clinic.address.country ?? code
}
export function countrySlug(clinic: Pick<PublicClinic, 'address'>) {
  return slugify(countryName(clinic) || 'other')
}
export function citySlug(clinic: Pick<PublicClinic, 'address'>) {
  return slugify(clinic.address.city || 'other')
}
export function clinicPath(clinic: Pick<PublicClinic, 'address' | 'slug'>) {
  return `${FINDER_PATH}/${countrySlug(clinic)}/${citySlug(clinic)}/${clinic.slug}`
}

export interface CityGroup { slug: string; name: string; clinics: PublicClinic[] }
export interface CountryGroup { slug: string; name: string; code: string | null; clinics: PublicClinic[]; cities: CityGroup[] }

/** Countries and their cities, largest first, each list sorted for display. */
export function groupClinics(clinics: PublicClinic[]): CountryGroup[] {
  const countries = new Map<string, CountryGroup>()
  for (const clinic of sortClinics(clinics)) {
    const slug = countrySlug(clinic)
    let country = countries.get(slug)
    if (!country) {
      country = { slug, name: countryName(clinic) || 'Other', code: clinic.address.countryCode, clinics: [], cities: [] }
      countries.set(slug, country)
    }
    country.clinics.push(clinic)
    const city = citySlug(clinic)
    let group = country.cities.find((item) => item.slug === city)
    if (!group) {
      group = { slug: city, name: clinic.address.city || 'Other', clinics: [] }
      country.cities.push(group)
    }
    group.clinics.push(clinic)
  }
  const result = [...countries.values()]
  for (const country of result) country.cities.sort((a, b) => b.clinics.length - a.clinics.length || a.name.localeCompare(b.name))
  return result.sort((a, b) => b.clinics.length - a.clinics.length || a.name.localeCompare(b.name))
}

/** Featured first, then Premier, then by name. */
export function sortClinics(clinics: PublicClinic[]) {
  const rank = (clinic: PublicClinic) => (clinic.featured ? 0 : 2) + (clinic.partnerLevel === 'premier' ? 0 : 1)
  return [...clinics].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
}

export function findClinic(clinics: PublicClinic[], country: string, city: string, slug: string) {
  return clinics.find((clinic) => clinic.slug === slug && countrySlug(clinic) === country && citySlug(clinic) === city) ?? null
}

/** Great-circle distance in kilometres. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = (value: number) => (value * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatDistance(km: number) {
  return km < 1 ? `${Math.round(km * 1000)} m` : `${km < 10 ? km.toFixed(1) : Math.round(km)} km`
}

export function nearbyClinics(clinic: PublicClinic, clinics: PublicClinic[], count = 3) {
  return clinics.filter((item) => item.id !== clinic.id)
    .map((item) => ({ clinic: item, km: distanceKm(clinic, item) }))
    .filter((item) => item.km <= 50)
    .sort((a, b) => a.km - b.km)
    .slice(0, count)
}

/** Free-text match on name, address, postcode, city, country and doctor names. */
export function matchesQuery(clinic: PublicClinic, query: string) {
  const words = normalizeText(query).split(' ').filter(Boolean)
  if (!words.length) return true
  const haystack = normalizeText([
    clinic.name, clinic.address.line1, clinic.address.line2, clinic.address.city, clinic.address.state, clinic.address.postcode,
    countryName(clinic), ...clinic.doctors.map((doctor) => doctor.name),
  ].filter(Boolean).join(' '))
  return words.every((word) => haystack.includes(word))
}

function normalizeText(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

export function formatAddressLines(clinic: Pick<PublicClinic, 'address'>) {
  const { line1, line2, city, state, postcode } = clinic.address
  const country = countryName(clinic)
  // Singapore is both city and country: name it once.
  return [line1, line2, [city, state, postcode].filter(Boolean).join(' '), country && country !== city ? country : null].filter((line): line is string => Boolean(line))
}

export function directionsUrl(clinic: Pick<PublicClinic, 'lat' | 'lng' | 'name'>) {
  return `https://www.google.com/maps/dir/?api=1&destination=${clinic.lat},${clinic.lng}`
}
export function whatsappUrl(number: string) {
  return `https://wa.me/${number.replace(/[^0-9]/g, '')}`
}
export function telUrl(number: string) {
  return `tel:${number.replace(/[^0-9+]/g, '')}`
}

export function languageName(code: string) {
  try {
    return new Intl.DisplayNames(['en'], { type: 'language' }).of(code) ?? code
  } catch {
    return code
  }
}

// ── Opening hours ──

interface LocalTime { day: number; minutes: number; date: string }

/** The clinic's local weekday, minutes after midnight and date (YYYY-MM-DD). */
export function localTime(now: Date, timezone: string | null): LocalTime {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-US', { timeZone: timezone || 'UTC', weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  } catch {
    return localTime(now, 'UTC')
  }
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  return {
    day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday')),
    minutes: Number(get('hour')) * 60 + Number(get('minute')),
    date: `${get('year')}-${get('month')}-${get('day')}`,
  }
}

const toMinutes = (value: string) => Number(value.slice(0, 2)) * 60 + Number(value.slice(3, 5))

function addDays(date: string, days: number) {
  const value = new Date(`${date}T00:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export type OpenStatus =
  | { state: 'open'; label: string }
  | { state: 'closed'; label: string }
  | { state: 'unknown' }

/** "Open now · closes 18:00", "Closed · opens Monday 09:00" or unknown when the clinic gave no hours. */
export function openStatus(clinic: Pick<PublicClinic, 'hours' | 'closures' | 'timezone'>, now: Date): OpenStatus {
  if (!clinic.hours.length) return { state: 'unknown' }
  const local = localTime(now, clinic.timezone)
  const closedDates = new Set(clinic.closures.map((closure) => closure.date))
  if (!closedDates.has(local.date)) {
    const current = clinic.hours.find((range) => range.day === local.day && toMinutes(range.open) <= local.minutes && local.minutes < toMinutes(range.close))
    if (current) return { state: 'open', label: `Open now · closes ${current.close}` }
  }
  for (let offset = 0; offset <= 7; offset += 1) {
    const day = (local.day + offset) % 7
    if (closedDates.has(addDays(local.date, offset))) continue
    const next = clinic.hours
      .filter((range) => range.day === day && (offset > 0 || toMinutes(range.open) > local.minutes))
      .sort((a, b) => toMinutes(a.open) - toMinutes(b.open))[0]
    if (next) {
      const when = offset === 0 ? 'today' : offset === 1 ? 'tomorrow' : DAY_NAMES[day]
      return { state: 'closed', label: `Closed · opens ${when} ${next.open}` }
    }
  }
  return { state: 'closed', label: 'Closed' }
}

/** Seven rows Monday first, each with its ranges joined, e.g. "09:00–13:00, 14:00–18:00". */
export function weeklyHours(hours: PublicClinic['hours']) {
  return [1, 2, 3, 4, 5, 6, 0].map((day) => {
    const ranges = hours.filter((range) => range.day === day).sort((a, b) => toMinutes(a.open) - toMinutes(b.open))
    return { day, name: DAY_NAMES[day], text: ranges.length ? ranges.map((range) => `${range.open}–${range.close}`).join(', ') : 'Closed' }
  })
}

/** Closures from today on, soonest first. */
export function upcomingClosures(clinic: Pick<PublicClinic, 'closures' | 'timezone'>, now: Date, limit = 5) {
  const today = localTime(now, clinic.timezone).date
  return clinic.closures.filter((closure) => closure.date >= today).sort((a, b) => a.date.localeCompare(b.date)).slice(0, limit)
}

// ── Structured data ──

export function dentistJsonLd(clinic: PublicClinic, url: string) {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
  return {
    '@context': 'https://schema.org',
    '@type': 'Dentist',
    name: clinic.name,
    url,
    ...(clinic.description ? { description: clinic.description } : {}),
    ...(clinic.phone ? { telephone: clinic.phone } : {}),
    ...(clinic.photos[0] || clinic.logoUrl ? { image: clinic.photos[0] ?? clinic.logoUrl } : {}),
    address: {
      '@type': 'PostalAddress',
      streetAddress: [clinic.address.line1, clinic.address.line2].filter(Boolean).join(', '),
      addressLocality: clinic.address.city ?? undefined,
      addressRegion: clinic.address.state ?? undefined,
      postalCode: clinic.address.postcode ?? undefined,
      addressCountry: clinic.address.countryCode ?? undefined,
    },
    geo: { '@type': 'GeoCoordinates', latitude: clinic.lat, longitude: clinic.lng },
    ...(clinic.hours.length ? {
      openingHoursSpecification: clinic.hours.map((range) => ({ '@type': 'OpeningHoursSpecification', dayOfWeek: days[range.day], opens: range.open, closes: range.close })),
    } : {}),
  }
}

/** JSON for a <script type="application/ld+json">, safe against "</script>" in clinic text. */
export function jsonLdString(value: unknown) {
  return JSON.stringify(value).replace(/</g, '\\u003c')
}

export function treatmentLabel(code: string) {
  return PATIENT_TREATMENT_LABEL[code] ?? code
}
