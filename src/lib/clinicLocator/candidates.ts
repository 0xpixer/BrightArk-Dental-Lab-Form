/**
 * Clinic candidates from doctor data: each doctor account's own clinic, plus each saved clinic address.
 * Rows that look like the same physical clinic (same normalised name and address) are grouped, so staff
 * create one listing per branch and link every doctor working there.
 */
export interface CandidateSource {
  doctorId: number
  doctorName: string
  clinicName: string | null
  address: string | null
  city: string | null
  country: string | null
  phone: string | null
  /** account = the doctor's profile; delivery = a saved clinic delivery address (may not be the public address). */
  source: 'account' | 'delivery'
}

export interface ClinicCandidate {
  key: string
  name: string
  address: string | null
  city: string | null
  country: string | null
  phone: string | null
  doctors: { id: number; name: string }[]
  sources: CandidateSource['source'][]
}

const STOP_WORDS = /\b(dental|dentistry|clinic|klinik|clinique|centre|center|surgery|pte|ltd|sdn|bhd|co|the|and|of|nha khoa|phong kham|gigi)\b/g

export function normalizeClinicName(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(STOP_WORDS, ' ').replace(/\s+/g, ' ').trim()
}

export function normalizeAddress(value: string) {
  return value.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/#/g, ' ').replace(/\b(road|rd)\b/g, 'rd').replace(/\b(street|st)\b/g, 'st').replace(/\b(jalan|jl|jln)\b/g, 'jl')
    .replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function candidateKey(row: CandidateSource) {
  const name = normalizeClinicName(row.clinicName ?? '')
  // Postcode-like or first numbers in the address separate branches with the same brand name.
  const numbers = normalizeAddress(row.address ?? '').match(/\d+/g)?.slice(0, 2).join('-') ?? ''
  return `${name}|${numbers || normalizeAddress(row.city ?? '')}`
}

/** Groups sources into candidates, skipping doctors already linked to a listing. */
export function groupClinicCandidates(rows: CandidateSource[], linkedDoctorIds: Set<number>): ClinicCandidate[] {
  const groups = new Map<string, ClinicCandidate>()
  for (const row of rows) {
    if (linkedDoctorIds.has(row.doctorId) || !row.clinicName?.trim()) continue
    const key = candidateKey(row)
    const existing = groups.get(key)
    if (!existing) {
      groups.set(key, { key, name: row.clinicName.trim(), address: row.address?.trim() || null, city: row.city?.trim() || null, country: row.country?.trim() || null, phone: row.phone?.trim() || null, doctors: [{ id: row.doctorId, name: row.doctorName }], sources: [row.source] })
      continue
    }
    if (!existing.doctors.some((doctor) => doctor.id === row.doctorId)) existing.doctors.push({ id: row.doctorId, name: row.doctorName })
    if (!existing.sources.includes(row.source)) existing.sources.push(row.source)
    // Prefer the profile address over a delivery address, and fill gaps.
    if (row.source === 'account' && row.address?.trim()) existing.address = row.address.trim()
    existing.city ||= row.city?.trim() || null
    existing.country ||= row.country?.trim() || null
    existing.phone ||= row.phone?.trim() || null
  }
  return [...groups.values()].sort((a, b) => b.doctors.length - a.doctors.length || a.name.localeCompare(b.name))
}

const COUNTRY_CODES: Record<string, string> = { singapore: 'SG', indonesia: 'ID', thailand: 'TH', vietnam: 'VN', 'viet nam': 'VN', malaysia: 'MY', philippines: 'PH', 'hong kong': 'HK', taiwan: 'TW', china: 'CN', japan: 'JP', korea: 'KR', 'south korea': 'KR', india: 'IN', australia: 'AU' }

export function countryCodeFor(country: string | null | undefined) {
  if (!country) return null
  const value = country.trim()
  if (/^[A-Za-z]{2}$/.test(value)) return value.toUpperCase()
  return COUNTRY_CODES[value.toLowerCase()] ?? null
}
