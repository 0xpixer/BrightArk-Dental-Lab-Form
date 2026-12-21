import { IDESIGN_CATEGORIES, IDESIGN_CURRENCIES, IDESIGN_PAYMENT_STATUSES } from '@/lib/idesign/orders'
import { CLEAR_ALIGNER, OCCLUSAL_POSITIONER, caseListPath } from '@/lib/idesign/orderTypes'

// Client-safe finance maths (no database imports), shared by the API and the Finance table.
export const FINANCE_CATEGORIES = IDESIGN_CATEGORIES
export const FINANCE_PAYMENT_STATUSES = IDESIGN_PAYMENT_STATUSES
export const FINANCE_CURRENCIES = IDESIGN_CURRENCIES
export const DENTAL_LAB_CATEGORY = 'Dental Lab'
export const ALIGNER_CATEGORY = 'iAlign'
export const POSITIONER_CATEGORY = 'Occlusal Positioner'
/** Tabs that each hold a set of categories. */
export const FINANCE_CATEGORY_TABS = ['aligners', 'positioner', 'dental', 'devices'] as const
export type FinanceCategoryTab = (typeof FINANCE_CATEGORY_TABS)[number]
/** Page tabs, in display order: Overview shows every category together. */
export const FINANCE_TABS = ['overview', ...FINANCE_CATEGORY_TABS] as const
export type FinanceTab = (typeof FINANCE_TABS)[number]

/** Clear Aligners is iAlign, Occlusal Positioner and Dental Lab hold their own category, and Devices & Service holds every other category. */
export function financeTabForCategory(category: string): FinanceCategoryTab {
  if (category === ALIGNER_CATEGORY) return 'aligners'
  if (category === POSITIONER_CATEGORY) return 'positioner'
  if (category === DENTAL_LAB_CATEGORY) return 'dental'
  return 'devices'
}

export function financeTabCategories(tab: FinanceTab): string[] {
  return tab === 'overview' ? [...FINANCE_CATEGORIES] : FINANCE_CATEGORIES.filter((category) => financeTabForCategory(category) === tab)
}

export function parseFinanceTab(value: string | null | undefined): FinanceTab {
  return FINANCE_CATEGORY_TABS.find((tab) => tab === value) ?? 'overview'
}

/** The Finance page URL for a tab; Overview is the default and needs no parameter. */
export function financeTabHref(base: string, tab: FinanceTab | undefined, overdueOnly = false) {
  const params = new URLSearchParams()
  if (tab && tab !== 'overview') params.set('tab', tab)
  if (overdueOnly) params.set('overdue', '1')
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

/** Where a Finance row's "Open order" link goes, for the admin dashboard or the doctor portal. */
export function financeOrderHref(row: { caseId: number | null; dentalOrderId: number | null; category?: string }, area: 'admin' | 'portal') {
  if (row.dentalOrderId) return area === 'admin' ? `/admin/submissions/${row.dentalOrderId}` : `/portal/orders/${row.dentalOrderId}`
  if (row.caseId) return `${caseListPath(area, row.category === POSITIONER_CATEGORY ? OCCLUSAL_POSITIONER : CLEAR_ALIGNER)}/${row.caseId}`
  return null
}

/** Parses "1,250.50", "IDR 1.000" style amounts. Returns null when nothing numeric is present. */
export function parseFinanceAmount(value: string | number | null | undefined) {
  if (value === null || value === undefined) return null
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  const cleaned = value.replace(/[^0-9.-]/g, '')
  if (!cleaned || cleaned === '-' || cleaned === '.') return null
  const parsed = Number(cleaned)
  return Number.isFinite(parsed) ? parsed : null
}

/** Discounts are stored as percentages ("10%" or "10"). Returns the fraction (0.1). */
export function parseDiscountFraction(value: string | number | null | undefined) {
  const parsed = parseFinanceAmount(value)
  return parsed === null ? null : parsed / 100
}

export function formatDiscount(value: string | number | null | undefined) {
  const fraction = parseDiscountFraction(value)
  return fraction === null ? null : `${Number((fraction * 100).toFixed(4))}%`
}

/** Total = Original Price × (1 − Discount). A missing discount counts as 0%. */
export function computeFinanceTotal(originalPrice: string | number | null | undefined, discount: string | number | null | undefined) {
  const price = parseFinanceAmount(originalPrice)
  if (price === null) return null
  const fraction = parseDiscountFraction(discount) ?? 0
  return Math.round((price * (1 - fraction) + Number.EPSILON) * 100) / 100
}

/** Rows without an Original Price (some legacy imports) fall back to their imported Total Amount. */
export function displayFinanceTotal(row: { originalPrice: string | null; discount: string | null; totalAmount: string | null }) {
  return computeFinanceTotal(row.originalPrice, row.discount) ?? parseFinanceAmount(row.totalAmount)
}

export function addDays(isoDate: string, days: number) {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/** Invoices are due by this day of the month after the invoice month. */
export const FINANCE_DUE_DAY = 5

/** The 5th of the month after the invoice month; it is overdue from the 6th. */
export function invoiceDueDate(invoiceDate: string) {
  const [year, month] = invoiceDate.split('-').map(Number)
  return new Date(Date.UTC(year, month, FINANCE_DUE_DAY)).toISOString().slice(0, 10)
}

/** A row-level Due Date wins; otherwise the 5th of the month after the invoice month. */
export function resolveFinanceDueDate(row: { dueDate: string | null; invoiceDate: string | null }) {
  if (row.dueDate) return row.dueDate
  if (row.invoiceDate) return invoiceDueDate(row.invoiceDate)
  return null
}

/** Only invoiced, unpaid rows can be overdue; Paid, Free and not-yet-invoiced rows never are. */
export function isFinanceOverdue(
  row: { paymentStatus: string; dueDate: string | null; invoiceDate: string | null },
  today = new Date().toISOString().slice(0, 10),
) {
  if (row.paymentStatus !== 'Unpaid') return false
  const due = resolveFinanceDueDate(row)
  return Boolean(due && today > due)
}

export interface FinanceMoney { currency: string; amount: number }

/** One installment of a record, as far as money received goes. */
export interface FinanceInstallment { paymentStatus: string; amount: string | number | null; paymentDate: string | null }

type ReceiptSource = { paymentStatus: string; paymentDate?: string | null; originalPrice: string | null; discount: string | null; totalAmount: string | null; currency: string | null; payments?: FinanceInstallment[] }

/**
 * Money received, dated: a record with installments counts each Paid installment on its own payment date;
 * a record without them counts its whole total on its payment date once Paid.
 */
export function financeReceipts<T extends ReceiptSource>(row: T): Array<{ row: T; date: string; amount: number | null; currency: string | null }> {
  if (row.payments && row.payments.length > 0) {
    return row.payments.flatMap((payment) => payment.paymentStatus === 'Paid' && payment.paymentDate ? [{ row, date: payment.paymentDate, amount: parseFinanceAmount(payment.amount), currency: row.currency }] : [])
  }
  return row.paymentStatus === 'Paid' && row.paymentDate ? [{ row, date: row.paymentDate, amount: displayFinanceTotal(row), currency: row.currency }] : []
}

export interface FinanceMonthSummary {
  /** YYYY-MM */
  month: string
  total: FinanceMoney[]
  paid: FinanceMoney[]
  unpaid: FinanceMoney[]
  overdue: FinanceMoney[]
  counts: { total: number; paid: number; unpaid: number; overdue: number }
}

function sumMoney(rows: { currency: string | null; amount: number | null }[]): FinanceMoney[] {
  const totals = new Map<string, number>()
  for (const row of rows) {
    if (row.amount === null || !Number.isFinite(row.amount)) continue
    const currency = row.currency || '—'
    totals.set(currency, Math.round(((totals.get(currency) ?? 0) + row.amount) * 100) / 100)
  }
  return [...totals].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount)
}

/**
 * This month's money. "Due" is everything invoiced in the month (Paid or Unpaid). "Paid" is money received in
 * the month, by payment date, whichever month it was invoiced in. "Unpaid" is every Unpaid row, from any month,
 * and "Overdue" the part of it past its due date (see isFinanceOverdue).
 * Free and not-yet-invoiced rows owe nothing, so they are left out. Amounts are summed per currency.
 */
export function buildFinanceMonthSummary(
  rows: { paymentStatus: string; invoiceDate: string | null; paymentDate: string | null; dueDate: string | null; originalPrice: string | null; discount: string | null; totalAmount: string | null; currency: string | null; payments?: FinanceInstallment[] }[],
  month: string,
  today = new Date().toISOString().slice(0, 10),
): FinanceMonthSummary {
  const billed = rows.filter((row) => row.invoiceDate?.startsWith(month) && (row.paymentStatus === 'Paid' || row.paymentStatus === 'Unpaid'))
  const money = (list: typeof rows) => sumMoney(list.map((row) => ({ currency: row.currency, amount: displayFinanceTotal(row) })))
  // Each installment counts in the month it was paid; a record without installments, in the month it was paid in full.
  const paid = rows.flatMap(financeReceipts).filter((receipt) => receipt.date.startsWith(month))
  const unpaid = rows.filter((row) => row.paymentStatus === 'Unpaid')
  const overdue = unpaid.filter((row) => isFinanceOverdue(row, today))
  return { month, total: money(billed), paid: sumMoney(paid), unpaid: money(unpaid), overdue: money(overdue), counts: { total: billed.length, paid: paid.length, unpaid: unpaid.length, overdue: overdue.length } }
}
