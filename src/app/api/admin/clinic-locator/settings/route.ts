import { z } from 'zod'
import { SETTING_FALLBACK_OWNER, SETTING_RETENTION_MONTHS } from '@/lib/clinicLocator/locator'
import { LocatorError } from '@/lib/clinicLocator/mutations'
import { handle, readJson, zodMessage } from '@/lib/clinicLocator/route'
import { requireClinicAccess, saveLocatorSetting } from '@/lib/clinicLocator/server'

const schema = z.object({ fallbackOwnerId: z.number().int().positive().nullable().optional(), retentionMonths: z.number().int().min(1).max(120).optional() })

/** Admins: who owns no-clinic enquiries, and how long enquiries are kept. */
export async function PATCH(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    if (!access.all) throw new LocatorError('Only admins can change locator settings.', 403)
    const parsed = schema.safeParse(await readJson(request))
    if (!parsed.success) throw new LocatorError(zodMessage(parsed.error))
    if (parsed.data.fallbackOwnerId !== undefined) await saveLocatorSetting(SETTING_FALLBACK_OWNER, String(parsed.data.fallbackOwnerId ?? ''), access.userId)
    if (parsed.data.retentionMonths !== undefined) await saveLocatorSetting(SETTING_RETENTION_MONTHS, String(parsed.data.retentionMonths), access.userId)
  })
}
