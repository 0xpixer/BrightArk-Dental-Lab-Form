import { waitUntil } from '@vercel/functions'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { clinicListingDoctors, clinicListings, type ClinicListing } from '@/lib/db/schema'
import { countryCodeFor } from './candidates'
import { formatHours, parseCsv, parseHours, toCsv } from './csv'
import { geocodeAddress } from './geocode'
import {
  ADMIN_ONLY_FIELDS, addressChanged, CLINIC_PARTNER_LEVELS, CLINIC_TREATMENTS, DEFAULT_TIMEZONE, formatAddress, newPublicId, publishBlockers, slugify,
  type ClinicAccess, type ListingPatch,
} from './locator'
import { getListingSummary, linkableDoctors, listListings, logListingEvent, revalidateWebsite, uniqueSlug } from './server'
import { canAccessListing, listingPatchSchema } from './locator'

export class LocatorError extends Error {
  constructor(message: string, public status = 400) { super(message) }
}

/** The listing if this user may work on it; throws 404 otherwise (no hint that it exists). */
export async function requireListing(access: ClinicAccess, id: string) {
  const summary = await getListingSummary(access, id)
  if (!summary || !canAccessListing(access, summary)) throw new LocatorError('Listing not found.', 404)
  const [listing] = await getDb().select().from(clinicListings).where(eq(clinicListings.id, id))
  if (!listing) throw new LocatorError('Listing not found.', 404)
  return listing
}

async function assertLinkable(access: ClinicAccess, doctorIds: number[]) {
  if (access.all || doctorIds.length === 0) return
  const allowed = new Set((await linkableDoctors(access)).map((doctor) => doctor.id))
  if (doctorIds.some((id) => !allowed.has(id))) throw new LocatorError('You can only link doctors assigned to you.', 403)
}

export interface NewListingInput { name: string; doctorIds: number[]; address?: string | null; city?: string | null; country?: string | null; phone?: string | null }

/** A new draft, usually from a candidate: the doctor's address is copied in as a starting point for staff to check. */
export async function createListing(access: ClinicAccess, input: NewListingInput) {
  await assertLinkable(access, input.doctorIds)
  const countryCode = countryCodeFor(input.country)
  const id = newPublicId('clc')
  const slug = await uniqueSlug(slugify([input.name, input.city].filter(Boolean).join(' ')))
  const located = input.address ? await geocodeAddress([input.address, input.city, input.country].filter(Boolean).join(', '), countryCode) : null
  const db = getDb()
  await db.insert(clinicListings).values({
    id, slug, name: input.name.trim(), addressLine1: input.address?.trim() || null, city: input.city?.trim() || null,
    country: input.country?.trim() || null, countryCode, phone: input.phone?.trim() || null,
    timezone: countryCode ? DEFAULT_TIMEZONE[countryCode] ?? null : null,
    lat: located?.lat ?? null, lng: located?.lng ?? null, geocodeStatus: located ? 'ok' : input.address ? 'failed' : 'pending', geocodeAccuracy: located?.accuracy ?? null,
    salesId: access.all ? null : access.userId,
    createdBy: access.userId, updatedBy: access.userId,
  })
  if (input.doctorIds.length) {
    await db.insert(clinicListingDoctors).values(input.doctorIds.map((doctorId, position) => ({ listingId: id, doctorId, position }))).onConflictDoNothing()
  }
  await logListingEvent(id, access.userId, 'created', input.doctorIds.length ? `from ${input.doctorIds.length} doctor account(s)` : null)
  return id
}

/** Links more doctor accounts to an existing listing (the "add to existing listing" candidate action). */
export async function addDoctors(access: ClinicAccess, id: string, doctorIds: number[]) {
  await requireListing(access, id)
  await assertLinkable(access, doctorIds)
  if (!doctorIds.length) return
  const db = getDb()
  const [{ next }] = await db.select({ next: sql<number>`coalesce(max(${clinicListingDoctors.position}), -1) + 1` }).from(clinicListingDoctors).where(eq(clinicListingDoctors.listingId, id))
  await db.insert(clinicListingDoctors).values(doctorIds.map((doctorId, index) => ({ listingId: id, doctorId, position: Number(next) + index }))).onConflictDoNothing()
  await db.update(clinicListings).set({ updatedAt: new Date(), updatedBy: access.userId }).where(eq(clinicListings.id, id))
  await logListingEvent(id, access.userId, 'doctors_added', `${doctorIds.length} doctor account(s)`)
}

export async function updateListing(access: ClinicAccess, id: string, patch: ListingPatch) {
  const before = await requireListing(access, id)
  if (!access.all) {
    const blocked = ADMIN_ONLY_FIELDS.filter((field) => field in patch && patch[field] !== before[field])
    if (blocked.length) throw new LocatorError('Only admins can change the sales person, partner level or featured flag.', 403)
  }
  const db = getDb()
  const { doctors, pinMoved, markVerified, ...fields } = patch
  const next: Partial<ClinicListing> = { ...fields } as Partial<ClinicListing>
  if (fields.slug && fields.slug !== before.slug) next.slug = await uniqueSlug(fields.slug, id)

  const merged = { ...before, ...next }
  if (pinMoved && fields.lat != null && fields.lng != null) {
    next.geocodeStatus = 'manual'
    next.geocodeAccuracy = null
  } else if (addressChanged(before, merged) || (before.geocodeStatus !== 'manual' && merged.lat === null && formatAddress(merged))) {
    const located = await geocodeAddress(formatAddress(merged), merged.countryCode)
    if (located) Object.assign(next, { lat: located.lat, lng: located.lng, geocodeStatus: 'ok', geocodeAccuracy: located.accuracy })
    else if (before.status === 'published') throw new LocatorError('The new address was not found on the map. Drag the pin to the clinic, or fix the address, then save again.', 422)
    else Object.assign(next, { lat: null, lng: null, geocodeStatus: 'failed', geocodeAccuracy: null })
  } else {
    delete next.lat
    delete next.lng
  }
  if (before.status === 'published' && (merged.lat === null || merged.lng === null)) throw new LocatorError('A published listing needs a map pin.', 422)
  if (markVerified) next.lastVerifiedAt = new Date()

  if (doctors) {
    await assertLinkable(access, doctors.map((doctor) => doctor.doctorId).filter((doctorId) => doctorId > 0))
    const current = await db.select({ doctorId: clinicListingDoctors.doctorId }).from(clinicListingDoctors).where(eq(clinicListingDoctors.listingId, id))
    const keep = new Set(doctors.map((doctor) => doctor.doctorId))
    const removed = current.map((row) => row.doctorId).filter((doctorId) => !keep.has(doctorId))
    if (removed.length) await db.delete(clinicListingDoctors).where(and(eq(clinicListingDoctors.listingId, id), inArray(clinicListingDoctors.doctorId, removed)))
    for (const [position, doctor] of doctors.entries()) {
      const values = { showPublicly: doctor.showPublicly, publicName: doctor.publicName ?? null, publicTitle: doctor.publicTitle ?? null, photoUrl: doctor.photoUrl ?? null, position }
      await db.insert(clinicListingDoctors).values({ listingId: id, doctorId: doctor.doctorId, ...values })
        .onConflictDoUpdate({ target: [clinicListingDoctors.listingId, clinicListingDoctors.doctorId], set: values })
    }
  }

  await db.update(clinicListings).set({ ...next, updatedAt: new Date(), updatedBy: access.userId }).where(eq(clinicListings.id, id))
  const changed = Object.keys(next).filter((key) => JSON.stringify(next[key as keyof ClinicListing]) !== JSON.stringify(before[key as keyof ClinicListing]))
  if (doctors) changed.push('doctors')
  if (changed.length) await logListingEvent(id, access.userId, 'edited', changed.join(', ').slice(0, 500))
  if (before.status === 'published') waitUntil(revalidateWebsite('updated'))
}

export type ListingAction = 'publish' | 'hide' | 'draft' | 'request_review' | 'clear_consent'

export async function applyListingAction(access: ClinicAccess, id: string, action: ListingAction) {
  const listing = await requireListing(access, id)
  const db = getDb()
  const now = new Date()
  if (action === 'request_review') {
    if (!listing.consentAt) throw new LocatorError('Ask an admin to record the clinic’s consent first; then request publishing.', 400)
    await db.update(clinicListings).set({ reviewRequestedAt: now, updatedAt: now, updatedBy: access.userId }).where(eq(clinicListings.id, id))
    await logListingEvent(id, access.userId, 'review_requested')
    return
  }
  if (!access.all) throw new LocatorError('Only admins can publish, hide or change consent.', 403)
  if (action === 'publish') {
    const blockers = publishBlockers(listing)
    if (blockers.length) throw new LocatorError(blockers.join(' '), 400)
    await db.update(clinicListings).set({ status: 'published', publishedAt: listing.publishedAt ?? now, reviewRequestedAt: null, lastVerifiedAt: listing.lastVerifiedAt ?? now, updatedAt: now, updatedBy: access.userId }).where(eq(clinicListings.id, id))
  } else if (action === 'clear_consent') {
    // Withdrawn consent takes the listing off the website at once.
    await db.update(clinicListings).set({ consentAt: null, consentById: null, consentMethod: null, consentNote: null, status: listing.status === 'published' ? 'hidden' : listing.status, updatedAt: now, updatedBy: access.userId }).where(eq(clinicListings.id, id))
  } else {
    await db.update(clinicListings).set({ status: action === 'hide' ? 'hidden' : 'draft', updatedAt: now, updatedBy: access.userId }).where(eq(clinicListings.id, id))
  }
  await logListingEvent(id, access.userId, action)
  if (action === 'publish' || listing.status === 'published') waitUntil(revalidateWebsite(action))
}

export async function recordConsent(access: ClinicAccess, id: string, input: { consentAt: string; consentMethod: string; consentNote?: string }) {
  if (!access.all) throw new LocatorError('Only admins can record consent.', 403)
  await requireListing(access, id)
  const consentAt = new Date(`${input.consentAt}T00:00:00Z`)
  if (Number.isNaN(consentAt.getTime()) || consentAt > new Date()) throw new LocatorError('Enter the date the clinic agreed (not in the future).')
  await getDb().update(clinicListings).set({ consentAt, consentById: access.userId, consentMethod: input.consentMethod, consentNote: input.consentNote || null, updatedAt: new Date(), updatedBy: access.userId }).where(eq(clinicListings.id, id))
  await logListingEvent(id, access.userId, 'consent_recorded', `${input.consentAt} · ${input.consentMethod}`)
}

export async function deleteListing(access: ClinicAccess, id: string) {
  if (!access.all) throw new LocatorError('Only admins can delete listings.', 403)
  const listing = await requireListing(access, id)
  await getDb().delete(clinicListings).where(eq(clinicListings.id, id))
  if (listing.status === 'published') waitUntil(revalidateWebsite('deleted'))
}

// ── CSV ──

export const CSV_COLUMNS = ['id', 'slug', 'name', 'status', 'address_line1', 'address_line2', 'city', 'state', 'postcode', 'country', 'country_code', 'lat', 'lng', 'phone', 'whatsapp', 'email', 'website', 'booking_url', 'hours', 'timezone', 'treatments', 'has_scanner', 'languages', 'partner_level', 'featured', 'description', 'doctor_ids', 'consent_date'] as const

export async function exportListingsCsv(access: ClinicAccess) {
  const db = getDb()
  const listings = await db.select().from(clinicListings).orderBy(clinicListings.countryCode, clinicListings.city, clinicListings.name)
  const ids = new Set((await listListings(access)).map((row) => row.id))
  const visible = listings.filter((listing) => ids.has(listing.id))
  const links = visible.length ? await db.select().from(clinicListingDoctors).where(inArray(clinicListingDoctors.listingId, visible.map((listing) => listing.id))) : []
  const rows = visible.map((l) => [
    l.id, l.slug, l.name, l.status, l.addressLine1, l.addressLine2, l.city, l.state, l.postcode, l.country, l.countryCode, l.lat, l.lng,
    l.phone, l.whatsapp, l.email, l.website, l.bookingUrl, formatHours(l.hours), l.timezone, l.treatments.join('|'), l.hasScanner ? 'yes' : 'no',
    l.languages.join('|'), l.partnerLevel, l.featured ? 'yes' : 'no', l.description,
    links.filter((link) => link.listingId === l.id).map((link) => link.doctorId).join('|'), l.consentAt?.toISOString().slice(0, 10) ?? null,
  ])
  return toCsv([[...CSV_COLUMNS], ...rows])
}

export function csvTemplate() {
  return toCsv([[...CSV_COLUMNS], ['', '', 'Smile Dental (Orchard)', '', '391 Orchard Rd', '#12-01', 'Singapore', '', '238859', 'Singapore', 'SG', '', '', '+65 6123 4567', '+65 9123 4567', 'front@example.com', 'https://example.com', '', 'Mon 09:00-13:00, 14:00-18:00; Sat 09:00-12:00', 'Asia/Singapore', 'clear_aligners|occlusal_positioner', 'yes', 'en|zh', 'certified', 'no', 'Short description', '', '']])
}

export interface ImportReport { created: number; updated: number; flagged: { row: number; name: string; problem: string }[] }

/**
 * Admin import. Rows without an id become drafts; rows with an id update that listing. Status and consent are never
 * changed by an import, so nothing is published from a file. Addresses that cannot be geocoded are flagged for review.
 */
export async function importListingsCsv(access: ClinicAccess, text: string): Promise<ImportReport> {
  if (!access.all) throw new LocatorError('Only admins can import listings.', 403)
  const [header, ...rows] = parseCsv(text)
  if (!header) throw new LocatorError('The file is empty.')
  const column = (name: string) => header.findIndex((cell) => cell.trim().toLowerCase() === name)
  if (column('name') < 0) throw new LocatorError('The first row must contain the column names (see the template).')
  if (rows.length > 1000) throw new LocatorError('Import at most 1,000 rows at a time.')
  const report: ImportReport = { created: 0, updated: 0, flagged: [] }
  for (const [index, cells] of rows.entries()) {
    const get = (name: string) => { const at = column(name); return at < 0 ? undefined : (cells[at] ?? '').trim() }
    const rowNumber = index + 2
    const name = get('name') ?? ''
    const problem = (message: string) => report.flagged.push({ row: rowNumber, name: name || '(no name)', problem: message })
    if (!name) { problem('Missing name.'); continue }
    const hours = get('hours') === undefined ? undefined : parseHours(get('hours')!)
    if (hours === null) { problem('Hours not understood; use e.g. "Mon 09:00-13:00, 14:00-18:00; Sat 09:00-12:00".'); continue }
    const list = (value: string | undefined) => value === undefined ? undefined : value.split('|').map((item) => item.trim()).filter(Boolean)
    const treatments = list(get('treatments'))
    if (treatments?.some((code) => !(CLINIC_TREATMENTS as readonly string[]).includes(code))) { problem(`Unknown treatment; use ${CLINIC_TREATMENTS.join(', ')}.`); continue }
    const level = get('partner_level')
    if (level && !(CLINIC_PARTNER_LEVELS as readonly string[]).includes(level)) { problem(`Unknown partner level; use ${CLINIC_PARTNER_LEVELS.join(' or ')}.`); continue }
    const yes = (value: string | undefined) => value === undefined ? undefined : /^(yes|y|true|1)$/i.test(value)
    const text = (value: string | undefined) => value === undefined ? undefined : value || null
    const countryCode = get('country_code')?.toUpperCase() || countryCodeFor(get('country')) || null
    const lat = get('lat') ? Number(get('lat')) : null
    const lng = get('lng') ? Number(get('lng')) : null
    if ((lat !== null && (Number.isNaN(lat) || Math.abs(lat) > 90)) || (lng !== null && (Number.isNaN(lng) || Math.abs(lng) > 180))) { problem('Latitude or longitude is not a number in range.'); continue }
    const doctorIds = list(get('doctor_ids'))?.map(Number).filter((value) => Number.isSafeInteger(value) && value > 0)
    const fields = {
      name, addressLine1: text(get('address_line1')), addressLine2: text(get('address_line2')), city: text(get('city')), state: text(get('state')),
      postcode: text(get('postcode')), country: text(get('country')), countryCode, phone: text(get('phone')), whatsapp: text(get('whatsapp')),
      email: text(get('email')), website: text(get('website')), bookingUrl: text(get('booking_url')), hours, timezone: text(get('timezone')),
      treatments, hasScanner: yes(get('has_scanner')), languages: list(get('languages')), partnerLevel: level === undefined ? undefined : level || null,
      featured: yes(get('featured')), description: text(get('description')),
    }
    const checked = listingPatchSchema.safeParse(Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)))
    if (!checked.success) { const issue = checked.error.issues[0]; problem(`${issue.path.join('.')}: ${issue.message}`); continue }
    const defined = checked.data
    const db = getDb()
    const id = get('id')
    let listingId: string
    try {
      if (id) {
        const [existing] = await db.select().from(clinicListings).where(eq(clinicListings.id, id))
        if (!existing) { problem(`No listing with id ${id}.`); continue }
        await updateListing(access, id, { ...defined, ...(lat !== null && lng !== null ? { lat, lng, pinMoved: true } : {}) } as ListingPatch)
        listingId = id
        report.updated += 1
      } else {
        listingId = await createListing(access, { name, doctorIds: [], address: fields.addressLine1, city: fields.city, country: fields.country, phone: fields.phone })
        await updateListing(access, listingId, { ...defined, slug: get('slug') ? slugify(get('slug')!) : undefined, ...(lat !== null && lng !== null ? { lat, lng, pinMoved: true } : {}) } as ListingPatch)
        report.created += 1
      }
    } catch (error) {
      problem(error instanceof Error ? error.message : 'Could not save this row.')
      continue
    }
    if (doctorIds?.length) await addDoctors(access, listingId, doctorIds).catch(() => problem('Some doctor ids were not linked.'))
    const [saved] = await db.select({ lat: clinicListings.lat, geocodeStatus: clinicListings.geocodeStatus }).from(clinicListings).where(eq(clinicListings.id, listingId))
    if (saved?.lat === null) problem(saved.geocodeStatus === 'failed' ? 'Address not found on the map: check it and place the pin.' : 'No address to place on the map.')
  }
  return report
}
