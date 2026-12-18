import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { consultantExceptions } from '@/lib/db/schema'
import { badRequest, routeId } from '@/lib/consultations/api'
import { requireConsultationUser } from '@/lib/consultations/adminAccess'
import { canManageConsultant } from '@/lib/consultations/server'

export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const who = await requireConsultationUser()
  if ('error' in who) return who.error
  const id = routeId(params.id)
  if (!id) return badRequest('Not found.', 404)
  const db = getDb()
  const [row] = await db.select({ consultantId: consultantExceptions.consultantId }).from(consultantExceptions).where(eq(consultantExceptions.id, id)).limit(1)
  if (!row || !canManageConsultant(who.access, row.consultantId)) return badRequest('Not found.', 404)
  await db.delete(consultantExceptions).where(eq(consultantExceptions.id, id))
  return NextResponse.json({ ok: true })
}
