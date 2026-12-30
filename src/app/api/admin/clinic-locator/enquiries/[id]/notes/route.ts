import { z } from 'zod'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { clinicEnquiries, clinicEnquiryNotes } from '@/lib/db/schema'
import { LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { canAccessEnquiry, requireClinicAccess } from '@/lib/clinicLocator/server'

const schema = z.object({ body: z.string().trim().min(1).max(4000) })

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    if (!(await canAccessEnquiry(access, params.id))) throw new LocatorError('Enquiry not found.', 404)
    const parsed = schema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    const db = getDb()
    await db.insert(clinicEnquiryNotes).values({ enquiryId: params.id, authorId: access.userId, body: parsed.data.body })
    await db.update(clinicEnquiries).set({ updatedAt: new Date() }).where(eq(clinicEnquiries.id, params.id))
  })
}
