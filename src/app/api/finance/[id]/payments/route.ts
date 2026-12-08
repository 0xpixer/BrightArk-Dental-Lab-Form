import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { financePayments, idesignOrders } from '@/lib/db/schema'
import { canManageFinance, isAllowedInvoiceUrl } from '@/lib/finance/finance'
import { financePaymentSchema } from '@/lib/finance/payments'
import { syncFinanceFromPayments } from '@/lib/finance/paymentsServer'

/** Admins add a payment (installment) to a Finance record. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const financeId = Number(params.id)
  if (!Number.isSafeInteger(financeId) || financeId <= 0) return NextResponse.json({ error: 'Record not found' }, { status: 404 })
  const parsed = financePaymentSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid payment' }, { status: 400 })
  if (!isAllowedInvoiceUrl(parsed.data.invoiceFileUrl)) return NextResponse.json({ error: 'Upload the invoice file again' }, { status: 400 })

  const db = getDb()
  const [record] = await db.select({ id: idesignOrders.id }).from(idesignOrders).where(eq(idesignOrders.id, financeId)).limit(1)
  if (!record) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

  const values = parsed.data
  const [created] = await db.insert(financePayments).values({
    ...values,
    invoiceFileName: values.invoiceFileUrl ? values.invoiceFileName : null,
    financeId,
    createdBy: Number(session!.user.id),
  }).returning({ id: financePayments.id })
  await syncFinanceFromPayments(financeId)
  return NextResponse.json({ success: true, id: created.id }, { status: 201 })
}
