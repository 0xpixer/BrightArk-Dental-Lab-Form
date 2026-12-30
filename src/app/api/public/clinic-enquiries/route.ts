import { handlePostEnquiry } from '@/lib/clinicLocator/publicHandlers'
import { listingIsPublished, storeEnquiry, takeRateLimit } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

/** A patient enquiry from the website locator (server-to-server, X-Locator-Key). */
export async function POST(request: Request) {
  return handlePostEnquiry(request, {
    configuredKey: process.env.CLINIC_LOCATOR_API_KEY,
    rateLimit: takeRateLimit,
    listingIsPublished,
    saveEnquiry: storeEnquiry,
  })
}
