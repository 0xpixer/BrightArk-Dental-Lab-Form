import { z } from 'zod'
import { geocodeAddress, geocodingConfigured } from '@/lib/clinicLocator/geocode'
import { LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { requireClinicAccess } from '@/lib/clinicLocator/server'

const schema = z.object({ address: z.string().trim().min(3).max(400), countryCode: z.string().regex(/^[A-Z]{2}$/).nullable().optional() })

/** "Find on map" in the editor: looks up a clinic address without saving. */
export async function POST(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  void access
  return handle(async () => {
    if (!geocodingConfigured()) throw new LocatorError('Address lookup is not set up yet (GOOGLE_GEOCODING_API_KEY). Drag the pin instead.', 503)
    const parsed = schema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    const result = await geocodeAddress(parsed.data.address, parsed.data.countryCode ?? null)
    if (!result) throw new LocatorError('Address not found. Check it, or drag the pin to the clinic.', 404)
    return result
  })
}
