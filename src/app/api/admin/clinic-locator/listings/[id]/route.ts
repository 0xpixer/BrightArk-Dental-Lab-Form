import { listingActionSchema, listingPatchSchema } from '@/lib/clinicLocator/locator'
import { applyListingAction, deleteListing, LocatorError, updateListing } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { getListingForEditor, requireClinicAccess } from '@/lib/clinicLocator/server'

type Context = { params: { id: string } }

export async function GET(_request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const data = await getListingForEditor(access, params.id)
    if (!data) throw new LocatorError('Listing not found.', 404)
    return data
  })
}

/** Saves editor fields. */
export async function PATCH(request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const parsed = listingPatchSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    await updateListing(access, params.id, parsed.data)
  })
}

/** publish | hide | draft | request_review | clear_consent */
export async function POST(request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const parsed = listingActionSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    await applyListingAction(access, params.id, parsed.data.action)
  })
}

/** Permanent; the editor confirms first. Enquiries keep their record with no clinic. */
export async function DELETE(_request: Request, { params }: Context) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(() => deleteListing(access, params.id))
}
