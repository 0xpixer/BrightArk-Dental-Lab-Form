import { handleGetClinics } from '@/lib/clinicLocator/publicHandlers'
import { loadPublicClinics, takeRateLimit } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

/** Published clinics for thebrightark.com (server-to-server, X-Locator-Key). Contract: docs/clinic-locator-reply.md. */
export async function GET(request: Request) {
  return handleGetClinics(request, { configuredKey: process.env.CLINIC_LOCATOR_API_KEY, rateLimit: takeRateLimit, loadClinics: loadPublicClinics })
}
