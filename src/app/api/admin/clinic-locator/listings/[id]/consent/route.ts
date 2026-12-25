import { consentSchema } from '@/lib/clinicLocator/locator'
import { LocatorError, recordConsent } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { requireClinicAccess } from '@/lib/clinicLocator/server'

/** Admins record when and how the clinic agreed to be listed; who confirmed is the signed-in admin. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const parsed = consentSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    await recordConsent(access, params.id, parsed.data)
  })
}
