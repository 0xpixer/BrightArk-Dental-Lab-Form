import { handle } from '@/lib/clinicLocator/route'
import { linkableDoctors, listCandidates, requireClinicAccess } from '@/lib/clinicLocator/server'

/** Clinics found in doctor data that have no listing yet; sales see only their assigned doctors' clinics. */
export async function GET() {
  const { access, error } = await requireClinicAccess()
  if (error) return error
  return handle(async () => {
    const candidates = await listCandidates()
    if (access.all) return { candidates }
    const allowed = new Set((await linkableDoctors(access)).map((doctor) => doctor.id))
    return { candidates: candidates.map((candidate) => ({ ...candidate, doctors: candidate.doctors.filter((doctor) => allowed.has(doctor.id)) })).filter((candidate) => candidate.doctors.length) }
  })
}
