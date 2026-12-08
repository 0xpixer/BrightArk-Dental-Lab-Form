import { IDESIGN_CLOSED_PROGRESS as CLOSED_PROGRESS_LIST, IDESIGN_CATEGORIES, IDESIGN_PROGRESS_OPTIONS } from '@/lib/idesign/orders'
import { displayFinanceTotal, financeReceipts, type FinanceInstallment, isFinanceOverdue } from '@/lib/finance/calc'
import { isOrderStatusOverdue, isTerminalOrderStatus } from '@/lib/orderStatus'
import { buildMonthlyTrend, type CurrencyAmount } from './partner'
import { defaultPeriod, inPeriod, periodTarget, previousPeriod, type OverviewPeriod } from './period'

const CLOSED_PROGRESS = new Set<string>(CLOSED_PROGRESS_LIST)

// Pure builders for the admin / superadmin / designer overview. No database imports.

/** Days a case may sit in a stage before it is flagged for follow-up. */
export const ADMIN_QUEUE_THRESHOLDS = {
  designDays: 3,
  approvalDays: 5,
  enteringInfoDays: 5,
  labPendingDays: 2,
} as const

export const SALES_TARGETS_KEY = 'sales_monthly_targets'
const QUEUE_LIMIT = 6
const LEADERBOARD_LIMIT = 8

export function daysSince(value: string, now: Date) {
  return Math.max(0, Math.floor((now.getTime() - Date.parse(value)) / 86_400_000))
}

/** Targets are stored as {"<salesId>": <cases per month>}; anything invalid is dropped. */
export function parseSalesTargets(value: string | null | undefined): Record<number, number> {
  if (!value) return {}
  try {
    const parsed = JSON.parse(value) as Record<string, unknown>
    const result: Record<number, number> = {}
    for (const [key, raw] of Object.entries(parsed ?? {})) {
      const id = Number(key)
      const target = Number(raw)
      if (Number.isSafeInteger(id) && id > 0 && Number.isFinite(target) && target > 0) result[id] = Math.round(target)
    }
    return result
  } catch {
    return {}
  }
}

export interface AdminCaseInput {
  id: number
  orderNo: string
  patientName: string
  latestProgress: string
  createdOn: string
  updatedAt: string
  doctorAccountId: number | null
  doctorName: string | null
  salesAccountId: number | null
  salesName: string | null
  category: string
  /** Date the treatment plan was approved (YYYY-MM-DD), when known. */
  approvedOn?: string | null
  /** The case's finance row is Paid. */
  paid?: boolean
}

/** A paid finance row, for the "paid" volume chart and the sales targets (paid clear aligner cases). */
export interface AdminPaymentInput { paidOn: string; category: string; salesAccountId?: number | null; /** Counts toward sales targets (the Finance page's Clear Aligners tab). */ aligner?: boolean }

export interface AdminQueueItem {
  id: number
  orderNo: string
  patientName: string
  latestProgress: string
  doctorName: string | null
  salesName: string | null
  ageDays: number
}

export interface AdminQueue { key: string; count: number; items: AdminQueueItem[] }

function queue(key: string, rows: AdminCaseInput[], now: Date): AdminQueue {
  const items = rows
    .map((row) => ({ id: row.id, orderNo: row.orderNo, patientName: row.patientName, latestProgress: row.latestProgress, doctorName: row.doctorName, salesName: row.salesName, ageDays: daysSince(row.updatedAt, now) }))
    .sort((left, right) => right.ageDays - left.ageDays)
  return { key, count: items.length, items: items.slice(0, QUEUE_LIMIT) }
}

export interface SalesAccountInput { id: number; name: string }

/**
 * The period (default: this month) drives the New / Submitted / Approved counts, targets and leaderboards.
 * Sales targets are met by paid clear aligner cases: payments received in the period, by the case's sales account.
 * Active and To approve are counts right now, limited to cases that existed by the end of the period.
 * Queues, the pipeline and the 6-month volume chart are not period based.
 */
export function buildAdminAlignerOverview(cases: AdminCaseInput[], salesAccounts: SalesAccountInput[], targets: Record<number, number>, now = new Date(), payments: AdminPaymentInput[] = [], period: OverviewPeriod = defaultPeriod(now)) {
  const previous = previousPeriod(period, now)
  const age = (row: AdminCaseInput) => daysSince(row.updatedAt, now)
  const pipeline = Object.fromEntries(IDESIGN_PROGRESS_OPTIONS.map((status) => [status, 0])) as Record<string, number>
  for (const row of cases) pipeline[row.latestProgress] = (pipeline[row.latestProgress] ?? 0) + 1
  const open = cases.filter((row) => !CLOSED_PROGRESS.has(row.latestProgress))

  const queues = [
    queue('design', cases.filter((row) => row.latestProgress === 'Lab Designing' && age(row) >= ADMIN_QUEUE_THRESHOLDS.designDays), now),
    queue('approval', cases.filter((row) => row.latestProgress === 'Awaiting Approval' && age(row) >= ADMIN_QUEUE_THRESHOLDS.approvalDays), now),
    queue('production', cases.filter((row) => row.latestProgress === 'Approved'), now),
    queue('unassigned', open.filter((row) => !row.doctorAccountId || !row.salesAccountId), now),
    queue('entering', cases.filter((row) => row.latestProgress === 'Entering Info' && age(row) >= ADMIN_QUEUE_THRESHOLDS.enteringInfoDays), now),
  ]

  const categories = [...new Set<string>([...IDESIGN_CATEGORIES, ...cases.map((row) => row.category), ...payments.map((row) => row.category)])]
  const months = buildMonthlyTrend([], now)
  // One monthly series per volume view: cases created, plans approved, and payments received.
  const series = (items: Array<{ date: string | null | undefined; category: string }>) => months.map((point) => {
    const inMonth = items.filter((item) => item.date?.startsWith(point.key))
    const byCategory = Object.fromEntries(categories.map((category) => [category, inMonth.filter((item) => item.category === category).length]))
    return { key: point.key, label: point.label, count: inMonth.length, byCategory }
  })
  const trend = series(cases.map((row) => ({ date: row.createdOn, category: row.category })))
  const volume = {
    created: trend,
    approved: series(cases.map((row) => ({ date: row.approvedOn, category: row.category }))),
    paid: series(payments.map((row) => ({ date: row.paidOn, category: row.category }))),
  }

  const isNew = (row: AdminCaseInput) => inPeriod(row.createdOn, period)
  const salesRows = salesAccounts.map((account) => {
    const own = cases.filter((row) => row.salesAccountId === account.id)
    const paid = payments.filter((row) => row.aligner && row.salesAccountId === account.id && inPeriod(row.paidOn, period)).length
    const target = periodTarget(targets[account.id] ?? 0, period)
    return { id: account.id, name: account.name, newThisMonth: own.filter(isNew).length, paid, active: own.filter((row) => !CLOSED_PROGRESS.has(row.latestProgress)).length, target, percent: target ? Math.round(paid / target * 100) : null }
  }).sort((left, right) => right.paid - left.paid || right.active - left.active || left.name.localeCompare(right.name))

  const doctorMap = new Map<string, { id: number | null; name: string; newThisMonth: number; active: number }>()
  for (const row of cases) {
    const name = row.doctorName ?? 'Unassigned'
    const key = row.doctorAccountId ? `id:${row.doctorAccountId}` : `name:${name}`
    const entry = doctorMap.get(key) ?? { id: row.doctorAccountId, name, newThisMonth: 0, active: 0 }
    if (isNew(row)) entry.newThisMonth += 1
    if (!CLOSED_PROGRESS.has(row.latestProgress)) entry.active += 1
    doctorMap.set(key, entry)
  }
  const doctorRows = [...doctorMap.values()]
    .filter((row) => row.newThisMonth > 0 || row.active > 0)
    .sort((left, right) => right.newThisMonth - left.newThisMonth || right.active - left.active || left.name.localeCompare(right.name))
    .slice(0, LEADERBOARD_LIMIT)

  const totalTarget = salesRows.reduce((sum, row) => sum + row.target, 0)
  const totalPaid = salesRows.reduce((sum, row) => sum + row.paid, 0)
  const newThisMonth = cases.filter(isNew).length
  const existing = cases.filter((row) => row.createdOn.slice(0, 10) <= period.end)
  const isSubmitted = (row: AdminCaseInput) => row.latestProgress !== 'Entering Info'
  // The Overview row is a funnel: cases submitted in the period, then how many of those were approved and paid.
  const submittedCases = cases.filter((row) => isNew(row) && isSubmitted(row))
  return {
    totals: {
      all: existing.length,
      active: existing.filter((row) => !CLOSED_PROGRESS.has(row.latestProgress)).length,
      // Field names say "month" for history; they hold the selected period and the one before it.
      newThisMonth,
      newLastMonth: cases.filter((row) => inPeriod(row.createdOn, previous)).length,
      submitted: submittedCases.length,
      submittedApproved: submittedCases.filter((row) => row.approvedOn).length,
      submittedPaid: submittedCases.filter((row) => row.paid).length,
      submittedPrevious: cases.filter((row) => inPeriod(row.createdOn, previous) && isSubmitted(row)).length,
      approvedThisMonth: cases.filter((row) => inPeriod(row.approvedOn, period)).length,
      approvedLastMonth: cases.filter((row) => inPeriod(row.approvedOn, previous)).length,
      awaitingApproval: existing.filter((row) => row.latestProgress === 'Awaiting Approval').length,
      inDesign: existing.filter((row) => row.latestProgress === 'Lab Designing').length,
    },
    pipeline,
    queues,
    categories,
    trend,
    volume,
    targets: { totalTarget, actual: totalPaid, percent: totalTarget ? Math.round(totalPaid / totalTarget * 100) : null },
    salesLeaderboard: salesRows,
    doctorLeaderboard: doctorRows,
  }
}

export interface AdminFinanceInput {
  paymentStatus: string
  dueDate: string | null
  invoiceDate: string | null
  originalPrice: string | null
  discount: string | null
  totalAmount: string | null
  currency: string | null
  /** Needed for period-based totals. */
  paymentDate?: string | null
  /** Installments: each Paid one counts on its own payment date (see financeReceipts). */
  payments?: FinanceInstallment[]
}

function sumByCurrency(rows: AdminFinanceInput[]): CurrencyAmount[] {
  const totals = new Map<string, number>()
  for (const row of rows) {
    const amount = displayFinanceTotal(row)
    if (amount === null) continue
    const key = row.currency || '—'
    totals.set(key, (totals.get(key) ?? 0) + amount)
  }
  return [...totals.entries()].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((left, right) => right.amount - left.amount)
}

function sumReceipts(receipts: Array<{ amount: number | null; currency: string | null }>): CurrencyAmount[] {
  const totals = new Map<string, number>()
  for (const receipt of receipts) {
    if (receipt.amount === null) continue
    const key = receipt.currency || '—'
    totals.set(key, (totals.get(key) ?? 0) + receipt.amount)
  }
  return [...totals.entries()].map(([currency, amount]) => ({ currency, amount: Math.round(amount * 100) / 100 })).sort((left, right) => right.amount - left.amount)
}

/**
 * Invoiced = Unpaid + Paid rows; Free and not-yet-invoiced rows are left out of money totals.
 * With a period, as on the Finance page: Invoiced and Unpaid by invoice date, Paid by payment date
 * (each installment on its own date).
 * Overdue and Not invoiced are always counts right now.
 */
export function buildAdminFinance(rows: AdminFinanceInput[], today = new Date().toISOString().slice(0, 10), period?: OverviewPeriod) {
  const allUnpaid = rows.filter((row) => row.paymentStatus === 'Unpaid')
  const paid = rows.flatMap(financeReceipts).filter((receipt) => !period || inPeriod(receipt.date, period))
  const unpaid = allUnpaid.filter((row) => !period || inPeriod(row.invoiceDate, period))
  const invoicedPaid = rows.filter((row) => row.paymentStatus === 'Paid' && (!period || inPeriod(row.invoiceDate, period)))
  const overdue = allUnpaid.filter((row) => isFinanceOverdue(row, today))
  return {
    counts: { invoiced: invoicedPaid.length + unpaid.length, paid: paid.length, unpaid: unpaid.length, overdue: overdue.length, notInvoiced: rows.filter((row) => row.paymentStatus === 'Invoice not issue').length },
    invoiced: sumByCurrency([...invoicedPaid, ...unpaid]),
    paid: sumReceipts(paid),
    unpaid: sumByCurrency(unpaid),
    overdue: sumByCurrency(overdue),
  }
}

export interface AdminLabOrderInput {
  id: number
  orderNo: string
  patientName: string
  status: string
  treatmentType: string | null
  createdAt: string
  statusUpdatedAt: string
  doctorId: number | null
  doctorName: string | null
  salesIds: number[]
}

export interface AdminLabQueueItem { id: number; orderNo: string; patientName: string; status: string; doctorName: string | null; ageDays: number }

function labQueue(key: string, rows: AdminLabOrderInput[], now: Date) {
  const items = rows
    .map((row) => ({ id: row.id, orderNo: row.orderNo, patientName: row.patientName, status: row.status, doctorName: row.doctorName, ageDays: daysSince(row.statusUpdatedAt, now) }))
    .sort((left, right) => right.ageDays - left.ageDays)
  return { key, count: items.length, items: items.slice(0, QUEUE_LIMIT) }
}

export function buildAdminLabOverview(rows: AdminLabOrderInput[], salesAccounts: SalesAccountInput[], now = new Date(), period: OverviewPeriod = defaultPeriod(now)) {
  const queues = [
    labQueue('pending', rows.filter((row) => row.status === 'pending' && daysSince(row.statusUpdatedAt, now) >= ADMIN_QUEUE_THRESHOLDS.labPendingDays), now),
    labQueue('overdue', rows.filter((row) => row.status !== 'pending' && isOrderStatusOverdue(row.status, row.statusUpdatedAt, now)), now),
    labQueue('redo', rows.filter((row) => row.status === 'redo'), now),
  ]
  const isNew = (row: AdminLabOrderInput) => inPeriod(row.createdAt, period)
  const active = (row: AdminLabOrderInput) => !isTerminalOrderStatus(row.status)

  const doctorMap = new Map<string, { id: number | null; name: string; newThisMonth: number; active: number }>()
  for (const row of rows) {
    const name = row.doctorName ?? 'Unknown'
    const key = row.doctorId ? `id:${row.doctorId}` : `name:${name}`
    const entry = doctorMap.get(key) ?? { id: row.doctorId, name, newThisMonth: 0, active: 0 }
    if (isNew(row)) entry.newThisMonth += 1
    if (active(row)) entry.active += 1
    doctorMap.set(key, entry)
  }
  const salesLeaderboard = salesAccounts.map((account) => {
    const own = rows.filter((row) => row.salesIds.includes(account.id))
    return { id: account.id, name: account.name, newThisMonth: own.filter(isNew).length, active: own.filter(active).length }
  }).filter((row) => row.newThisMonth > 0 || row.active > 0)
    .sort((left, right) => right.newThisMonth - left.newThisMonth || right.active - left.active || left.name.localeCompare(right.name))

  return {
    queues,
    newThisMonth: rows.filter(isNew).length,
    newLastMonth: rows.filter((row) => inPeriod(row.createdAt, previousPeriod(period, now))).length,
    doctorLeaderboard: [...doctorMap.values()].filter((row) => row.newThisMonth > 0 || row.active > 0).sort((left, right) => right.newThisMonth - left.newThisMonth || right.active - left.active || left.name.localeCompare(right.name)).slice(0, LEADERBOARD_LIMIT),
    salesLeaderboard: salesLeaderboard.slice(0, LEADERBOARD_LIMIT),
  }
}

export interface AdminDeviceRowInput extends AdminFinanceInput {
  category: string
  purchasedProducts: string | null
}

/**
 * Devices & Services: every finance category outside Clear Aligners and Dental Lab, split by category and
 * by product. Counts are invoices issued in the period (the Invoiced tile); Paid is money received in the period.
 */
export function buildDevicesOverview(rows: AdminDeviceRowInput[], period: OverviewPeriod) {
  const invoiced = rows.filter((row) => (row.paymentStatus === 'Paid' || row.paymentStatus === 'Unpaid') && inPeriod(row.invoiceDate, period))
  const paid = rows.flatMap(financeReceipts).filter((receipt) => inPeriod(receipt.date, period))
  const byCategory = [...new Set([...invoiced.map((row) => row.category), ...paid.map((receipt) => receipt.row.category)])].sort().map((category) => ({
    category,
    invoicedCount: invoiced.filter((row) => row.category === category).length,
    invoiced: sumByCurrency(invoiced.filter((row) => row.category === category)),
    paidCount: paid.filter((receipt) => receipt.row.category === category).length,
    paid: sumReceipts(paid.filter((receipt) => receipt.row.category === category)),
  }))
  const products = new Map<string, number>()
  for (const row of invoiced) {
    const label = row.purchasedProducts?.trim() || 'Not specified'
    products.set(label, (products.get(label) ?? 0) + 1)
  }
  return {
    byCategory,
    products: [...products.entries()].map(([label, count]) => ({ label, count })).sort((left, right) => right.count - left.count || left.label.localeCompare(right.label)).slice(0, LEADERBOARD_LIMIT),
  }
}

export interface RegisteredDoctorInput { id: number; name: string; clinicName: string | null; country: string | null; salesName: string | null; createdAt: string }

/** Doctor accounts created in the period, newest first. */
export function registeredDoctors(rows: RegisteredDoctorInput[], period: OverviewPeriod) {
  return rows.filter((row) => inPeriod(row.createdAt, period)).sort((left, right) => right.createdAt.localeCompare(left.createdAt))
}
