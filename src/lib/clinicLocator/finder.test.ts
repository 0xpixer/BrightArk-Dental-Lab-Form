import assert from 'node:assert/strict'
import test from 'node:test'
import {
  citySlug, clinicPath, countrySlug, dentistJsonLd, distanceKm, findClinic, groupClinics, jsonLdString, matchesQuery, nearbyClinics,
  openStatus, sortClinics, upcomingClosures, weeklyHours,
} from './finder'
import type { PublicClinic } from './locator'
import { handleSiteEnquiry, type SiteEnquiryDeps } from './publicHandlers'

function clinic(overrides: Partial<PublicClinic> = {}): PublicClinic {
  return {
    id: 'clc_1', slug: 'smile-orchard', name: 'Smile Dental (Orchard)',
    address: { line1: '391 Orchard Rd', line2: null, city: 'Singapore', state: null, postcode: '238872', country: 'Singapore', countryCode: 'SG' },
    lat: 1.3024, lng: 103.8345, phone: '+65 6123 4567', whatsapp: null, email: null, website: null, bookingUrl: null,
    hours: [{ day: 1, open: '09:00', close: '13:00' }, { day: 1, open: '14:00', close: '18:00' }, { day: 2, open: '09:00', close: '18:00' }],
    closures: [], timezone: 'Asia/Singapore', treatments: ['clear_aligners'], hasScanner: false, languages: ['en'], partnerLevel: 'certified',
    featured: false, description: null, logoUrl: null, photos: [], doctors: [{ name: 'Dr Tan Wei', title: null, photoUrl: null }], updatedAt: '2027-01-05T08:00:00.000Z',
    ...overrides,
  }
}

test('finder paths: country and city slugs, clinic path and lookup', () => {
  const jakarta = clinic({ id: 'clc_2', slug: 'senyum-kemang', address: { line1: 'Jl. Kemang Raya 8', line2: null, city: 'Jakarta Selatan', state: 'DKI Jakarta', postcode: '12730', country: 'Indonesia', countryCode: 'ID' } })
  assert.equal(countrySlug(jakarta), 'indonesia')
  assert.equal(citySlug(jakarta), 'jakarta-selatan')
  assert.equal(clinicPath(jakarta), '/find-a-clinic/indonesia/jakarta-selatan/senyum-kemang')
  assert.equal(findClinic([clinic(), jakarta], 'indonesia', 'jakarta-selatan', 'senyum-kemang')?.id, 'clc_2')
  assert.equal(findClinic([clinic(), jakarta], 'singapore', 'jakarta-selatan', 'senyum-kemang'), null)
})

test('finder grouping and order: featured and premier first, countries by size', () => {
  const list = [
    clinic({ id: 'a', name: 'B clinic' }),
    clinic({ id: 'b', name: 'A clinic' }),
    clinic({ id: 'c', name: 'Z clinic', partnerLevel: 'premier' }),
    clinic({ id: 'd', name: 'Y clinic', featured: true }),
    clinic({ id: 'e', name: 'Bangkok', address: { line1: null, line2: null, city: 'Bangkok', state: null, postcode: null, country: 'Thailand', countryCode: 'TH' } }),
  ]
  assert.deepEqual(sortClinics(list).map((item) => item.id), ['d', 'c', 'b', 'a', 'e'])
  const groups = groupClinics(list)
  assert.deepEqual(groups.map((item) => [item.slug, item.clinics.length]), [['singapore', 4], ['thailand', 1]])
  assert.equal(groups[0].cities[0].slug, 'singapore')
})

test('finder search matches words across name, address, postcode and doctors, ignoring accents', () => {
  const vn = clinic({ name: 'Nha Khoa Ánh Dương', address: { line1: '12 Lê Lợi', line2: null, city: 'Hồ Chí Minh', state: null, postcode: '700000', country: 'Vietnam', countryCode: 'VN' } })
  assert.equal(matchesQuery(vn, 'ho chi minh'), true)
  assert.equal(matchesQuery(vn, 'anh duong'), true)
  assert.equal(matchesQuery(clinic(), '238872'), true)
  assert.equal(matchesQuery(clinic(), 'tan wei orchard'), true)
  assert.equal(matchesQuery(clinic(), 'bangkok'), false)
  assert.equal(matchesQuery(clinic(), '   '), true)
})

test('finder distances and nearby clinics within 50 km', () => {
  const orchard = clinic()
  const jurong = clinic({ id: 'j', lat: 1.3329, lng: 103.7436 })
  const jakarta = clinic({ id: 'k', lat: -6.2615, lng: 106.8106 })
  const km = distanceKm(orchard, jurong)
  assert.ok(km > 9 && km < 12, `Orchard to Jurong East is about 10 km, got ${km}`)
  assert.deepEqual(nearbyClinics(orchard, [orchard, jurong, jakarta]).map((item) => item.clinic.id), ['j'])
})

test('opening status uses the clinic time zone, split ranges and closures', () => {
  // Monday 2027-01-04 10:30 in Singapore is 02:30 UTC.
  assert.deepEqual(openStatus(clinic(), new Date('2027-01-04T02:30:00Z')), { state: 'open', label: 'Open now · closes 13:00' })
  // Lunch break 13:30.
  assert.deepEqual(openStatus(clinic(), new Date('2027-01-04T05:30:00Z')), { state: 'closed', label: 'Closed · opens today 14:00' })
  // Monday 19:00: next is Tuesday.
  assert.deepEqual(openStatus(clinic(), new Date('2027-01-04T11:00:00Z')), { state: 'closed', label: 'Closed · opens tomorrow 09:00' })
  // A public holiday on Monday skips to Tuesday.
  assert.deepEqual(openStatus(clinic({ closures: [{ date: '2027-01-04', note: 'Holiday' }] }), new Date('2027-01-04T02:30:00Z')), { state: 'closed', label: 'Closed · opens tomorrow 09:00' })
  // Wednesday: next Monday.
  assert.deepEqual(openStatus(clinic(), new Date('2027-01-06T02:30:00Z')), { state: 'closed', label: 'Closed · opens Monday 09:00' })
  assert.deepEqual(openStatus(clinic({ hours: [] }), new Date()), { state: 'unknown' })
})

test('weekly hours start on Monday and closures list upcoming dates only', () => {
  const rows = weeklyHours(clinic().hours)
  assert.equal(rows[0].name, 'Monday')
  assert.equal(rows[0].text, '09:00–13:00, 14:00–18:00')
  assert.equal(rows[6].name, 'Sunday')
  assert.equal(rows[6].text, 'Closed')
  const closures = upcomingClosures(clinic({ closures: [{ date: '2027-02-01', note: null }, { date: '2026-12-25', note: null }, { date: '2027-01-04', note: null }] }), new Date('2027-01-04T02:00:00Z'))
  assert.deepEqual(closures.map((item) => item.date), ['2027-01-04', '2027-02-01'])
})

test('structured data is a Dentist and cannot break out of its script tag', () => {
  const data = dentistJsonLd(clinic({ name: 'Smile</script><script>alert(1)</script>' }), 'https://order.thebrightark.com/find-a-clinic/singapore/singapore/smile-orchard')
  assert.equal(data['@type'], 'Dentist')
  assert.equal(data.openingHoursSpecification?.length, 3)
  assert.equal(jsonLdString(data).includes('</script>'), false)
})

// ── Our own finder's enquiry endpoint ──

const validEnquiry = {
  clinicId: 'clc_1', name: 'Mei Chen', phone: '+65 9123 4567', email: '', preferredContact: 'whatsapp', treatment: 'clear_aligners', message: null,
  consent: true, consentText: 'I agree.', pageUrl: 'https://order.thebrightark.com/find-a-clinic', searchArea: null, locale: 'en', website: '', turnstileToken: 'token-ok',
}

function siteDeps(overrides: Partial<SiteEnquiryDeps> = {}) {
  const saved: unknown[] = []
  const limits: string[] = []
  const deps: SiteEnquiryDeps = {
    ip: '203.0.113.9',
    rateLimit: async (scope) => { limits.push(scope); return true },
    verifyHuman: async (token) => token === 'token-ok',
    listingIsPublished: async (id) => id === 'clc_1',
    saveEnquiry: async (row) => { saved.push(row) },
    ...overrides,
  }
  return { deps, saved, limits }
}
const sitePost = (body: unknown) => new Request('https://order.thebrightark.com/api/find-a-clinic/enquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })

test('site enquiry: saved after the security check, limited per IP and per contact', async () => {
  const { deps, saved, limits } = siteDeps()
  const response = await handleSiteEnquiry(sitePost(validEnquiry), deps)
  assert.equal(response.status, 201)
  assert.equal(saved.length, 1)
  assert.deepEqual(limits, ['site-ip', 'contact'])
  const row = saved[0] as Record<string, unknown>
  assert.equal(row.listingId, 'clc_1')
  assert.equal('turnstileToken' in row || 'website' in row, false)
})

test('site enquiry: failed security check, honeypot, IP limit and unpublished clinic save nothing', async () => {
  const failed = siteDeps()
  const noToken = await handleSiteEnquiry(sitePost({ ...validEnquiry, turnstileToken: 'bad' }), failed.deps)
  assert.equal(noToken.status, 400)
  assert.ok((await noToken.json()).fields.turnstileToken)

  const bot = siteDeps()
  assert.equal((await handleSiteEnquiry(sitePost({ ...validEnquiry, website: 'http://spam.test' }), bot.deps)).status, 201)

  const limited = siteDeps({ rateLimit: async (scope) => scope !== 'site-ip' })
  assert.equal((await handleSiteEnquiry(sitePost(validEnquiry), limited.deps)).status, 429)

  const hidden = siteDeps()
  assert.equal((await handleSiteEnquiry(sitePost({ ...validEnquiry, clinicId: 'clc_hidden' }), hidden.deps)).status, 400)

  const invalid = siteDeps()
  const missing = await handleSiteEnquiry(sitePost({ ...validEnquiry, phone: '', email: '' }), invalid.deps)
  assert.equal(missing.status, 400)

  assert.equal(failed.saved.length + bot.saved.length + limited.saved.length + hidden.saved.length + invalid.saved.length, 0)
})
