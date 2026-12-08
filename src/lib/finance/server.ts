import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { adminUsers, idesignCases, idesignOrders, salesDoctorAssignments } from '@/lib/db/schema'
import { isPortalRole, isSalesRole, SALES_ROLES } from '@/lib/admin/roles'
import { getOrderOwnerId } from '@/lib/portal/access'
import { getSalesScopeIds } from '@/lib/sales/access'
import {
  buildFinanceScope,
  displayFinanceTotal,
  FINANCE_DUE_DAY,
  isFinanceOverdue,
  resolveFinanceDueDate,
} from './finance'

export async function getFinanceScope(userId: number, role: string) {
  if (isPortalRole(role)) return buildFinanceScope({ role, ownerId: await getOrderOwnerId(userId, role) })
  if (isSalesRole(role)) {
    const salesIds = await getSalesScopeIds(userId)
    // Every doctor ever assigned to these sales accounts, including inactive ones, so history stays visible.
    const doctors = await getDb()
      .selectDistinct({ doctorId: salesDoctorAssignments.doctorId })
      .from(salesDoctorAssignments)
      .where(inArray(salesDoctorAssignments.salesId, salesIds))
    return buildFinanceScope({ role, salesIds, doctorIds: doctors.map((row) => row.doctorId) })
  }
  return buildFinanceScope({ role })
}

/**
 * Finance hides rows whose aligner case is Canceled (linked by case_id, or the case imported from the row)
 * or whose Dental Lab order is canceled.
 */
export function financeNotCanceledCondition() {
  return sql`(${idesignOrders.latestProgress} <> 'Canceled'
    and not exists (select 1 from idesign_cases canceled_case where (canceled_case.id = ${idesignOrders.caseId} or canceled_case.imported_order_id = ${idesignOrders.id}) and canceled_case.latest_progress = 'Canceled')
    and not exists (select 1 from orders canceled_order where canceled_order.id = ${idesignOrders.dentalOrderId} and canceled_order.status = 'canceled'))`
}

/** SQL for "Unpaid and past its due date", matching isFinanceOverdue. */
export function financeOverdueCondition(today: string) {
  return and(
    eq(idesignOrders.paymentStatus, 'Unpaid'),
    sql`coalesce(${idesignOrders.dueDate}, (date_trunc('month', ${idesignOrders.invoiceDate}::timestamp) + interval '1 month')::date + ${FINANCE_DUE_DAY - 1}::int) < ${today}::date`,
  )!
}

export const financeSelection = {
  id: idesignOrders.id,
  patientName: idesignOrders.patientName,
  orderNo: sql<string | null>`coalesce(${idesignOrders.orderNo}, ${idesignCases.orderNo})`,
  // New cases link through case_id; imported aligner rows through the case's imported_order_id.
  linkedCaseId: sql<number | null>`coalesce(${idesignOrders.caseId}, ${idesignCases.id})`.mapWith((value) => value === null ? null : Number(value)),
  dentalOrderId: idesignOrders.dentalOrderId,
  category: idesignOrders.category,
  purchasedProducts: idesignOrders.purchasedProducts,
  originalCurrency: idesignOrders.originalCurrency,
  originalPrice: idesignOrders.originalPrice,
  discount: idesignOrders.discount,
  totalAmount: idesignOrders.totalAmount,
  paymentStatus: idesignOrders.paymentStatus,
  invoiceNo: idesignOrders.invoiceNo,
  invoiceDate: idesignOrders.invoiceDate,
  dueDate: idesignOrders.dueDate,
  paymentDate: idesignOrders.paymentDate,
  invoiceFileUrl: idesignOrders.invoiceFileUrl,
  invoiceFileName: idesignOrders.invoiceFileName,
  paymentLink: idesignOrders.paymentLink,
  doctorAccountId: idesignOrders.doctorAccountId,
  salesAccountId: idesignOrders.salesAccountId,
  sourceSalesName: idesignOrders.salespersonName,
  sourceDoctorName: idesignOrders.doctorName,
  doctorFullName: adminUsers.fullName,
  doctorUsername: adminUsers.username,
  sourceCreatedOn: idesignOrders.sourceCreatedOn,
}

export function financeBaseQuery() {
  return getDb()
    .select(financeSelection)
    .from(idesignOrders)
    .leftJoin(idesignCases, eq(idesignCases.importedOrderId, idesignOrders.id))
    .leftJoin(adminUsers, eq(adminUsers.id, idesignOrders.doctorAccountId))
}

type FinanceSelectRow = Awaited<ReturnType<typeof financeBaseQuery>>[number]

export function serializeFinanceRow(row: FinanceSelectRow, canManage: boolean, today: string) {
  return {
    id: row.id,
    patientName: row.patientName,
    orderNo: row.orderNo,
    category: row.category,
    purchasedProducts: row.purchasedProducts,
    currency: row.originalCurrency,
    originalPrice: row.originalPrice,
    discount: row.discount,
    totalAmount: displayFinanceTotal(row),
    paymentStatus: row.paymentStatus,
    invoiceNo: row.invoiceNo,
    invoiceDate: row.invoiceDate,
    dueDate: row.dueDate,
    effectiveDueDate: resolveFinanceDueDate(row),
    paymentDate: row.paymentDate,
    overdue: isFinanceOverdue(row, today),
    hasInvoice: Boolean(row.invoiceFileUrl),
    invoiceFileName: row.invoiceFileName,
    // Admins edit the stored URL; everyone else downloads through the scoped invoice route.
    invoiceFileUrl: canManage ? row.invoiceFileUrl : null,
    paymentLink: row.paymentLink,
    caseId: row.linkedCaseId,
    dentalOrderId: row.dentalOrderId,
    doctorAccountId: row.doctorAccountId,
    // Staff only: the sales account (and the imported Sales name, shown while no account is set).
    salesAccountId: canManage ? row.salesAccountId : null,
    sourceSalesName: canManage ? row.sourceSalesName : null,
    doctorName: row.doctorFullName || row.doctorUsername || row.sourceDoctorName,
  }
}

export type FinanceRowDto = ReturnType<typeof serializeFinanceRow>

export async function getActiveDoctors() {
  return getDb()
    .select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username, clinicName: adminUsers.clinicName, country: adminUsers.country })
    .from(adminUsers)
    .where(and(eq(adminUsers.role, 'doctor'), eq(adminUsers.isActive, true)))
    .orderBy(asc(adminUsers.fullName), asc(adminUsers.username))
}

export async function getActiveDoctor(id: number) {
  const [doctor] = await getDb()
    .select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username, country: adminUsers.country })
    .from(adminUsers)
    .where(and(eq(adminUsers.id, id), eq(adminUsers.role, 'doctor'), eq(adminUsers.isActive, true)))
    .limit(1)
  return doctor ?? null
}

/** The first Sales account assigned to a doctor, used to attribute new Dental Lab rows. */
/** Active sales accounts, for the Finance record's Sales picker. */
export async function getActiveSalesAccounts() {
  return getDb()
    .select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username })
    .from(adminUsers)
    .where(and(inArray(adminUsers.role, [...SALES_ROLES]), eq(adminUsers.isActive, true)))
    .orderBy(asc(adminUsers.fullName), asc(adminUsers.username))
}

export async function getActiveSalesAccount(id: number) {
  const [sales] = await getDb()
    .select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username })
    .from(adminUsers)
    .where(and(eq(adminUsers.id, id), inArray(adminUsers.role, [...SALES_ROLES]), eq(adminUsers.isActive, true)))
    .limit(1)
  return sales ?? null
}

export async function getDoctorSalesAccount(doctorId: number) {
  const [sales] = await getDb()
    .select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username })
    .from(salesDoctorAssignments)
    .innerJoin(adminUsers, eq(adminUsers.id, salesDoctorAssignments.salesId))
    .where(eq(salesDoctorAssignments.doctorId, doctorId))
    .orderBy(asc(salesDoctorAssignments.createdAt))
    .limit(1)
  return sales ?? null
}
