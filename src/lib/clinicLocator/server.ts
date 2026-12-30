import { createHash } from 'node:crypto'
import { and, asc, desc, eq, inArray, lt, or, sql, type SQL } from 'drizzle-orm'
import { revalidateTag, unstable_cache } from 'next/cache'
import { NextResponse } from 'next/server'
import { waitUntil } from '@vercel/functions'
import { getDb } from '@/lib/db/client'
import { adminUsers, appSettings, clinicEnquiries, clinicEnquiryNotes, clinicListingDoctors, clinicListingEvents, clinicListings, salesDoctorAssignments } from '@/lib/db/schema'
import { requireSession } from '@/lib/admin/session'
import { getSalesScopeIds } from '@/lib/sales/access'
import { rateLimitQuery } from '@/lib/signup/store'
import { accountEmail, appLink, sendTransactionalEmail } from '@/lib/email'
import {
  buildClinicAccess, canAccessListing, DEFAULT_RETENTION_MONTHS, ENQUIRY_STATUS_LABEL, listingFlags, needsEnquiryReminder, retentionCutoff,
  SETTING_FALLBACK_OWNER, SETTING_RETENTION_MONTHS, suggestPartnerLevel, toPublicClinic, TREATMENT_LABEL,
  type ClinicAccess, type EnquiryStatus, type ListingFlag, type PublicDoctorRow, type PublicListingRow,
} from './locator'
import { candidateSourcesQuery, listListingsQuery, ownerSalesSql, publicDoctorsQuery, publicListingsQuery, staleEnquiriesQuery } from './queries'
import { groupClinicCandidates, type CandidateSource } from './candidates'
import { FINDER_CACHE_TAG } from './finder'

type Row = Record<string, unknown>
const asDate = (value: unknown) => (value === null || value === undefined ? null : value instanceof Date ? value : new Date(String(value)))
const asJson = <T>(value: unknown, fallback: T): T => (value === null || value === undefined ? fallback : typeof value === 'string' ? JSON.parse(value) as T : value as T)

// ── Access ──

export async function getClinicAccess(userId: number, role: string) {
  const scope = role === 'sales_director' ? await getSalesScopeIds(userId) : [userId]
  return buildClinicAccess(userId, role, scope)
}

export async function requireClinicAccess(): Promise<{ access: ClinicAccess; error: null } | { access: null; error: NextResponse }> {
  const { session, error } = await requireSession()
  if (error) return { access: null, error }
  const access = await getClinicAccess(Number(session!.user.id), session!.user.role)
  if (!access) return { access: null, error: NextResponse.json({ error: 'Forbidden' }, { status: 403 }) }
  return { access, error: null }
}

// ── Listings ──

export interface ListingSummary {
  id: string; slug: string; name: string; status: string; city: string | null; country: string | null; countryCode: string | null
  partnerLevel: string | null; suggestedLevel: string; lat: number | null; lng: number | null; salesId: number | null
  ownerSalesId: number | null; ownerSalesName: string | null; doctors: { id: number; name: string }[]; assignedSalesIds: number[]
  lastOrderAt: string | null; orders12: number; flags: ListingFlag[]; updatedAt: string; consentAt: string | null
}

function toSummary(row: Row): ListingSummary {
  const consentAt = asDate(row.consentAt)
  const lastOrderAt = asDate(row.lastOrderAt)
  const orders12 = Number(row.orders12 ?? 0)
  return {
    id: String(row.id), slug: String(row.slug), name: String(row.name), status: String(row.status),
    city: (row.city as string) ?? null, country: (row.country as string) ?? null, countryCode: (row.countryCode as string) ?? null,
    partnerLevel: (row.partnerLevel as string) ?? null, suggestedLevel: suggestPartnerLevel(orders12),
    lat: row.lat === null ? null : Number(row.lat), lng: row.lng === null ? null : Number(row.lng),
    salesId: row.salesId === null ? null : Number(row.salesId),
    ownerSalesId: row.ownerSalesId === null ? null : Number(row.ownerSalesId), ownerSalesName: (row.ownerSalesName as string) ?? null,
    doctors: asJson(row.doctors, []), assignedSalesIds: asJson<number[]>(row.assignedSalesIds, []).map(Number),
    lastOrderAt: lastOrderAt?.toISOString() ?? null, orders12,
    flags: listingFlags({ consentAt, lastVerifiedAt: asDate(row.lastVerifiedAt), geocodeStatus: String(row.geocodeStatus), reviewRequestedAt: asDate(row.reviewRequestedAt), status: String(row.status) }, lastOrderAt),
    updatedAt: asDate(row.updatedAt)!.toISOString(), consentAt: consentAt?.toISOString() ?? null,
  }
}

export async function listListings(access: ClinicAccess) {
  const result = await getDb().execute(listListingsQuery(access.all ? null : access.salesIds))
  return (result.rows as Row[]).map(toSummary)
}

export async function getListingSummary(access: ClinicAccess, id: string) {
  const result = await getDb().execute(listListingsQuery(access.all ? null : access.salesIds, id))
  const row = (result.rows as Row[])[0]
  return row ? toSummary(row) : null
}

/** The full listing for the editor, or null when it does not exist or is out of the user's scope. */
export async function getListingForEditor(access: ClinicAccess, id: string) {
  const summary = await getListingSummary(access, id)
  if (!summary || !canAccessListing(access, summary)) return null
  const db = getDb()
  const [listing] = await db.select().from(clinicListings).where(eq(clinicListings.id, id))
  if (!listing) return null
  const [doctors, events, consentBy] = await Promise.all([
    db.select({
      doctorId: clinicListingDoctors.doctorId, showPublicly: clinicListingDoctors.showPublicly, publicName: clinicListingDoctors.publicName,
      publicTitle: clinicListingDoctors.publicTitle, photoUrl: clinicListingDoctors.photoUrl, position: clinicListingDoctors.position,
      accountName: sql<string>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})`, clinicName: adminUsers.clinicName, address: adminUsers.address,
    }).from(clinicListingDoctors).innerJoin(adminUsers, eq(adminUsers.id, clinicListingDoctors.doctorId))
      .where(eq(clinicListingDoctors.listingId, id)).orderBy(asc(clinicListingDoctors.position), asc(clinicListingDoctors.doctorId)),
    db.select({ action: clinicListingEvents.action, detail: clinicListingEvents.detail, createdAt: clinicListingEvents.createdAt, actor: sql<string | null>`(SELECT coalesce(nullif(full_name, ''), username) FROM admin_users WHERE id = ${clinicListingEvents.actorId})` })
      .from(clinicListingEvents).where(eq(clinicListingEvents.listingId, id)).orderBy(desc(clinicListingEvents.createdAt)).limit(30),
    listing.consentById ? db.select({ name: sql<string>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})` }).from(adminUsers).where(eq(adminUsers.id, listing.consentById)) : Promise.resolve([]),
  ])
  return { listing, summary, doctors, events, consentByName: consentBy[0]?.name ?? null }
}

export async function logListingEvent(listingId: string, actorId: number, action: string, detail?: string | null) {
  await getDb().insert(clinicListingEvents).values({ listingId, actorId, action, detail: detail ?? null })
}

export async function uniqueSlug(base: string, exceptId?: string) {
  const rows = await getDb().select({ slug: clinicListings.slug, id: clinicListings.id }).from(clinicListings)
    .where(or(eq(clinicListings.slug, base), sql`${clinicListings.slug} LIKE ${`${base}-%`}`))
  const taken = new Set(rows.filter((row) => row.id !== exceptId).map((row) => row.slug))
  if (!taken.has(base)) return base
  for (let n = 2; n < 1000; n += 1) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`
  return `${base}-${Date.now()}`
}

/** Doctor accounts a user may link: all doctors for admins, assigned doctors for sales. */
export async function linkableDoctors(access: ClinicAccess) {
  const db = getDb()
  const base = db.selectDistinct({ id: adminUsers.id, name: sql<string>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})`, clinicName: adminUsers.clinicName, city: adminUsers.city, country: adminUsers.country })
    .from(adminUsers)
  const rows = access.all
    ? await base.where(and(eq(adminUsers.role, 'doctor'), eq(adminUsers.isActive, true))).orderBy(asc(adminUsers.fullName)).limit(3000)
    : await base.innerJoin(salesDoctorAssignments, eq(salesDoctorAssignments.doctorId, adminUsers.id))
      .where(and(eq(adminUsers.role, 'doctor'), inArray(salesDoctorAssignments.salesId, access.salesIds))).limit(3000)
  return rows
}

export async function salesPeople() {
  return getDb().select({ id: adminUsers.id, name: sql<string>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})`, role: adminUsers.role })
    .from(adminUsers).where(and(inArray(adminUsers.role, ['sales', 'sales_director', 'admin', 'superadmin']), eq(adminUsers.isActive, true))).orderBy(asc(adminUsers.fullName))
}

export async function listCandidates() {
  const db = getDb()
  const [sources, linked] = await Promise.all([
    db.execute(candidateSourcesQuery),
    db.select({ doctorId: clinicListingDoctors.doctorId }).from(clinicListingDoctors),
  ])
  return groupClinicCandidates(sources.rows as unknown as CandidateSource[], new Set(linked.map((row) => row.doctorId)))
}

// ── Website ──

export async function loadPublicClinics(filters: { countryCode?: string; updatedSince?: Date }) {
  const db = getDb()
  const listings = (await db.execute(publicListingsQuery(filters))).rows as Row[]
  const ids = listings.map((row) => String(row.id))
  const doctors = (await db.execute(publicDoctorsQuery(ids))).rows as unknown as PublicDoctorRow[]
  return listings.map((row) => toPublicClinic(normalizePublicRow(row), doctors)).filter((clinic) => clinic !== null)
}

export function normalizePublicRow(row: Row): PublicListingRow {
  return {
    ...(row as unknown as PublicListingRow),
    lat: row.lat === null ? null : Number(row.lat),
    lng: row.lng === null ? null : Number(row.lng),
    consentAt: asDate(row.consentAt),
    updatedAt: asDate(row.updatedAt)!,
    hours: asJson(row.hours, []), closures: asJson(row.closures, []), treatments: asJson(row.treatments, []), languages: asJson(row.languages, []), photos: asJson(row.photos, []),
  }
}

/** Atomic counter in signup_rate_limits; false when the limit is reached. Contact values are hashed, never stored. */
export async function takeRateLimit(scope: string, identity: string, limit: number, seconds: number) {
  const key = `locator:${scope}:${createHash('sha256').update(identity).digest('hex').slice(0, 32)}`
  const result = await getDb().execute(rateLimitQuery(key, limit, seconds))
  return result.rows.length > 0
}

/** Tells the website to rebuild its clinic cache, when it has given us an endpoint. Never throws. */
/** Published clinics for our own finder pages, cached for 15 minutes and refreshed when staff change a published listing. */
export const finderClinics = unstable_cache(() => loadPublicClinics({}), ['clinic-finder-v1'], { revalidate: 900, tags: [FINDER_CACHE_TAG] })

export async function listingIsPublished(id: string) {
  return (await getDb().select({ id: clinicListings.id }).from(clinicListings).where(and(eq(clinicListings.id, id), eq(clinicListings.status, 'published')))).length > 0
}

/** Saves a patient enquiry with its owner and emails the clinic and the owner in the background. */
export async function storeEnquiry(enquiry: Omit<typeof clinicEnquiries.$inferInsert, 'assignedTo'> & { id: string; listingId: string | null }) {
  const assignedTo = await resolveEnquiryOwner(enquiry.listingId)
  await getDb().insert(clinicEnquiries).values({ ...enquiry, assignedTo })
  waitUntil(notifyNewEnquiry({ ...enquiry, assignedTo } as Parameters<typeof notifyNewEnquiry>[0]).catch((error) => console.error('Clinic enquiry email failed', error instanceof Error ? error.message : error)))
}

export async function revalidateWebsite(reason: string) {
  try {
    revalidateTag(FINDER_CACHE_TAG)
  } catch {
    // Outside a request (scripts, tests) there is no cache to refresh.
  }
  const url = process.env.WEBSITE_REVALIDATE_URL
  if (!url) return false
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...(process.env.WEBSITE_REVALIDATE_SECRET ? { Authorization: `Bearer ${process.env.WEBSITE_REVALIDATE_SECRET}` } : {}) },
      body: JSON.stringify({ source: 'order-portal', resource: 'clinics', reason }),
      signal: AbortSignal.timeout(5000),
    })
    return response.ok
  } catch {
    return false
  }
}

// ── Settings ──

export async function getLocatorSettings() {
  const rows = await getDb().select().from(appSettings).where(inArray(appSettings.key, [SETTING_FALLBACK_OWNER, SETTING_RETENTION_MONTHS]))
  const value = (key: string) => rows.find((row) => row.key === key)?.value
  const fallback = Number(value(SETTING_FALLBACK_OWNER))
  const retention = Number(value(SETTING_RETENTION_MONTHS))
  return {
    fallbackOwnerId: Number.isSafeInteger(fallback) && fallback > 0 ? fallback : null,
    retentionMonths: Number.isSafeInteger(retention) && retention >= 1 ? retention : DEFAULT_RETENTION_MONTHS,
  }
}

export async function saveLocatorSetting(key: string, value: string, userId: number) {
  await getDb().insert(appSettings).values({ key, value, updatedBy: userId, updatedAt: new Date() })
    .onConflictDoUpdate({ target: appSettings.key, set: { value, updatedBy: userId, updatedAt: new Date() } })
}

// ── Enquiries ──

export function enquiryScopeSql(access: ClinicAccess): SQL {
  if (access.all) return sql`true`
  const ids = sql.join(access.salesIds.map((id) => sql`${id}`), sql`, `)
  return sql`(${clinicEnquiries.assignedTo} IN (${ids}) OR ${clinicEnquiries.listingId} IN (
    SELECT l.id FROM clinic_listings l WHERE l.sales_id IN (${ids}) OR EXISTS (
      SELECT 1 FROM clinic_listing_doctors ld JOIN sales_doctor_assignments sda ON sda.doctor_id = ld.doctor_id WHERE ld.listing_id = l.id AND sda.sales_id IN (${ids})
    )
  ))`
}

export async function listEnquiries(access: ClinicAccess, filters: { status?: EnquiryStatus } = {}) {
  return getDb().select({
    id: clinicEnquiries.id, listingId: clinicEnquiries.listingId, clinicName: clinicListings.name, name: clinicEnquiries.name,
    phone: clinicEnquiries.phone, email: clinicEnquiries.email, preferredContact: clinicEnquiries.preferredContact,
    treatment: clinicEnquiries.treatment, message: clinicEnquiries.message, consentText: clinicEnquiries.consentText, consentAt: clinicEnquiries.consentAt,
    pageUrl: clinicEnquiries.pageUrl, searchArea: clinicEnquiries.searchArea, locale: clinicEnquiries.locale, status: clinicEnquiries.status,
    assignedTo: clinicEnquiries.assignedTo, assigneeName: sql<string | null>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})`,
    createdAt: clinicEnquiries.createdAt, updatedAt: clinicEnquiries.updatedAt,
  }).from(clinicEnquiries)
    .leftJoin(clinicListings, eq(clinicListings.id, clinicEnquiries.listingId))
    .leftJoin(adminUsers, eq(adminUsers.id, clinicEnquiries.assignedTo))
    .where(and(enquiryScopeSql(access), filters.status ? eq(clinicEnquiries.status, filters.status) : undefined))
    .orderBy(desc(clinicEnquiries.createdAt)).limit(1000)
}

export async function enquiryNotes(enquiryIds: string[]) {
  if (enquiryIds.length === 0) return []
  return getDb().select({ id: clinicEnquiryNotes.id, enquiryId: clinicEnquiryNotes.enquiryId, body: clinicEnquiryNotes.body, createdAt: clinicEnquiryNotes.createdAt, author: sql<string | null>`coalesce(nullif(${adminUsers.fullName}, ''), ${adminUsers.username})` })
    .from(clinicEnquiryNotes).leftJoin(adminUsers, eq(adminUsers.id, clinicEnquiryNotes.authorId))
    .where(inArray(clinicEnquiryNotes.enquiryId, enquiryIds)).orderBy(asc(clinicEnquiryNotes.createdAt))
}

export async function canAccessEnquiry(access: ClinicAccess, id: string) {
  const rows = await getDb().select({ id: clinicEnquiries.id }).from(clinicEnquiries).where(and(eq(clinicEnquiries.id, id), enquiryScopeSql(access)))
  return rows.length > 0
}

async function accountContact(id: number | null) {
  if (!id) return null
  const [row] = await getDb().select({ email: adminUsers.email, username: adminUsers.username, name: adminUsers.fullName, isActive: adminUsers.isActive }).from(adminUsers).where(eq(adminUsers.id, id))
  return row && row.isActive ? { email: accountEmail(row), name: row.name || row.username } : null
}

/** Who owns a new enquiry: the clinic's responsible sales person, else the fallback owner from settings. */
export async function resolveEnquiryOwner(listingId: string | null) {
  if (listingId) {
    const result = await getDb().execute(sql`SELECT ${ownerSalesSql} AS owner FROM clinic_listings l WHERE l.id = ${listingId}`)
    const owner = Number((result.rows[0] as Row | undefined)?.owner)
    if (Number.isSafeInteger(owner) && owner > 0) return owner
  }
  return (await getLocatorSettings()).fallbackOwnerId
}

function enquiryLines(enquiry: { name: string; phone: string | null; email: string | null; preferredContact: string; treatment: string | null; message: string | null; searchArea: string | null }) {
  return [
    `Name: ${enquiry.name}`,
    enquiry.phone ? `Phone: ${enquiry.phone}` : null,
    enquiry.email ? `Email: ${enquiry.email}` : null,
    `Preferred contact: ${enquiry.preferredContact}`,
    enquiry.treatment ? `Treatment: ${TREATMENT_LABEL[enquiry.treatment as keyof typeof TREATMENT_LABEL] ?? enquiry.treatment}` : null,
    enquiry.searchArea ? `Area searched: ${enquiry.searchArea}` : null,
    enquiry.message ? `\nMessage:\n${enquiry.message}` : null,
  ].filter(Boolean).join('\n')
}

/** Emails the clinic (its enquiry address) and the owner. Failures are logged, never thrown. */
export async function notifyNewEnquiry(enquiry: { id: string; listingId: string | null; assignedTo: number | null; name: string; phone: string | null; email: string | null; preferredContact: string; treatment: string | null; message: string | null; searchArea: string | null }) {
  const listing = enquiry.listingId ? (await getDb().select({ name: clinicListings.name, email: clinicListings.email }).from(clinicListings).where(eq(clinicListings.id, enquiry.listingId)))[0] : undefined
  const owner = await accountContact(enquiry.assignedTo)
  const details = enquiryLines(enquiry)
  const link = appLink(`/admin/clinic-locator/enquiries?id=${enquiry.id}`)
  const sends: Promise<boolean>[] = []
  if (listing?.email) {
    sends.push(sendTransactionalEmail({
      to: listing.email,
      subject: `New patient enquiry from thebrightark.com: ${enquiry.name}`,
      text: `Hello ${listing.name},\n\nA patient asked to be contacted through the BrightArk clinic finder.\n\n${details}\n\nPlease contact them by their preferred method. Their details are shared with you only to answer this enquiry.\n\nBrightArk`,
    }))
  }
  if (owner?.email) {
    sends.push(sendTransactionalEmail({
      to: owner.email,
      subject: `Locator enquiry${listing ? ` for ${listing.name}` : ' (no clinic nearby)'}: ${enquiry.name}`,
      text: `${listing ? `Clinic: ${listing.name}${listing.email ? ' (emailed)' : ' (no enquiry email on the listing: please forward)'}` : 'No clinic: please connect this patient with a clinic.'}\n\n${details}\n\n${link ? `Open in the Order Portal: ${link}` : ''}`,
    }))
  }
  const results = await Promise.all(sends)
  if (results.some((ok) => !ok) || sends.length === 0) console.error('Clinic enquiry notification incomplete', { id: enquiry.id, sent: results.filter(Boolean).length, attempted: sends.length })
}

/** Daily: remind owners about enquiries still New after 2 working days; delete enquiries past the retention period. */
export async function runEnquiryMaintenance(now = new Date()) {
  const db = getDb()
  const settings = await getLocatorSettings()
  const fallback = await accountContact(settings.fallbackOwnerId)
  const stale = ((await db.execute(staleEnquiriesQuery)).rows as Row[])
    .map((row) => ({ id: String(row.id), name: String(row.name), status: String(row.status), createdAt: asDate(row.createdAt)!, lastRemindedAt: asDate(row.lastRemindedAt), clinicName: (row.clinicName as string) ?? null, email: (row.assigneeEmail as string) || ((row.assigneeUsername as string)?.includes('@') ? row.assigneeUsername as string : null) }))
    .filter((row) => needsEnquiryReminder(row, now))
  const byRecipient = new Map<string, typeof stale>()
  for (const row of stale) {
    const to = row.email ?? fallback?.email
    if (!to) continue
    byRecipient.set(to, [...(byRecipient.get(to) ?? []), row])
  }
  let reminded = 0
  for (const [to, rows] of byRecipient) {
    const lines = rows.map((row) => `- ${row.name}${row.clinicName ? ` · ${row.clinicName}` : ' · no clinic'} · received ${row.createdAt.toISOString().slice(0, 10)}`).join('\n')
    const link = appLink('/admin/clinic-locator/enquiries?status=new')
    const ok = await sendTransactionalEmail({ to, subject: `${rows.length} locator ${rows.length === 1 ? 'enquiry is' : 'enquiries are'} still New`, text: `These patient enquiries have had no follow-up for 2 working days:\n\n${lines}\n\nPlease contact them and update their status (${ENQUIRY_STATUS_LABEL.contacted}, ${ENQUIRY_STATUS_LABEL.appointment_booked} …).${link ? `\n\n${link}` : ''}` })
    if (ok) {
      reminded += rows.length
      await db.update(clinicEnquiries).set({ lastRemindedAt: now }).where(inArray(clinicEnquiries.id, rows.map((row) => row.id)))
    }
  }
  const deleted = await db.delete(clinicEnquiries).where(lt(clinicEnquiries.createdAt, retentionCutoff(settings.retentionMonths, now))).returning({ id: clinicEnquiries.id })
  return { reminded, deleted: deleted.length }
}
