import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { financePayments } from '@/lib/db/schema'
import { canManageFinance, isAllowedInvoiceUrl } from '@/lib/finance/finance'
import { financePaymentSchema } from '@/lib/finance/payments'
import { syncFinanceFromPayments } from '@/lib/finance/paymentsServer'

async function resolve(params: { id: string; paymentId: string }) {
  const financeId = Number(params.id)
  const paymentId = Number(params.paymentId)
  if (![financeId, paymentId].every((value) => Number.isSafeInteger(value) && value > 0)) return null
  const [payment] = await getDb().select({ id: financePayments.id, invoiceFileUrl: financePayments.invoiceFileUrl })
    .from(financePayments).where(and(eq(financePayments.id, paymentId), eq(financePayments.financeId, financeId))).limit(1)
  return payment ? { financeId, payment } : null
}

export async function PATCH(request: Request, { params }: { params: { id: string; paymentId: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const found = await resolve(params)
  if (!found) return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  const parsed = financePaymentSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid payment' }, { status: 400 })
  const values = parsed.data
  if (values.invoiceFileUrl !== found.payment.invoiceFileUrl && !isAllowedInvoiceUrl(values.invoiceFileUrl)) {
    return NextResponse.json({ error: 'Upload the invoice file again' }, { status: 400 })
  }

  await getDb().update(financePayments).set({
    ...values,
    invoiceFileName: values.invoiceFileUrl ? values.invoiceFileName : null,
    updatedAt: new Date(),
  }).where(eq(financePayments.id, found.payment.id))
  await syncFinanceFromPayments(found.financeId)
  return NextResponse.json({ success: true })
}

export async function DELETE(_request: Request, { params }: { params: { id: string; paymentId: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const found = await resolve(params)
  if (!found) return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  await getDb().delete(financePayments).where(eq(financePayments.id, found.payment.id))
  await syncFinanceFromPayments(found.financeId)
  return NextResponse.json({ success: true })
}
