import { ENQUIRY_STATUSES, type EnquiryStatus } from '@/lib/clinicLocator/locator'
import { handle } from '@/lib/clinicLocator/route'
import { enquiryNotes, listEnquiries, requireClinicAccess } from '@/lib/clinicLocator/server'

export async function GET(request: Request) {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const status = new URL(request.url).searchParams.get('status') ?? ''
    const enquiries = await listEnquiries(access, { status: (ENQUIRY_STATUSES as readonly string[]).includes(status) ? status as EnquiryStatus : undefined })
    return { enquiries, notes: await enquiryNotes(enquiries.map((enquiry) => enquiry.id)) }
  })
}
