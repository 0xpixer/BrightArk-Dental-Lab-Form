import { NextResponse } from 'next/server'
import { getSalesDoctorIds } from '@/lib/sales/access'
import { badRequest, optionalText, readBody } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { adjustCredits, creditLedger, creditSummary, ensureCredits, getConsultationRules, listDoctorCredits } from '@/lib/consultations/server'

async function scope() {
  const who = await requireConsultationUser()
  if ('error' in who) return who
  if (!who.access.canManageAll && !who.access.salesReadOnly) return { error: badRequest('Forbidden', 403) }
  const doctorIds = who.access.canManageAll ? undefined : await getSalesDoctorIds(who.userId)
  return { ...who, doctorIds }
}

/** Every doctor's balance, or with ?doctorId one doctor's ledger. Sales see only their doctors. */
export async function GET(request: Request) {
  const who = await scope()
  if ('error' in who) return who.error
  const rules = await getConsultationRules()
  await ensureCredits(who.doctorIds ?? 'all', new Date(), rules)
  const doctorId = Number(new URL(request.url).searchParams.get('doctorId'))
  if (doctorId) {
    if (who.doctorIds && !who.doctorIds.includes(doctorId)) return badRequest('Doctor not found.', 404)
    const [summary, ledger] = await Promise.all([creditSummary(doctorId, rules), creditLedger(doctorId)])
    return NextResponse.json({ summary, ledger: ledger.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() })) })
  }
  return NextResponse.json({ canAdjust: who.access.canManageAll, paidOrdersPerCredit: rules.paidOrdersPerCredit, doctors: await listDoctorCredits(who.doctorIds) })
}

/** Manual adjustment (admins only): { doctorId, delta, note }. */
export async function POST(request: Request) {
  const who = await scope()
  if ('error' in who) return who.error
  if (!who.access.canManageAll) return badRequest('Only admins can adjust credits.', 403)
  const body = await readBody(request)
  if (body instanceof NextResponse) return body
  const doctorId = Number(body.doctorId)
  const delta = Number(body.delta)
  const note = optionalText(body.note, 500)
  if (!Number.isSafeInteger(doctorId) || doctorId <= 0) return badRequest('Choose a doctor.')
  if (!Number.isInteger(delta) || delta === 0 || Math.abs(delta) > 20) return badRequest('Enter a whole number between -20 and 20 (not 0).')
  if (!note) return badRequest('Add a note explaining the adjustment.')
  const doctors = await listDoctorCredits([doctorId])
  if (!doctors.length) return badRequest('Doctor not found.', 404)
  await adjustCredits(doctorId, delta, note, who.userId)
  return NextResponse.json({ ok: true })
}
