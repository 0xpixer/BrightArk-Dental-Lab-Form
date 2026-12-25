import { enquiryFieldErrors, enquirySchema, newPublicId, normalizeEnquiry, publicClinicsQuerySchema, type PublicClinic } from './locator'
import { isValidLocatorKey, locatorKeyId } from './publicAuth'

// The website's two endpoints, written against injected dependencies so they are tested without a database.

export interface PublicDeps {
  configuredKey: string | undefined
  rateLimit: (scope: string, identity: string, limit: number, seconds: number) => Promise<boolean>
}

export interface ClinicsDeps extends PublicDeps {
  loadClinics: (filters: { countryCode?: string; updatedSince?: Date }) => Promise<PublicClinic[]>
}

export interface EnquiryDeps extends PublicDeps {
  listingIsPublished: (id: string) => Promise<boolean>
  saveEnquiry: (enquiry: ReturnType<typeof normalizeEnquiry> & { id: string }) => Promise<void>
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...headers } })

async function guard(request: Request, deps: PublicDeps, scope: string, limit: number) {
  const key = request.headers.get('x-locator-key')
  if (!isValidLocatorKey(key, deps.configuredKey)) return json({ error: 'Unauthorized' }, 401)
  if (!(await deps.rateLimit(scope, locatorKeyId(key!), limit, 60))) return json({ error: 'Too many requests' }, 429, { 'Retry-After': '60' })
  return null
}

export async function handleGetClinics(request: Request, deps: ClinicsDeps) {
  const denied = await guard(request, deps, 'clinics', 120)
  if (denied) return denied
  const params = Object.fromEntries(new URL(request.url).searchParams)
  const parsed = publicClinicsQuerySchema.safeParse({ country: params.country || undefined, updatedSince: params.updatedSince || undefined })
  if (!parsed.success) return json({ error: 'Invalid query', fields: enquiryFieldErrors(parsed.error) }, 400)
  const clinics = await deps.loadClinics({ countryCode: parsed.data.country, updatedSince: parsed.data.updatedSince ? new Date(parsed.data.updatedSince) : undefined })
  return json({ clinics })
}

export async function handlePostEnquiry(request: Request, deps: EnquiryDeps) {
  const denied = await guard(request, deps, 'enquiries', 30)
  if (denied) return denied
  if (Number(request.headers.get('content-length') ?? 0) > 20_000) return json({ error: 'Body too large' }, 413)
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON', fields: { body: 'Send a JSON object' } }, 400)
  }
  const parsed = enquirySchema.safeParse(body)
  if (!parsed.success) return json({ error: 'Invalid enquiry', fields: enquiryFieldErrors(parsed.error) }, 400)
  const enquiry = normalizeEnquiry(parsed.data)
  if (enquiry.listingId && !(await deps.listingIsPublished(enquiry.listingId))) {
    return json({ error: 'Invalid enquiry', fields: { clinicId: 'Unknown or unpublished clinic' } }, 400)
  }
  // The website limits per visitor; here we also stop the same contact flooding one inbox.
  const contact = enquiry.email ?? enquiry.phone!.replace(/[^0-9+]/g, '')
  if (!(await deps.rateLimit('contact', contact, 5, 24 * 3600))) return json({ error: 'Too many enquiries from this contact today' }, 429, { 'Retry-After': '3600' })
  const id = newPublicId('enq')
  await deps.saveEnquiry({ ...enquiry, id })
  return json({ id }, 201)
}
