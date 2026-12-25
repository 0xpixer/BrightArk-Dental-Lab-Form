import { z } from 'zod'
import type { ClinicClosure, ClinicHoursRange } from '@/lib/db/schema'

// Fixed lists agreed with the website (display labels are the website's own).
export const CLINIC_TREATMENTS = ['clear_aligners', 'occlusal_positioner', 'lab_restorations'] as const
export const CLINIC_PARTNER_LEVELS = ['certified', 'premier'] as const
export const CLINIC_LISTING_STATUSES = ['draft', 'published', 'hidden'] as const
export const ENQUIRY_STATUSES = ['new', 'contacted', 'appointment_booked', 'converted', 'lost', 'spam'] as const
export const PREFERRED_CONTACTS = ['phone', 'whatsapp', 'email'] as const
/** ISO 639-1 codes offered in the editor; the API accepts any two-letter code staff saved. */
export const CLINIC_LANGUAGES = ['en', 'zh', 'ms', 'ta', 'id', 'th', 'vi', 'ja', 'ko', 'hi', 'tl', 'es', 'fr', 'de'] as const

export const TREATMENT_LABEL: Record<(typeof CLINIC_TREATMENTS)[number], string> = {
  clear_aligners: 'Clear aligners',
  occlusal_positioner: 'Occlusal positioner',
  lab_restorations: 'Lab restorations',
}
export const ENQUIRY_STATUS_LABEL: Record<EnquiryStatus, string> = {
  new: 'New', contacted: 'Contacted', appointment_booked: 'Appointment booked', converted: 'Converted', lost: 'Lost', spam: 'Spam',
}
/** Launch markets first; staff can type any ISO code. */
export const CLINIC_COUNTRIES: Record<string, string> = { SG: 'Singapore', ID: 'Indonesia', TH: 'Thailand', VN: 'Vietnam', MY: 'Malaysia', PH: 'Philippines' }
export const DEFAULT_TIMEZONE: Record<string, string> = { SG: 'Asia/Singapore', ID: 'Asia/Jakarta', TH: 'Asia/Bangkok', VN: 'Asia/Ho_Chi_Minh', MY: 'Asia/Kuala_Lumpur', PH: 'Asia/Manila' }

export type ClinicListingStatus = (typeof CLINIC_LISTING_STATUSES)[number]
export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number]
export type PartnerLevel = (typeof CLINIC_PARTNER_LEVELS)[number]

/** Orders in the last 12 months at or above which the editor suggests Premier. */
export const PREMIER_ORDER_THRESHOLD = 20
/** Months without an order before a listing is flagged (never hidden automatically). */
export const STALE_ORDER_MONTHS = 12
/** Months after the last check before staff are asked to re-verify hours and phone numbers. */
export const VERIFY_EVERY_MONTHS = 6
export const DEFAULT_RETENTION_MONTHS = 24
export const SETTING_FALLBACK_OWNER = 'clinic_locator.fallback_owner_id'
export const SETTING_RETENTION_MONTHS = 'clinic_locator.retention_months'

// ── Access ──

export function canViewClinicLocator(role: string) {
  return ['superadmin', 'admin', 'sales_director', 'sales'].includes(role)
}
/** Only admins publish, hide, delete, import and record consent on any listing. Sales edit their own and ask for publishing. */
export function canPublishClinics(role: string) {
  return role === 'superadmin' || role === 'admin'
}

export interface ClinicAccess { userId: number; role: string; all: boolean; salesIds: number[] }

export function buildClinicAccess(userId: number, role: string, salesScopeIds: number[]): ClinicAccess | null {
  if (!canViewClinicLocator(role)) return null
  const all = canPublishClinics(role)
  return { userId, role, all, salesIds: all ? [] : [...new Set([userId, ...salesScopeIds])] }
}

/** A sales person reaches a listing they are responsible for, or one whose linked doctor is assigned to them. */
export function canAccessListing(access: ClinicAccess, listing: { salesId: number | null; assignedSalesIds: number[] }) {
  if (access.all) return true
  if (listing.salesId !== null && access.salesIds.includes(listing.salesId)) return true
  return listing.assignedSalesIds.some((id) => access.salesIds.includes(id))
}

// ── Listing rules ──

export function slugify(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'clinic'
}

export interface PublishCheckInput {
  name: string | null
  addressLine1: string | null
  city: string | null
  countryCode: string | null
  lat: number | null
  lng: number | null
  consentAt: Date | null
}

/** Why a listing cannot be published yet; empty when it can. The database enforces consent and coordinates too. */
export function publishBlockers(listing: PublishCheckInput): string[] {
  const blockers: string[] = []
  if (!listing.consentAt) blockers.push('Record the clinic’s consent to be listed.')
  if (!listing.name?.trim()) blockers.push('Add the clinic name.')
  if (!listing.addressLine1?.trim() || !listing.city?.trim()) blockers.push('Add the public address and city.')
  if (!listing.countryCode || !/^[A-Z]{2}$/.test(listing.countryCode)) blockers.push('Choose the country.')
  if (listing.lat === null || listing.lng === null) blockers.push('Place the map pin (geocode the address or drag the pin).')
  return blockers
}

export function suggestPartnerLevel(ordersLast12Months: number): PartnerLevel {
  return ordersLast12Months >= PREMIER_ORDER_THRESHOLD ? 'premier' : 'certified'
}

function monthsAgo(now: Date, months: number) {
  const date = new Date(now)
  date.setUTCMonth(date.getUTCMonth() - months)
  return date
}

export type ListingFlag = 'no_consent' | 'no_orders' | 'not_verified' | 'geocode_failed' | 'review_requested'

export function listingFlags(listing: { consentAt: Date | null; lastVerifiedAt: Date | null; geocodeStatus: string; reviewRequestedAt: Date | null; status: string }, lastOrderAt: Date | null, now = new Date()): ListingFlag[] {
  const flags: ListingFlag[] = []
  if (!listing.consentAt) flags.push('no_consent')
  if (!lastOrderAt || lastOrderAt < monthsAgo(now, STALE_ORDER_MONTHS)) flags.push('no_orders')
  if (!listing.lastVerifiedAt || listing.lastVerifiedAt < monthsAgo(now, VERIFY_EVERY_MONTHS)) flags.push('not_verified')
  if (listing.geocodeStatus === 'failed') flags.push('geocode_failed')
  if (listing.reviewRequestedAt && listing.status !== 'published') flags.push('review_requested')
  return flags
}

export const FLAG_LABEL: Record<ListingFlag, string> = {
  no_consent: 'No consent',
  no_orders: `No orders ${STALE_ORDER_MONTHS} mo`,
  not_verified: `Not verified ${VERIFY_EVERY_MONTHS} mo`,
  geocode_failed: 'Address not found',
  review_requested: 'Publish requested',
}

// ── Editor input ──

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM')
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null).nullable().optional()
const optionalUrl = z.string().trim().max(500).transform((value) => value || null).nullable().optional()
  .refine((value) => !value || /^https:\/\//i.test(value), 'Use an https:// link')

export const hoursSchema = z.array(z.object({ day: z.number().int().min(0).max(6), open: time, close: time }))
  .max(28)
  .refine((ranges) => ranges.every((range) => range.open < range.close), 'Each closing time must be after its opening time')
  .refine((ranges) => {
    for (let day = 0; day < 7; day += 1) {
      const sorted = ranges.filter((range) => range.day === day).sort((a, b) => a.open.localeCompare(b.open))
      for (let i = 1; i < sorted.length; i += 1) if (sorted[i].open < sorted[i - 1].close) return false
    }
    return true
  }, 'Time ranges on the same day overlap')

export const closuresSchema = z.array(z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), note: z.string().trim().max(120).transform((value) => value || null).nullable() })).max(60)

export const listingPatchSchema = z.object({
  name: z.string().trim().min(1).max(160),
  slug: z.string().trim().max(80).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Lower-case letters, digits and dashes'),
  addressLine1: optionalText(200),
  addressLine2: optionalText(200),
  city: optionalText(120),
  state: optionalText(120),
  postcode: optionalText(20),
  country: optionalText(80),
  countryCode: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/).nullable().optional(),
  lat: z.number().min(-90).max(90).nullable(),
  lng: z.number().min(-180).max(180).nullable(),
  /** True when staff dragged the pin: keep it instead of geocoding the address again. */
  pinMoved: z.boolean().optional(),
  phone: optionalText(40),
  whatsapp: optionalText(40),
  email: z.string().trim().max(200).transform((value) => value || null).nullable().optional().refine((value) => !value || z.string().email().safeParse(value).success, 'Enter a valid email'),
  website: optionalUrl,
  bookingUrl: optionalUrl,
  hours: hoursSchema,
  closures: closuresSchema,
  timezone: optionalText(60),
  treatments: z.array(z.enum(CLINIC_TREATMENTS)).max(CLINIC_TREATMENTS.length),
  hasScanner: z.boolean(),
  languages: z.array(z.string().regex(/^[a-z]{2}$/)).max(20),
  partnerLevel: z.enum(CLINIC_PARTNER_LEVELS).nullable(),
  featured: z.boolean(),
  description: optionalText(1200),
  logoUrl: optionalUrl,
  photos: z.array(z.string().url().refine((value) => value.startsWith('https://'))).max(12),
  salesId: z.number().int().positive().nullable(),
  internalNotes: optionalText(4000),
  doctors: z.array(z.object({
    doctorId: z.number().int().positive(),
    showPublicly: z.boolean(),
    publicName: optionalText(120),
    publicTitle: optionalText(120),
    photoUrl: optionalUrl,
  })).max(30),
  markVerified: z.boolean().optional(),
}).partial()

export type ListingPatch = z.infer<typeof listingPatchSchema>

/** Fields only admins may change: who is responsible, the partner badge and the featured boost. */
export const ADMIN_ONLY_FIELDS = ['salesId', 'partnerLevel', 'featured'] as const

export const consentSchema = z.object({
  consentAt: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  consentMethod: z.string().trim().min(1).max(60),
  consentNote: z.string().trim().max(500).optional(),
})

export const listingActionSchema = z.object({ action: z.enum(['publish', 'hide', 'draft', 'request_review', 'clear_consent']) })

/** Whether a saved address differs from the one coordinates were found for. */
export function addressChanged(before: AddressParts, after: AddressParts) {
  return formatAddress(before) !== formatAddress(after)
}

export interface AddressParts { addressLine1: string | null; addressLine2: string | null; city: string | null; state: string | null; postcode: string | null; country: string | null; countryCode: string | null }

export function formatAddress(parts: AddressParts) {
  return [parts.addressLine1, parts.addressLine2, parts.city, parts.state, parts.postcode, parts.country || parts.countryCode]
    .map((value) => value?.trim()).filter(Boolean).join(', ')
}

// ── Public API shape (the contract in docs/clinic-locator-reply.md) ──

export interface PublicClinic {
  id: string
  slug: string
  name: string
  address: { line1: string | null; line2: string | null; city: string | null; state: string | null; postcode: string | null; country: string | null; countryCode: string | null }
  lat: number
  lng: number
  phone: string | null
  whatsapp: string | null
  email: string | null
  website: string | null
  bookingUrl: string | null
  hours: ClinicHoursRange[]
  closures: ClinicClosure[]
  timezone: string | null
  treatments: string[]
  hasScanner: boolean
  languages: string[]
  partnerLevel: string | null
  featured: boolean
  description: string | null
  logoUrl: string | null
  photos: string[]
  doctors: { name: string; title: string | null; photoUrl: string | null }[]
  updatedAt: string
}

export interface PublicListingRow {
  id: string; slug: string; name: string; status: string; consentAt: Date | null
  addressLine1: string | null; addressLine2: string | null; city: string | null; state: string | null; postcode: string | null; country: string | null; countryCode: string | null
  lat: number | null; lng: number | null
  phone: string | null; whatsapp: string | null; email: string | null; website: string | null; bookingUrl: string | null
  hours: ClinicHoursRange[] | null; closures: ClinicClosure[] | null; timezone: string | null
  treatments: string[] | null; hasScanner: boolean; languages: string[] | null
  partnerLevel: string | null; featured: boolean; description: string | null; logoUrl: string | null; photos: string[] | null
  updatedAt: Date
}

export interface PublicDoctorRow { listingId: string; showPublicly: boolean; publicName: string | null; accountName: string | null; publicTitle: string | null; photoUrl: string | null; position: number }

export function isPubliclyVisible(row: Pick<PublicListingRow, 'status' | 'consentAt' | 'lat' | 'lng'>) {
  return row.status === 'published' && row.consentAt !== null && row.lat !== null && row.lng !== null
}

/**
 * Builds one clinic for the website from an explicit allow-list of fields, so internal fields
 * (consent details, notes, sales person, delivery addresses) can never leak by being added to the row.
 * Returns null for anything that is not published with consent.
 */
export function toPublicClinic(row: PublicListingRow, doctors: PublicDoctorRow[]): PublicClinic | null {
  if (!isPubliclyVisible(row)) return null
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    address: { line1: row.addressLine1, line2: row.addressLine2, city: row.city, state: row.state, postcode: row.postcode, country: row.country, countryCode: row.countryCode },
    lat: row.lat!,
    lng: row.lng!,
    phone: row.phone,
    whatsapp: row.whatsapp,
    email: row.email,
    website: row.website,
    bookingUrl: row.bookingUrl,
    hours: (row.hours ?? []).map(({ day, open, close }) => ({ day, open, close })),
    closures: (row.closures ?? []).map(({ date, note }) => ({ date, note })),
    timezone: row.timezone,
    treatments: [...(row.treatments ?? [])].filter((code) => (CLINIC_TREATMENTS as readonly string[]).includes(code)),
    hasScanner: row.hasScanner,
    languages: [...(row.languages ?? [])],
    partnerLevel: row.partnerLevel && (CLINIC_PARTNER_LEVELS as readonly string[]).includes(row.partnerLevel) ? row.partnerLevel : null,
    featured: row.featured,
    description: row.description,
    logoUrl: row.logoUrl,
    photos: [...(row.photos ?? [])],
    doctors: doctors
      .filter((doctor) => doctor.listingId === row.id && doctor.showPublicly)
      .sort((a, b) => a.position - b.position)
      .map((doctor) => ({ name: (doctor.publicName || doctor.accountName || '').trim(), title: doctor.publicTitle, photoUrl: doctor.photoUrl }))
      .filter((doctor) => doctor.name),
    updatedAt: row.updatedAt.toISOString(),
  }
}

export const publicClinicsQuerySchema = z.object({
  country: z.string().trim().toUpperCase().regex(/^[A-Z]{2}$/, 'Use an ISO 3166-1 alpha-2 code').optional(),
  updatedSince: z.string().trim().refine((value) => !Number.isNaN(Date.parse(value)), 'Use an ISO 8601 date').optional(),
})

// ── Enquiries ──

const enquiryText = (max: number) => z.string().trim().max(max)

export const enquirySchema = z.object({
  clinicId: z.string().trim().max(40).nullable(),
  name: enquiryText(120).min(1, 'Required'),
  phone: enquiryText(40).regex(/^\+?[0-9 ()-]{6,}$/, 'Enter a phone number with country code').or(z.literal('')).nullable().optional(),
  email: enquiryText(200).email('Enter a valid email').or(z.literal('')).nullable().optional(),
  preferredContact: z.enum(PREFERRED_CONTACTS),
  treatment: z.enum(CLINIC_TREATMENTS).or(z.literal('')).nullable().optional(),
  message: enquiryText(2000).nullable().optional(),
  consent: z.literal(true, { errorMap: () => ({ message: 'Consent is required' }) }),
  consentText: enquiryText(1000).min(1, 'Required'),
  pageUrl: enquiryText(500).nullable().optional(),
  searchArea: enquiryText(120).nullable().optional(),
  locale: enquiryText(20).nullable().optional(),
}).superRefine((value, ctx) => {
  if (!value.phone && !value.email) ctx.addIssue({ code: 'custom', path: ['email'], message: 'Give a phone number or an email' })
  if ((value.preferredContact === 'phone' || value.preferredContact === 'whatsapp') && !value.phone) ctx.addIssue({ code: 'custom', path: ['phone'], message: 'Required for this contact method' })
  if (value.preferredContact === 'email' && !value.email) ctx.addIssue({ code: 'custom', path: ['email'], message: 'Required for this contact method' })
  // The website must only send a coarse area, never coordinates.
  if (value.searchArea && /-?\d{1,3}\.\d{3,}\s*,\s*-?\d{1,3}\.\d{3,}/.test(value.searchArea)) ctx.addIssue({ code: 'custom', path: ['searchArea'], message: 'Send a coarse area, not coordinates' })
})

export type EnquiryInput = z.infer<typeof enquirySchema>

/** `{ field: message }` for a 400 response. */
export function enquiryFieldErrors(error: z.ZodError) {
  const fields: Record<string, string> = {}
  for (const issue of error.issues) {
    const key = issue.path.join('.') || 'body'
    if (!fields[key]) fields[key] = issue.message
  }
  return fields
}

export function normalizeEnquiry(input: EnquiryInput) {
  return {
    listingId: input.clinicId || null,
    name: input.name,
    phone: input.phone || null,
    email: input.email ? input.email.toLowerCase() : null,
    preferredContact: input.preferredContact,
    treatment: input.treatment || null,
    message: input.message || null,
    consentText: input.consentText,
    pageUrl: input.pageUrl || null,
    searchArea: input.searchArea || null,
    locale: input.locale || null,
  }
}

export const enquiryPatchSchema = z.object({
  status: z.enum(ENQUIRY_STATUSES).optional(),
  assignedTo: z.number().int().positive().nullable().optional(),
})

/** Adds working days (Monday to Friday) in UTC. */
export function addWorkingDays(from: Date, days: number) {
  const date = new Date(from)
  let added = 0
  while (added < days) {
    date.setUTCDate(date.getUTCDate() + 1)
    const day = date.getUTCDay()
    if (day !== 0 && day !== 6) added += 1
  }
  return date
}

/** New enquiries older than 2 working days need a reminder, at most once a day. */
export function needsEnquiryReminder(enquiry: { status: string; createdAt: Date; lastRemindedAt: Date | null }, now = new Date()) {
  if (enquiry.status !== 'new') return false
  if (addWorkingDays(enquiry.createdAt, 2) > now) return false
  return !enquiry.lastRemindedAt || now.getTime() - enquiry.lastRemindedAt.getTime() >= 20 * 60 * 60 * 1000
}

export function retentionCutoff(months: number, now = new Date()) {
  return monthsAgo(now, Math.max(1, Math.floor(months)))
}

export function newPublicId(prefix: 'clc' | 'enq') {
  const bytes = crypto.getRandomValues(new Uint8Array(10))
  return `${prefix}_${Array.from(bytes, (byte) => byte.toString(36).padStart(2, '0')).join('').slice(0, 16)}`
}
