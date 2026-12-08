import { asc, eq, inArray, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { financePayments, idesignOrders } from '@/lib/db/schema'
import { syncImportedIDesignCases } from '@/lib/idesign/importedCases'
import { displayFinanceTotal } from './calc'
import { deriveRecordFromPayments, isPaymentOverdue, paymentDueDate } from './payments'

/** Payments of these records, oldest first (by invoice, then payment date). */
export async function loadFinancePayments(financeIds: number[]) {
  if (financeIds.length === 0) return []
  return getDb().select().from(financePayments)
    .where(inArray(financePayments.financeId, financeIds))
    .orderBy(asc(sql`coalesce(${financePayments.invoiceDate}, ${financePayments.paymentDate})`), asc(financePayments.id))
}

/** Adds each record's installments (only what money-received totals need). */
export async function withInstallments<T extends { id: number }>(rows: T[]) {
  const payments = await loadFinancePayments(rows.map((row) => row.id))
  const byRecord = new Map<number, Array<{ paymentStatus: string; amount: string; paymentDate: string | null }>>()
  for (const payment of payments) byRecord.set(payment.financeId, [...(byRecord.get(payment.financeId) ?? []), { paymentStatus: payment.paymentStatus, amount: payment.amount, paymentDate: payment.paymentDate }])
  return rows.map((row) => ({ ...row, payments: byRecord.get(row.id) ?? [] }))
}

type PaymentRow = Awaited<ReturnType<typeof loadFinancePayments>>[number]

export function serializeFinancePayment(row: PaymentRow, canManage: boolean, today: string) {
  return {
    id: row.id,
    amount: Number(row.amount),
    paymentStatus: row.paymentStatus,
    invoiceNo: row.invoiceNo,
    invoiceDate: row.invoiceDate,
    dueDate: row.dueDate,
    effectiveDueDate: paymentDueDate(row),
    paymentDate: row.paymentDate,
    overdue: isPaymentOverdue(row, today),
    hasInvoice: Boolean(row.invoiceFileUrl),
    invoiceFileName: row.invoiceFileName,
    // Admins edit the stored URL; everyone else downloads through the scoped invoice route.
    invoiceFileUrl: canManage ? row.invoiceFileUrl : null,
    note: row.note,
    paymentLink: row.paymentLink,
  }
}

export type FinancePaymentDto = ReturnType<typeof serializeFinancePayment>

/** Brings the record's status, payment date and due date in line with its payments (see deriveRecordFromPayments). */
export async function syncFinanceFromPayments(financeId: number) {
  const db = getDb()
  const [record] = await db.select({ paymentStatus: idesignOrders.paymentStatus, invoiceDate: idesignOrders.invoiceDate, originalPrice: idesignOrders.originalPrice, discount: idesignOrders.discount, totalAmount: idesignOrders.totalAmount })
    .from(idesignOrders).where(eq(idesignOrders.id, financeId)).limit(1)
  if (!record) return
  const payments = await loadFinancePayments([financeId])
  const derived = deriveRecordFromPayments({ total: displayFinanceTotal(record), paymentStatus: record.paymentStatus, invoiceDate: record.invoiceDate }, payments)
  if (!derived) return
  await db.update(idesignOrders).set({ ...derived, updatedAt: new Date() }).where(eq(idesignOrders.id, financeId))
  await syncImportedIDesignCases([financeId])
}
