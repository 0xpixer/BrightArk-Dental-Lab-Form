import { z } from 'zod'
import { FINANCE_PAYMENT_STATUSES, invoiceDueDate, parseFinanceAmount } from './calc'

// Installments ("payments") of one Finance record: a down payment and later balances, each with its own
// amount, invoice and payment date. While a record has payments, its own status, payment date and due date
// follow them (see deriveRecordFromPayments). Pure and client-safe.

export interface FinancePaymentInput {
  amount: string | number | null
  paymentStatus: string
  invoiceDate: string | null
  dueDate: string | null
  paymentDate: string | null
}

const text = (max: number) => z.string().trim().max(max).optional().nullable().transform((value) => value || null)
const day = z.string().trim().optional().nullable().transform((value, context) => {
  if (!value) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(`${value}T00:00:00Z`))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Use a valid date' })
    return z.NEVER
  }
  return value
})

export const financePaymentSchema = z.object({
  amount: z.union([z.string(), z.number()]).transform((value, context) => {
    const parsed = parseFinanceAmount(value)
    if (parsed === null || parsed <= 0) {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter the payment amount' })
      return z.NEVER
    }
    return String(parsed)
  }),
  paymentStatus: z.enum(FINANCE_PAYMENT_STATUSES),
  invoiceNo: text(100),
  invoiceDate: day,
  dueDate: day,
  paymentDate: day,
  invoiceFileUrl: z.string().trim().max(2000).optional().nullable().transform((value) => value || null),
  invoiceFileName: text(300),
  note: text(500),
  paymentLink: z.string().trim().max(2000).optional().nullable().transform((value, context) => {
    if (!value) return null
    try {
      const url = new URL(value)
      if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('protocol')
      return url.toString()
    } catch {
      context.addIssue({ code: z.ZodIssueCode.custom, message: 'Use a full http(s) payment link' })
      return z.NEVER
    }
  }),
}).superRefine((value, context) => {
  if (value.paymentStatus === 'Paid' && !value.paymentDate) context.addIssue({ code: z.ZodIssueCode.custom, message: 'Add the date it was paid', path: ['paymentDate'] })
})

export type FinancePaymentValues = z.infer<typeof financePaymentSchema>

/** A payment's due date: its own, else the 5th of the month after its invoice date. */
export function paymentDueDate(payment: Pick<FinancePaymentInput, 'dueDate' | 'invoiceDate'>) {
  return payment.dueDate ?? (payment.invoiceDate ? invoiceDueDate(payment.invoiceDate) : null)
}

export function isPaymentOverdue(payment: Pick<FinancePaymentInput, 'paymentStatus' | 'dueDate' | 'invoiceDate'>, today: string) {
  if (payment.paymentStatus !== 'Unpaid') return false
  const due = paymentDueDate(payment)
  return Boolean(due && today > due)
}

const round = (value: number) => Math.round(value * 100) / 100

/** Paid so far, invoiced but unpaid, and the balance still to pay against the record's total. */
export function summarizePayments(total: number | null, payments: FinancePaymentInput[]) {
  const sum = (status: string) => round(payments.filter((payment) => payment.paymentStatus === status).reduce((acc, payment) => acc + (parseFinanceAmount(payment.amount) ?? 0), 0))
  const paid = sum('Paid')
  const invoicedUnpaid = sum('Unpaid')
  return { count: payments.length, paid, invoicedUnpaid, balance: total === null ? null : round(total - paid) }
}

/**
 * The record's status and dates while it has payments:
 * - paid in full (Paid payments cover the total): Paid, on the last payment's date;
 * - otherwise, while a payment is invoiced and unpaid: Unpaid, due on the earliest due date of those
 *   (so the record turns overdue when one of them does);
 * - part paid with the rest not invoiced yet: No invoice (nothing is owed on an invoice);
 * - payments only planned (no invoice yet): the record keeps its own status.
 * Its invoice date is filled from the first invoiced payment when it has none.
 * Returns null when the record has no payments (it is then edited by hand).
 */
export function deriveRecordFromPayments(record: { total: number | null; paymentStatus: string; invoiceDate: string | null }, payments: FinancePaymentInput[]) {
  if (payments.length === 0) return null
  const { paid } = summarizePayments(record.total, payments)
  const invoiced = payments.filter((payment) => payment.paymentStatus !== 'Invoice not issue')
  const firstInvoice = invoiced.map((payment) => payment.invoiceDate ?? payment.paymentDate).filter((value): value is string => Boolean(value)).sort()[0] ?? null
  const invoiceDate = record.invoiceDate ?? firstInvoice
  if (record.total !== null && record.total > 0 && paid >= record.total) {
    const lastPaid = payments.filter((payment) => payment.paymentStatus === 'Paid').map((payment) => payment.paymentDate).filter((value): value is string => Boolean(value)).sort().at(-1) ?? null
    return { paymentStatus: 'Paid', paymentDate: lastPaid, invoiceDate, dueDate: null }
  }
  if (invoiced.length === 0) return { paymentStatus: record.paymentStatus, paymentDate: null, invoiceDate, dueDate: null }
  const unpaid = payments.filter((payment) => payment.paymentStatus === 'Unpaid')
  // Part paid and the rest not invoiced yet: nothing is owed on an invoice, so it is not Unpaid (or overdue).
  if (unpaid.length === 0) return { paymentStatus: 'Invoice not issue', paymentDate: null, invoiceDate, dueDate: null }
  const nextDue = unpaid.map(paymentDueDate).filter((value): value is string => Boolean(value)).sort()[0] ?? null
  return { paymentStatus: 'Unpaid', paymentDate: null, invoiceDate, dueDate: nextDue }
}
