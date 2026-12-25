import { waitUntil } from '@vercel/functions'
import { and, eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { clinicEnquiries, clinicListings } from '@/lib/db/schema'
import { handlePostEnquiry } from '@/lib/clinicLocator/publicHandlers'
import { notifyNewEnquiry, resolveEnquiryOwner, takeRateLimit } from '@/lib/clinicLocator/server'

export const dynamic = 'force-dynamic'

/** A patient enquiry from the website locator (server-to-server, X-Locator-Key). */
export async function POST(request: Request) {
  return handlePostEnquiry(request, {
    configuredKey: process.env.CLINIC_LOCATOR_API_KEY,
    rateLimit: takeRateLimit,
    listingIsPublished: async (id) => (await getDb().select({ id: clinicListings.id }).from(clinicListings).where(and(eq(clinicListings.id, id), eq(clinicListings.status, 'published')))).length > 0,
    saveEnquiry: async (enquiry) => {
      const assignedTo = await resolveEnquiryOwner(enquiry.listingId)
      await getDb().insert(clinicEnquiries).values({ ...enquiry, assignedTo })
      waitUntil(notifyNewEnquiry({ ...enquiry, assignedTo }).catch((error) => console.error('Clinic enquiry email failed', error instanceof Error ? error.message : error)))
    },
  })
}
