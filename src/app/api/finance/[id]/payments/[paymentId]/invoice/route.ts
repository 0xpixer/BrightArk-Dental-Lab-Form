import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { financePayments, idesignOrders } from '@/lib/db/schema'
import { canViewFinance } from '@/lib/finance/finance'
import { getFinanceScope } from '@/lib/finance/server'
import { financeLockError } from '@/lib/finance/accessServer'

/** Scoped download of one payment's invoice: its record must be inside the caller's finance scope. */
export async function GET(request: Request, { params }: { params: { id: string; paymentId: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  const role = session!.user.role
  if (!canViewFinance(role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const financeId = Number(params.id)
  const paymentId = Number(params.paymentId)
  if (![financeId, paymentId].every((value) => Number.isSafeInteger(value) && value > 0)) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })

  const lockError = await financeLockError(request, Number(session!.user.id), role)
  if (lockError) return lockError
  const scope = await getFinanceScope(Number(session!.user.id), role)
  const [row] = await getDb().select({ url: financePayments.invoiceFileUrl })
    .from(financePayments)
    .innerJoin(idesignOrders, eq(idesignOrders.id, financePayments.financeId))
    .where(and(eq(financePayments.id, paymentId), eq(financePayments.financeId, financeId), scope))
    .limit(1)
  if (!row?.url) return NextResponse.json({ error: 'Invoice not found' }, { status: 404 })
  return NextResponse.redirect(row.url, { status: 302 })
}
