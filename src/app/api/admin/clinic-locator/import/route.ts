import { importListingsCsv, LocatorError } from '@/lib/clinicLocator/mutations'
import { handle } from '@/lib/clinicLocator/route'
import { requireClinicAccess } from '@/lib/clinicLocator/server'

export const maxDuration = 300

/** Admins: CSV text in the body. Never publishes; flagged rows come back for review. */
export async function POST(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const text = await request.text()
    if (text.length > 2_000_000) throw new LocatorError('The file is too large (2 MB at most).', 413)
    return importListingsCsv(access, text)
  })
}
