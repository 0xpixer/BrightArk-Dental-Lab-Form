import { z } from 'zod'
import { addDoctors, LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { requireClinicAccess } from '@/lib/clinicLocator/server'

const schema = z.object({ doctorIds: z.array(z.number().int().positive()).min(1).max(30) })

/** Adds a candidate's doctors to an existing listing. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const parsed = schema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    await addDoctors(access, params.id, parsed.data.doctorIds)
  })
}
