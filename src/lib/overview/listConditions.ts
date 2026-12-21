import { eq, inArray, isNull, notInArray, sql, type SQL } from 'drizzle-orm'
import { idesignCases, idesignOrders, orders } from '@/lib/db/schema'
import { IDESIGN_CLOSED_PROGRESS } from '@/lib/idesign/orders'
import { NO_SALES, type CaseListFilters, type FinanceListFilters, type LabListFilters } from './links'

// SQL for the list filters the overview links to. Each rule mirrors the overview's in-memory maths
// in src/app/api/admin/overview/route.ts, so a tile's number matches the list it opens.

/** A case's date: the spreadsheet's created date for imported cases, else the UTC day it was created. */
const caseCreatedOn = sql`coalesce((select io.source_created_on from idesign_orders io where io.id = ${idesignCases.importedOrderId}), (${idesignCases.createdAt} at time zone 'UTC')::date)`
/** The UTC day of the case's first approved plan. */
const caseApprovedOn = sql`(select min((p.approved_at at time zone 'UTC')::date) from idesign_treatment_plans p where p.case_id = ${idesignCases.id} and p.status = 'approved')`
/** The case's finance row (created with the case, or the imported spreadsheet row) is Paid. */
export const casePaid = sql<boolean>`exists (select 1 from idesign_orders paid_io where (paid_io.case_id = ${idesignCases.id} or paid_io.id = ${idesignCases.importedOrderId}) and paid_io.payment_status = 'Paid')`
const caseCategory = sql`coalesce((select io.category from idesign_orders io where io.id = ${idesignCases.importedOrderId}), case when ${idesignCases.orderType} = 'occlusal_positioner' then 'Occlusal Positioner' else 'iAlign' end)`
/** Doctor's country, then the spreadsheet's, then the sales rep's. */
const caseCountry = sql`coalesce(
  nullif((select u.country from admin_users u where u.id = ${idesignCases.doctorAccountId}), ''),
  nullif((select io.country from idesign_orders io where io.id = ${idesignCases.importedOrderId}), ''),
  nullif((select u.country from admin_users u where u.id = ${idesignCases.salesAccountId}), '')
)`

export function caseListConditions(filters: CaseListFilters): SQL[] {
  const conditions: SQL[] = []
  if (filters.progress) conditions.push(eq(idesignCases.latestProgress, filters.progress))
  if (filters.open) conditions.push(notInArray(idesignCases.latestProgress, [...IDESIGN_CLOSED_PROGRESS]))
  if (filters.submitted) conditions.push(sql`${idesignCases.latestProgress} <> 'Entering Info'`)
  if (filters.approved) conditions.push(sql`${caseApprovedOn} is not null`)
  if (filters.paid) conditions.push(casePaid)
  if (filters.createdFrom) conditions.push(sql`${caseCreatedOn} >= ${filters.createdFrom}::date`)
  if (filters.createdTo) conditions.push(sql`${caseCreatedOn} <= ${filters.createdTo}::date`)
  if (filters.approvedFrom) conditions.push(sql`${caseApprovedOn} >= ${filters.approvedFrom}::date`)
  if (filters.approvedTo) conditions.push(sql`${caseApprovedOn} <= ${filters.approvedTo}::date`)
  if (filters.doctorId) conditions.push(eq(idesignCases.doctorAccountId, Number(filters.doctorId)))
  if (filters.salesId === NO_SALES) conditions.push(isNull(idesignCases.salesAccountId))
  else if (filters.salesId) conditions.push(eq(idesignCases.salesAccountId, Number(filters.salesId)))
  if (filters.category) conditions.push(sql`${caseCategory} = ${filters.category}`)
  if (filters.country) conditions.push(sql`${caseCountry} = ${filters.country}`)
  return conditions
}

/** A finance row's country: the doctor's, then the spreadsheet's, then the sales rep's. */
export const financeCountry = sql<string | null>`coalesce(
  nullif((select u.country from admin_users u where u.id = ${idesignOrders.doctorAccountId}), ''),
  nullif(${idesignOrders.country}, ''),
  nullif((select u.country from admin_users u where u.id = ${idesignOrders.salesAccountId}), '')
)`

/** Overview filters on the Finance list. Status, overdue and category are handled by the Finance route itself. */
export function financeListConditions(filters: FinanceListFilters): SQL[] {
  const conditions: SQL[] = []
  if (filters.invoiced) conditions.push(inArray(idesignOrders.paymentStatus, ['Paid', 'Unpaid']))
  if (filters.invoiceFrom) conditions.push(sql`${idesignOrders.invoiceDate} >= ${filters.invoiceFrom}::date`)
  if (filters.invoiceTo) conditions.push(sql`${idesignOrders.invoiceDate} <= ${filters.invoiceTo}::date`)
  if (filters.paidFrom || filters.paidTo) {
    // Paid in the range: a Paid installment dated in it, or, for a record without installments, Paid on a date in it.
    const inRange = (column: SQL) => sql.join([sql`true`, ...(filters.paidFrom ? [sql`${column} >= ${filters.paidFrom}::date`] : []), ...(filters.paidTo ? [sql`${column} <= ${filters.paidTo}::date`] : [])], sql` and `)
    conditions.push(sql`(case when exists (select 1 from finance_payments fp where fp.finance_id = ${idesignOrders.id})
      then exists (select 1 from finance_payments fp where fp.finance_id = ${idesignOrders.id} and fp.payment_status = 'Paid' and ${inRange(sql`fp.payment_date`)})
      else ${idesignOrders.paymentStatus} = 'Paid' and ${inRange(sql`${idesignOrders.paymentDate}`)} end)`)
  }
  if (filters.doctorId) conditions.push(eq(idesignOrders.doctorAccountId, Number(filters.doctorId)))
  if (filters.salesId === NO_SALES) conditions.push(isNull(idesignOrders.salesAccountId))
  else if (filters.salesId) conditions.push(eq(idesignOrders.salesAccountId, Number(filters.salesId)))
  if (filters.country) conditions.push(sql`${financeCountry} = ${filters.country}`)
  return conditions
}

/** The submitting doctor's country, else the first of their sales reps' countries. */
const labCountry = sql`coalesce(
  nullif((select u.country from admin_users u where u.id = ${orders.submittedBy}), ''),
  (select s.country from sales_doctor_assignments a join admin_users s on s.id = a.sales_id where a.doctor_id = ${orders.submittedBy} and coalesce(s.country, '') <> '' order by a.created_at limit 1)
)`

export function labListConditions(filters: Omit<LabListFilters, 'status'>): SQL[] {
  const conditions: SQL[] = []
  if (filters.createdFrom) conditions.push(sql`(${orders.createdAt} at time zone 'UTC')::date >= ${filters.createdFrom}::date`)
  if (filters.createdTo) conditions.push(sql`(${orders.createdAt} at time zone 'UTC')::date <= ${filters.createdTo}::date`)
  if (filters.doctorId) conditions.push(eq(orders.submittedBy, Number(filters.doctorId)))
  if (filters.salesId === NO_SALES) conditions.push(sql`${orders.submittedBy} not in (select a.doctor_id from sales_doctor_assignments a)`)
  else if (filters.salesId) conditions.push(sql`${orders.submittedBy} in (select a.doctor_id from sales_doctor_assignments a where a.sales_id = ${Number(filters.salesId)})`)
  if (filters.country) conditions.push(sql`${labCountry} = ${filters.country}`)
  return conditions
}
