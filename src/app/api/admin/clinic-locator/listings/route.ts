import { z } from 'zod'
import { createListing, LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { listListings, requireClinicAccess } from '@/lib/clinicLocator/server'

export async function GET() {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => ({ listings: await listListings(access) }))
}

const createSchema = z.object({
  name: z.string().trim().min(1).max(160),
  doctorIds: z.array(z.number().int().positive()).max(30).default([]),
  address: z.string().trim().max(300).nullable().optional(),
  city: z.string().trim().max(120).nullable().optional(),
  country: z.string().trim().max(80).nullable().optional(),
  phone: z.string().trim().max(40).nullable().optional(),
})

export async function POST(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const parsed = createSchema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    return { id: await createListing(access, parsed.data) }
  })
}
