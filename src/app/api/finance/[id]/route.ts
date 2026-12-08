import { NextResponse } from 'next/server'
import { eq } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { idesignCases, idesignOrders } from '@/lib/db/schema'
import { canManageFinance, financeRowSchema, financeRowValues, isAllowedInvoiceUrl } from '@/lib/finance/finance'
import { getActiveDoctor, getActiveSalesAccount } from '@/lib/finance/server'
import { syncImportedIDesignCases } from '@/lib/idesign/importedCases'
import { syncFinanceFromPayments } from '@/lib/finance/paymentsServer'

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const id = Number(params.id)
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

  const parsed = financeRowSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid finance record' }, { status: 400 })
  const input = parsed.data

  const db = getDb()
  const [existing] = await db.select({ id: idesignOrders.id, doctorAccountId: idesignOrders.doctorAccountId, salesAccountId: idesignOrders.salesAccountId, invoiceFileUrl: idesignOrders.invoiceFileUrl, caseId: idesignOrders.caseId })
    .from(idesignOrders).where(eq(idesignOrders.id, id)).limit(1)
  if (!existing) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

  if (input.invoiceFileUrl !== existing.invoiceFileUrl && !isAllowedInvoiceUrl(input.invoiceFileUrl)) {
    return NextResponse.json({ error: 'Upload the invoice file again' }, { status: 400 })
  }

  const doctorChanged = input.doctorAccountId !== existing.doctorAccountId
  if (doctorChanged && input.doctorAccountId && !(await getActiveDoctor(input.doctorAccountId))) {
    return NextResponse.json({ error: 'Choose an active doctor account' }, { status: 400 })
  }

  // Sales: undefined keeps the current account.
  const salesChanged = input.salesAccountId !== undefined && input.salesAccountId !== existing.salesAccountId
  if (salesChanged && input.salesAccountId && !(await getActiveSalesAccount(input.salesAccountId))) {
    return NextResponse.json({ error: 'Choose an active sales account' }, { status: 400 })
  }

  const userId = Number(session!.user.id)
  await db.update(idesignOrders).set({
    ...financeRowValues(input),
    // The imported Doctor name is kept as source data so re-imports still match; the account link is what scopes access.
    doctorAccountId: input.doctorAccountId,
    ...(salesChanged ? { salesAccountId: input.salesAccountId ?? null } : {}),
    ...(doctorChanged || salesChanged ? { assignmentUpdatedBy: userId, assignmentUpdatedAt: new Date() } : {}),
    updatedAt: new Date(),
  }).where(eq(idesignOrders.id, id))

  // A case's Finance row and the case itself stay assigned to the same doctor and sales account.
  if ((doctorChanged || salesChanged) && existing.caseId) {
    await db.update(idesignCases).set({
      ...(doctorChanged ? { doctorAccountId: input.doctorAccountId } : {}),
      ...(salesChanged ? { salesAccountId: input.salesAccountId ?? null } : {}),
      updatedAt: new Date(),
    }).where(eq(idesignCases.id, existing.caseId))
  }
  // With payments, the status and dates follow them again (a new total can make the record paid in full).
  await syncFinanceFromPayments(id)
  await syncImportedIDesignCases([id])
  return NextResponse.json({ success: true })
}

/** Admins delete outdated records. A record that an imported clear aligner case was built from is kept, since deleting it would delete that case too. */
export async function DELETE(_request: Request, { params }: { params: { id: string } }) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const id = Number(params.id)
  if (!Number.isSafeInteger(id) || id <= 0) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

  const db = getDb()
  const [existing] = await db.select({ id: idesignOrders.id }).from(idesignOrders).where(eq(idesignOrders.id, id)).limit(1)
  if (!existing) return NextResponse.json({ error: 'Record not found' }, { status: 404 })

  const [importedCase] = await db.select({ orderNo: idesignCases.orderNo }).from(idesignCases).where(eq(idesignCases.importedOrderId, id)).limit(1)
  if (importedCase) {
    return NextResponse.json({ error: `This record can't be deleted: clear aligner case ${importedCase.orderNo} was created from it and would be deleted too` }, { status: 409 })
  }

  await db.delete(idesignOrders).where(eq(idesignOrders.id, id))
  return NextResponse.json({ success: true })
}
