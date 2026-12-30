import { csvTemplate, exportListingsCsv } from '@/lib/clinicLocator/mutations'
import { handle } from '@/lib/clinicLocator/route'
import { requireClinicAccess } from '@/lib/clinicLocator/server'

/** CSV of the listings in scope; ?template=1 gives an empty template with one example row. */
export async function GET(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const template = new URL(request.url).searchParams.get('template') === '1'
    const body = template ? csvTemplate() : await exportListingsCsv(access)
    const name = template ? 'clinic-listings-template.csv' : `clinic-listings-${new Date().toISOString().slice(0, 10)}.csv`
    return new Response(`\uFEFF${body}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${name}"`, 'Cache-Control': 'no-store' } })
  })
}
