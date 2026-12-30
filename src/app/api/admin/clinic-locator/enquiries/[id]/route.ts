import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { clinicEnquiries, clinicEnquiryNotes } from '@/lib/db/schema'
import { enquiryPatchSchema, ENQUIRY_STATUS_LABEL } from '@/lib/clinicLocator/locator'
import { LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { canAccessEnquiry, requireClinicAccess } from '@/lib/clinicLocator/server'

type Context = { params: { id: string } }

export async function PATCH(request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    if (!(await canAccessEnquiry(access, params.id))) throw new LocatorError('Enquiry not found.', 404)
    const parsed = enquiryPatchSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    if (parsed.data.assignedTo !== undefined && !access.all && parsed.data.assignedTo !== null && !access.salesIds.includes(parsed.data.assignedTo)) {
      throw new LocatorError('You can assign enquiries to yourself or your team only.', 403)
    }
    const db = getDb()
    await db.update(clinicEnquiries).set({ ...parsed.data, updatedAt: new Date() }).where(eq(clinicEnquiries.id, params.id))
    if (parsed.data.status) await db.insert(clinicEnquiryNotes).values({ enquiryId: params.id, authorId: access.userId, body: `Status: ${ENQUIRY_STATUS_LABEL[parsed.data.status]}` })
  })
}

/** Deletes the enquiry and its notes for good (a patient's deletion request). Admins only. */
export async function DELETE(_request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    if (!access.all) throw new LocatorError('Only admins can delete enquiries.', 403)
    const deleted = await getDb().delete(clinicEnquiries).where(eq(clinicEnquiries.id, params.id)).returning({ id: clinicEnquiries.id })
    if (!deleted.length) throw new LocatorError('Enquiry not found.', 404)
  })
}
