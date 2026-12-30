import { sql, type SQL } from 'drizzle-orm'

// Raw queries kept separate from the database client so tests can run them on in-memory Postgres.

function idList(ids: number[]) {
  return sql.join(ids.map((id) => sql`${id}`), sql`, `)
}

/** Listings a sales scope reaches: responsible for it, or assigned to one of its linked doctors. Null = everything. */
export function listingScopeSql(salesIds: number[] | null): SQL {
  if (salesIds === null) return sql`true`
  if (salesIds.length === 0) return sql`false`
  return sql`(l.sales_id IN (${idList(salesIds)}) OR EXISTS (
    SELECT 1 FROM clinic_listing_doctors ld JOIN sales_doctor_assignments sda ON sda.doctor_id = ld.doctor_id
    WHERE ld.listing_id = l.id AND sda.sales_id IN (${idList(salesIds)})
  ))`
}

/** The listing's responsible sales person: the one set on it, else the lowest-id sales person assigned to a linked doctor. */
export const ownerSalesSql = sql`coalesce(l.sales_id, (
  SELECT min(sda.sales_id) FROM clinic_listing_doctors ld JOIN sales_doctor_assignments sda ON sda.doctor_id = ld.doctor_id WHERE ld.listing_id = l.id
))`

const orderDates = sql`(
  SELECT o.date_sent AS at FROM orders o JOIN clinic_listing_doctors ld ON ld.doctor_id = o.submitted_by WHERE ld.listing_id = l.id
  UNION ALL
  SELECT coalesce(io.source_created_on::timestamptz, io.created_at) FROM idesign_orders io JOIN clinic_listing_doctors ld ON ld.doctor_id = io.doctor_account_id WHERE ld.listing_id = l.id
)`

export function listListingsQuery(salesIds: number[] | null, listingId?: string): SQL {
  return sql`
    SELECT l.id, l.slug, l.name, l.status, l.city, l.country, l.country_code AS "countryCode", l.partner_level AS "partnerLevel",
      l.consent_at AS "consentAt", l.last_verified_at AS "lastVerifiedAt", l.geocode_status AS "geocodeStatus",
      l.review_requested_at AS "reviewRequestedAt", l.lat, l.lng, l.sales_id AS "salesId", l.updated_at AS "updatedAt",
      ${ownerSalesSql} AS "ownerSalesId",
      (SELECT coalesce(nullif(s.full_name, ''), s.username) FROM admin_users s WHERE s.id = ${ownerSalesSql}) AS "ownerSalesName",
      coalesce((SELECT json_agg(json_build_object('id', d.id, 'name', coalesce(nullif(d.full_name, ''), d.username)) ORDER BY ld.position, d.id)
        FROM clinic_listing_doctors ld JOIN admin_users d ON d.id = ld.doctor_id WHERE ld.listing_id = l.id), '[]'::json) AS doctors,
      coalesce((SELECT json_agg(DISTINCT sda.sales_id) FROM clinic_listing_doctors ld JOIN sales_doctor_assignments sda ON sda.doctor_id = ld.doctor_id WHERE ld.listing_id = l.id), '[]'::json) AS "assignedSalesIds",
      (SELECT max(x.at) FROM ${orderDates} x) AS "lastOrderAt",
      (SELECT count(*)::int FROM ${orderDates} x WHERE x.at > now() - interval '12 months') AS "orders12"
    FROM clinic_listings l
    WHERE ${listingScopeSql(salesIds)} ${listingId ? sql`AND l.id = ${listingId}` : sql``}
    ORDER BY l.updated_at DESC
    LIMIT 2000`
}

/** Columns the website may see, selected from published listings with recorded consent and a map position only. */
export function publicListingsQuery(filters: { countryCode?: string; updatedSince?: Date } = {}): SQL {
  return sql`
    SELECT l.id, l.slug, l.name, l.status, l.consent_at AS "consentAt",
      l.address_line1 AS "addressLine1", l.address_line2 AS "addressLine2", l.city, l.state, l.postcode, l.country, l.country_code AS "countryCode",
      l.lat, l.lng, l.phone, l.whatsapp, l.email, l.website, l.booking_url AS "bookingUrl",
      l.hours, l.closures, l.timezone, l.treatments, l.has_scanner AS "hasScanner", l.languages,
      l.partner_level AS "partnerLevel", l.featured, l.description, l.logo_url AS "logoUrl", l.photos, l.updated_at AS "updatedAt"
    FROM clinic_listings l
    WHERE l.status = 'published' AND l.consent_at IS NOT NULL AND l.lat IS NOT NULL AND l.lng IS NOT NULL
      ${filters.countryCode ? sql`AND l.country_code = ${filters.countryCode}` : sql``}
      ${filters.updatedSince ? sql`AND l.updated_at >= ${filters.updatedSince.toISOString()}::timestamptz` : sql``}
    ORDER BY l.country_code, l.city, l.name`
}

/** Doctors opted in for display. Only the account's full name is used, never its username (which may be an email). */
export function publicDoctorsQuery(listingIds: string[]): SQL {
  if (listingIds.length === 0) return sql`SELECT NULL WHERE false`
  return sql`
    SELECT ld.listing_id AS "listingId", ld.show_publicly AS "showPublicly", ld.public_name AS "publicName",
      nullif(d.full_name, '') AS "accountName", ld.public_title AS "publicTitle", ld.photo_url AS "photoUrl", ld.position
    FROM clinic_listing_doctors ld JOIN admin_users d ON d.id = ld.doctor_id
    WHERE ld.show_publicly AND ld.listing_id IN (${sql.join(listingIds.map((id) => sql`${id}`), sql`, `)})`
}

/** Doctor accounts and their saved clinic addresses, as clinic candidates. */
export const candidateSourcesQuery = sql`
  SELECT d.id AS "doctorId", coalesce(nullif(d.full_name, ''), d.username) AS "doctorName", d.clinic_name AS "clinicName",
    d.address, d.city, d.country, d.phone, 'account' AS source
  FROM admin_users d WHERE d.role = 'doctor' AND d.is_active AND nullif(trim(d.clinic_name), '') IS NOT NULL
  UNION ALL
  SELECT d.id, coalesce(nullif(d.full_name, ''), d.username), c.name, c.address, d.city, d.country, d.phone, 'delivery'
  FROM doctor_clinics c JOIN admin_users d ON d.id = c.doctor_id WHERE d.role = 'doctor' AND d.is_active`

/** New enquiries for the reminder, with who to remind. */
export const staleEnquiriesQuery = sql`
  SELECT e.id, e.name, e.status, e.created_at AS "createdAt", e.last_reminded_at AS "lastRemindedAt", e.assigned_to AS "assignedTo",
    l.name AS "clinicName", a.email AS "assigneeEmail", a.username AS "assigneeUsername"
  FROM clinic_enquiries e
  LEFT JOIN clinic_listings l ON l.id = e.listing_id
  LEFT JOIN admin_users a ON a.id = e.assigned_to
  WHERE e.status = 'new' AND e.created_at < now() - interval '2 days'
  ORDER BY e.created_at
  LIMIT 500`
