import assert from 'node:assert/strict'
import test from 'node:test'
import {
  addWorkingDays, buildClinicAccess, canAccessListing, enquirySchema, hoursSchema, listingFlags, needsEnquiryReminder, publishBlockers,
  slugify, suggestPartnerLevel, toPublicClinic, type PublicDoctorRow, type PublicListingRow,
} from './locator'
import { isValidLocatorKey } from './publicAuth'
import { handleGetClinics, handlePostEnquiry, type EnquiryDeps } from './publicHandlers'
import { countryCodeFor, groupClinicCandidates } from './candidates'
import { formatHours, parseCsv, parseHours, toCsv } from './csv'
import { geocodeAddress } from './geocode'

const KEY = 'test-locator-key-0123456789abcdef'
const PUBLIC_KEYS = ['id', 'slug', 'name', 'address', 'lat', 'lng', 'phone', 'whatsapp', 'email', 'website', 'bookingUrl', 'hours', 'closures', 'timezone', 'treatments', 'hasScanner', 'languages', 'partnerLevel', 'featured', 'description', 'logoUrl', 'photos', 'doctors', 'updatedAt'].sort()

function listingRow(overrides: Partial<PublicListingRow> = {}): PublicListingRow & Record<string, unknown> {
  return {
    id: 'clc_1', slug: 'smile-orchard', name: 'Smile Dental (Orchard)', status: 'published', consentAt: new Date('2027-01-03T00:00:00Z'),
    addressLine1: '391 Orchard Rd', addressLine2: '#12-01', city: 'Singapore', state: null, postcode: '238859', country: 'Singapore', countryCode: 'SG',
    lat: 1.3048, lng: 103.8318, phone: '+65 6123 4567', whatsapp: null, email: 'front@smile.test', website: null, bookingUrl: null,
    hours: [{ day: 1, open: '09:00', close: '13:00' }], closures: [], timezone: 'Asia/Singapore', treatments: ['clear_aligners', 'unknown_code'], hasScanner: true,
    languages: ['en', 'zh'], partnerLevel: 'premier', featured: false, description: null, logoUrl: null, photos: [], updatedAt: new Date('2027-01-05T08:00:00Z'),
    // Internal fields that must never reach the website even if a query selects them.
    internalNotes: 'secret note', salesId: 7, consentMethod: 'email', consentById: 3,
    ...overrides,
  }
}

test('public clinic: only published listings with consent and coordinates, and only public fields', () => {
  const doctors: PublicDoctorRow[] = [
    { listingId: 'clc_1', showPublicly: true, publicName: null, accountName: 'Dr Tan Wei', publicTitle: 'Orthodontist', photoUrl: null, position: 0 },
    { listingId: 'clc_1', showPublicly: false, publicName: null, accountName: 'Dr Hidden', publicTitle: null, photoUrl: null, position: 1 },
    { listingId: 'clc_2', showPublicly: true, publicName: null, accountName: 'Dr Other', publicTitle: null, photoUrl: null, position: 0 },
  ]
  const clinic = toPublicClinic(listingRow(), doctors)!
  assert.deepEqual(Object.keys(clinic).sort(), PUBLIC_KEYS)
  assert.deepEqual(Object.keys(clinic.address).sort(), ['city', 'country', 'countryCode', 'line1', 'line2', 'postcode', 'state'])
  assert.equal(JSON.stringify(clinic).includes('secret note'), false)
  assert.deepEqual(clinic.doctors, [{ name: 'Dr Tan Wei', title: 'Orthodontist', photoUrl: null }])
  assert.deepEqual(clinic.treatments, ['clear_aligners'])
  assert.equal(clinic.updatedAt, '2027-01-05T08:00:00.000Z')

  assert.equal(toPublicClinic(listingRow({ status: 'draft' }), doctors), null)
  assert.equal(toPublicClinic(listingRow({ status: 'hidden' }), doctors), null)
  assert.equal(toPublicClinic(listingRow({ consentAt: null }), doctors), null)
  assert.equal(toPublicClinic(listingRow({ lat: null }), doctors), null)
})

test('publish needs consent, an address, a country and a pin', () => {
  const ready = { name: 'A', addressLine1: '1 Road', city: 'Jakarta', countryCode: 'ID', lat: -6.2, lng: 106.8, consentAt: new Date() }
  assert.deepEqual(publishBlockers(ready), [])
  assert.match(publishBlockers({ ...ready, consentAt: null }).join(), /consent/)
  assert.match(publishBlockers({ ...ready, lat: null }).join(), /pin/)
  assert.match(publishBlockers({ ...ready, countryCode: null }).join(), /country/)
})

test('locator key: correct key passes, wrong, missing, short or unconfigured keys fail', () => {
  assert.equal(isValidLocatorKey(KEY, KEY), true)
  assert.equal(isValidLocatorKey(` ${KEY} `, `old-key-that-is-long-enough-000000,${KEY}`), true)
  assert.equal(isValidLocatorKey('wrong-key-0123456789abcdef00000', KEY), false)
  assert.equal(isValidLocatorKey(null, KEY), false)
  assert.equal(isValidLocatorKey(KEY, undefined), false)
  assert.equal(isValidLocatorKey('short', 'short'), false)
})

const allow = async () => true

test('GET /api/public/clinics: 401 without the key, 400 on a bad country, filters passed through', async () => {
  let seen: unknown = null
  const deps = { configuredKey: KEY, rateLimit: allow, loadClinics: async (filters: unknown) => { seen = filters; return [] } }
  assert.equal((await handleGetClinics(new Request('https://x.test/api/public/clinics'), deps)).status, 401)
  assert.equal((await handleGetClinics(new Request('https://x.test/api/public/clinics', { headers: { 'X-Locator-Key': 'nope-nope-nope-nope-nope-nope' } }), deps)).status, 401)
  assert.equal(seen, null)
  assert.equal((await handleGetClinics(new Request('https://x.test/api/public/clinics?country=Singapore', { headers: { 'X-Locator-Key': KEY } }), deps)).status, 400)
  const ok = await handleGetClinics(new Request('https://x.test/api/public/clinics?country=sg&updatedSince=2027-01-01T00:00:00Z', { headers: { 'X-Locator-Key': KEY } }), deps)
  assert.equal(ok.status, 200)
  assert.deepEqual(await ok.json(), { clinics: [] })
  assert.deepEqual(seen, { countryCode: 'SG', updatedSince: new Date('2027-01-01T00:00:00Z') })
  const limited = await handleGetClinics(new Request('https://x.test/api/public/clinics', { headers: { 'X-Locator-Key': KEY } }), { ...deps, rateLimit: async () => false })
  assert.equal(limited.status, 429)
})

const validEnquiry = {
  clinicId: 'clc_1', name: 'Mei Chen', phone: '+65 9123 4567', email: 'mei@example.test', preferredContact: 'whatsapp', treatment: 'clear_aligners',
  message: 'Hello', consent: true, consentText: 'I agree that BrightArk and this clinic may contact me.', pageUrl: 'https://www.thebrightark.com/find-a-clinic', searchArea: 'Orchard, SG', locale: 'en',
}

function enquiryDeps(overrides: Partial<EnquiryDeps> = {}) {
  const saved: unknown[] = []
  const deps: EnquiryDeps = { configuredKey: KEY, rateLimit: allow, listingIsPublished: async (id) => id === 'clc_1', saveEnquiry: async (row) => { saved.push(row) }, ...overrides }
  return { deps, saved }
}
const post = (body: unknown, key: string | null = KEY) => new Request('https://x.test/api/public/clinic-enquiries', { method: 'POST', headers: { 'Content-Type': 'application/json', ...(key ? { 'X-Locator-Key': key } : {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) })

test('POST enquiry: key required, valid body saved with 201', async () => {
  const { deps, saved } = enquiryDeps()
  assert.equal((await handlePostEnquiry(post(validEnquiry, null), deps)).status, 401)
  assert.equal(saved.length, 0)
  const response = await handlePostEnquiry(post(validEnquiry), deps)
  assert.equal(response.status, 201)
  const { id } = await response.json()
  assert.match(id, /^enq_[a-z0-9]{16}$/)
  assert.equal(saved.length, 1)
  assert.equal((saved[0] as { email: string }).email, 'mei@example.test')
  assert.equal('consent' in (saved[0] as object), false)
})

test('POST enquiry: field errors for invalid input', async () => {
  const { deps, saved } = enquiryDeps()
  const cases: [Record<string, unknown>, string][] = [
    [{ consent: false }, 'consent'],
    [{ consent: undefined }, 'consent'],
    [{ name: '  ' }, 'name'],
    [{ email: 'not-an-email' }, 'email'],
    [{ preferredContact: 'pigeon' }, 'preferredContact'],
    [{ preferredContact: 'email', email: '' }, 'email'],
    [{ preferredContact: 'whatsapp', phone: '' }, 'phone'],
    [{ treatment: 'botox' }, 'treatment'],
    [{ consentText: '' }, 'consentText'],
    [{ searchArea: '1.30481, 103.83182' }, 'searchArea'],
    [{ message: 'x'.repeat(2001) }, 'message'],
    [{ clinicId: 'clc_unpublished' }, 'clinicId'],
  ]
  for (const [change, field] of cases) {
    const response = await handlePostEnquiry(post({ ...validEnquiry, ...change }), deps)
    assert.equal(response.status, 400, field)
    const body = await response.json()
    assert.ok(body.fields[field], `${field}: ${JSON.stringify(body.fields)}`)
  }
  assert.equal((await handlePostEnquiry(post('{not json'), deps)).status, 400)
  assert.equal(saved.length, 0)
  // The no-clinic form.
  assert.equal((await handlePostEnquiry(post({ ...validEnquiry, clinicId: null }), deps)).status, 201)
})

test('POST enquiry: the same contact is limited', async () => {
  const { deps } = enquiryDeps({ rateLimit: async (scope) => scope !== 'contact' })
  assert.equal((await handlePostEnquiry(post(validEnquiry), deps)).status, 429)
})

test('enquiry schema accepts email-only enquiries', () => {
  assert.equal(enquirySchema.safeParse({ ...validEnquiry, phone: null, preferredContact: 'email' }).success, true)
})

test('sales see listings they own or whose doctors are assigned to them; admins see all', () => {
  const admin = buildClinicAccess(1, 'admin', [])!
  const rep = buildClinicAccess(5, 'sales', [5])!
  const director = buildClinicAccess(9, 'sales_director', [9, 5])!
  assert.equal(buildClinicAccess(2, 'doctor', []), null)
  assert.equal(buildClinicAccess(2, 'treatment_designer', []), null)
  assert.equal(canAccessListing(admin, { salesId: null, assignedSalesIds: [] }), true)
  assert.equal(canAccessListing(rep, { salesId: 5, assignedSalesIds: [] }), true)
  assert.equal(canAccessListing(rep, { salesId: null, assignedSalesIds: [5, 6] }), true)
  assert.equal(canAccessListing(rep, { salesId: 6, assignedSalesIds: [6] }), false)
  assert.equal(canAccessListing(director, { salesId: null, assignedSalesIds: [5] }), true)
})

test('hours validation, partner level suggestion and flags', () => {
  assert.equal(hoursSchema.safeParse([{ day: 1, open: '09:00', close: '13:00' }, { day: 1, open: '14:00', close: '18:00' }]).success, true)
  assert.equal(hoursSchema.safeParse([{ day: 1, open: '09:00', close: '13:00' }, { day: 1, open: '12:00', close: '18:00' }]).success, false)
  assert.equal(hoursSchema.safeParse([{ day: 7, open: '09:00', close: '13:00' }]).success, false)
  assert.equal(hoursSchema.safeParse([{ day: 2, open: '18:00', close: '09:00' }]).success, false)
  assert.equal(suggestPartnerLevel(19), 'certified')
  assert.equal(suggestPartnerLevel(20), 'premier')
  const now = new Date('2027-06-01T00:00:00Z')
  const flags = listingFlags({ consentAt: null, lastVerifiedAt: new Date('2026-10-01T00:00:00Z'), geocodeStatus: 'failed', reviewRequestedAt: now, status: 'draft' }, new Date('2026-01-01T00:00:00Z'), now)
  assert.deepEqual(flags, ['no_consent', 'no_orders', 'not_verified', 'geocode_failed', 'review_requested'])
  assert.deepEqual(listingFlags({ consentAt: now, lastVerifiedAt: now, geocodeStatus: 'ok', reviewRequestedAt: null, status: 'published' }, now, now), [])
})

test('reminders after 2 working days, at most daily', () => {
  const friday = new Date('2027-01-08T10:00:00Z')
  assert.equal(addWorkingDays(friday, 2).toISOString(), '2027-01-12T10:00:00.000Z')
  assert.equal(needsEnquiryReminder({ status: 'new', createdAt: friday, lastRemindedAt: null }, new Date('2027-01-11T12:00:00Z')), false)
  assert.equal(needsEnquiryReminder({ status: 'new', createdAt: friday, lastRemindedAt: null }, new Date('2027-01-12T11:00:00Z')), true)
  assert.equal(needsEnquiryReminder({ status: 'contacted', createdAt: friday, lastRemindedAt: null }, new Date('2027-01-20T11:00:00Z')), false)
  assert.equal(needsEnquiryReminder({ status: 'new', createdAt: friday, lastRemindedAt: new Date('2027-01-12T11:00:00Z') }, new Date('2027-01-12T20:00:00Z')), false)
})

test('candidates group the same clinic across doctors and skip linked doctors', () => {
  const groups = groupClinicCandidates([
    { doctorId: 1, doctorName: 'Dr A', clinicName: 'Smile Dental Clinic Pte Ltd', address: '391 Orchard Road #12-01, 238859', city: 'Singapore', country: 'Singapore', phone: null, source: 'account' },
    { doctorId: 2, doctorName: 'Dr B', clinicName: 'SMILE DENTAL', address: '391 Orchard Rd, #12-01 Singapore 238859', city: 'Singapore', country: 'Singapore', phone: '+65 1', source: 'delivery' },
    { doctorId: 3, doctorName: 'Dr C', clinicName: 'Smile Dental', address: '1 Tampines Ave 5', city: 'Singapore', country: 'Singapore', phone: null, source: 'account' },
    { doctorId: 4, doctorName: 'Dr D', clinicName: 'Linked Clinic', address: '1 Road', city: 'X', country: 'Y', phone: null, source: 'account' },
  ], new Set([4]))
  assert.equal(groups.length, 2)
  assert.deepEqual(groups[0].doctors.map((doctor) => doctor.id), [1, 2])
  assert.equal(groups[0].address, '391 Orchard Road #12-01, 238859')
  assert.equal(countryCodeFor('Viet Nam'), 'VN')
  assert.equal(countryCodeFor('sg'), 'SG')
})

test('CSV round trip, formula injection and hours text', () => {
  const csv = toCsv([['name', 'note'], ['Smile, "Orchard"', 'line1\nline2'], ['=HYPERLINK("x")', '-5']])
  assert.deepEqual(parseCsv(csv), [['name', 'note'], ['Smile, "Orchard"', 'line1\nline2'], ['\'=HYPERLINK("x")', '-5']])
  const hours = [{ day: 1, open: '09:00', close: '13:00' }, { day: 1, open: '14:00', close: '18:00' }, { day: 6, open: '09:00', close: '12:00' }]
  assert.equal(formatHours(hours), 'Mon 09:00-13:00, 14:00-18:00; Sat 09:00-12:00')
  assert.deepEqual(parseHours(formatHours(hours)), hours)
  assert.equal(parseHours('Funday 9-5'), null)
})

test('geocoding uses the server key and returns null on no result', async () => {
  let url = ''
  const fetcher = (async (input: string) => { url = input; return new Response(JSON.stringify({ status: 'OK', results: [{ geometry: { location: { lat: 1.3, lng: 103.8 }, location_type: 'ROOFTOP' }, formatted_address: 'X' }] })) }) as unknown as typeof fetch
  assert.deepEqual(await geocodeAddress('391 Orchard Rd', 'SG', { apiKey: 'k', fetcher }), { lat: 1.3, lng: 103.8, accuracy: 'ROOFTOP', formattedAddress: 'X' })
  assert.match(url, /components=country%3ASG/)
  const empty = (async () => new Response(JSON.stringify({ status: 'ZERO_RESULTS', results: [] }))) as unknown as typeof fetch
  assert.equal(await geocodeAddress('nowhere', null, { apiKey: 'k', fetcher: empty }), null)
  assert.equal(await geocodeAddress('391 Orchard Rd', 'SG', { apiKey: '' }), null)
})

test('slugs', () => {
  assert.equal(slugify('Nha Khoa Ân Phúc (Quận 1)'), 'nha-khoa-an-phuc-quan-1')
  assert.equal(slugify('Smile & Co.'), 'smile-and-co')
})
