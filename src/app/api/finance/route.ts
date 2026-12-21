import { NextResponse } from 'next/server'
import { and, count, desc, eq, ilike, inArray, notInArray, or, sql, type AnyColumn, type SQL } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { adminUsers, idesignCases, idesignOrders } from '@/lib/db/schema'
import { isPortalRole, isSalesRole } from '@/lib/admin/roles'
import { buildFinanceMonthSummary, FINANCE_CATEGORY_TABS } from '@/lib/finance/calc'
import { canManageFinance, canViewFinance, financeRowSchema, financeRowValues, financeTabCategories, FINANCE_PAYMENT_STATUSES, isAllowedInvoiceUrl, parseFinanceTab } from '@/lib/finance/finance'
import {
  financeBaseQuery,
  financeVisibleCondition,
  financeOverdueCondition,
  getActiveDoctor,
  getActiveDoctors,
  getActiveSalesAccount,
  getActiveSalesAccounts,
  getDoctorSalesAccount,
  getFinanceScope,
  serializeFinanceRow,
} from '@/lib/finance/server'
import { financeLockError } from '@/lib/finance/accessServer'
import { loadFinancePayments, serializeFinancePayment, withInstallments } from '@/lib/finance/paymentsServer'
import { NO_SALES, parseFinanceListFilters } from '@/lib/overview/links'
import { financeCountry, financeListConditions } from '@/lib/overview/listConditions'
import { parsePeriod } from '@/lib/overview/period'

export async function GET(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  const role = session!.user.role
  if (!canViewFinance(role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const userId = Number(session!.user.id)
  const lockError = await financeLockError(request, userId, role)
  if (lockError) return lockError
  const canManage = canManageFinance(role)
  const { searchParams } = new URL(request.url)
  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit')) || 25))
  const search = searchParams.get('search')?.trim()
  const category = searchParams.get('category')?.trim()
  const status = searchParams.get('status')?.trim()
  const overdueOnly = searchParams.get('overdue') === '1'
  const tab = parseFinanceTab(searchParams.get('tab'))
  const tabCategories = financeTabCategories(tab)
  const today = new Date().toISOString().slice(0, 10)

  const scope = await getFinanceScope(userId, role)
  const conditions: SQL[] = [financeVisibleCondition()]
  if (scope) conditions.push(scope)
  // Devices & Service also takes any category outside the known list, so no row falls between tabs.
  // Overview has no category condition: it is every tab's rows together.
  if (tab === 'devices') conditions.push(notInArray(idesignOrders.category, FINANCE_CATEGORY_TABS.filter((value) => value !== 'devices').flatMap(financeTabCategories)))
  else if (tab !== 'overview') conditions.push(inArray(idesignOrders.category, tabCategories))
  // Month cards cover the whole tab in the viewer's scope; the search and filters below don't change them.
  const month = today.slice(0, 7)
  const monthStart = `${month}-01`
  const inMonth = (column: AnyColumn) => sql`(${column} >= ${monthStart}::date and ${column} < (${monthStart}::date + interval '1 month'))`
  // Invoiced this month (Due), paid this month (Paid, by payment date), or still Unpaid from any month.
  const paidInstallmentInMonth = sql`exists (select 1 from finance_payments fp where fp.finance_id = ${idesignOrders.id} and fp.payment_status = 'Paid' and fp.payment_date >= ${monthStart}::date and fp.payment_date < (${monthStart}::date + interval '1 month'))`
  const monthWhere = and(...conditions, or(inMonth(idesignOrders.invoiceDate), inMonth(idesignOrders.paymentDate), eq(idesignOrders.paymentStatus, 'Unpaid'), paidInstallmentInMonth))
  // Country / Sales / Doctor options: every value among the tab's rows in the viewer's scope.
  const optionsWhere = and(...conditions)
  if (category) conditions.push(eq(idesignOrders.category, category))
  // Period: the invoice date, or the record's created date while no invoice has been issued.
  const periodParam = searchParams.get('period')?.trim()
  const period = periodParam ? parsePeriod(periodParam) : null
  if (period) conditions.push(sql`coalesce(${idesignOrders.invoiceDate}, ${idesignOrders.sourceCreatedOn}) between ${period.start}::date and ${period.end}::date`)
  if (status) conditions.push(eq(idesignOrders.paymentStatus, status))
  if (overdueOnly) conditions.push(financeOverdueCondition(today))
  // Overview links add date ranges and doctor / sales / country filters.
  conditions.push(...financeListConditions(parseFinanceListFilters(searchParams)))
  if (search) {
    const pattern = `%${search}%`
    conditions.push(or(
      ilike(idesignOrders.patientName, pattern),
      ilike(idesignOrders.orderNo, pattern),
      ilike(idesignCases.orderNo, pattern),
      ilike(idesignOrders.invoiceNo, pattern),
      ilike(idesignOrders.purchasedProducts, pattern),
      ...(canManage ? [ilike(idesignOrders.doctorName, pattern)] : []),
    )!)
  }
  const where = conditions.length ? and(...conditions) : undefined

  const db = getDb()
  const portal = isPortalRole(role)
  const [rows, totals, doctors, monthRows, scopeRows, salesAccounts] = await Promise.all([
    financeBaseQuery().where(where).orderBy(desc(idesignOrders.sourceCreatedOn), desc(idesignOrders.id)).limit(limit).offset((page - 1) * limit),
    db.select({ count: count() }).from(idesignOrders).leftJoin(idesignCases, eq(idesignCases.importedOrderId, idesignOrders.id)).where(where),
    canManage ? getActiveDoctors() : Promise.resolve([]),
    financeBaseQuery().where(monthWhere),
    portal ? Promise.resolve([]) : db.selectDistinct({ country: financeCountry, salesId: idesignOrders.salesAccountId, doctorId: idesignOrders.doctorAccountId }).from(idesignOrders).where(optionsWhere),
    canManage ? getActiveSalesAccounts() : Promise.resolve([]),
  ])
  const total = totals[0]?.count ?? 0
  const payments = await loadFinancePayments(rows.map((row) => row.id))
  const monthRecords = await withInstallments(monthRows)
  const salesParam = searchParams.get('salesId')?.trim() || ''
  const filterOptions = await buildFilterOptions(scopeRows, searchParams.get('country')?.trim() || '', salesParam === NO_SALES ? NO_SALES : Number(salesParam) || 0)

  return NextResponse.json({
    rows: rows.map((row) => ({ ...serializeFinanceRow(row, canManage, today), payments: payments.filter((payment) => payment.financeId === row.id).map((payment) => serializeFinancePayment(payment, canManage, today)) })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    canManage,
    viewer: portal ? 'portal' : isSalesRole(role) ? 'sales' : 'admin',
    period,
    tab,
    summary: buildFinanceMonthSummary(monthRecords.map((row) => ({ ...row, currency: row.originalCurrency })), month, today),
    options: {
      categories: tabCategories,
      ...filterOptions,
      paymentStatuses: FINANCE_PAYMENT_STATUSES,
      doctors: doctors.map((doctor) => ({ id: doctor.id, name: doctor.fullName || doctor.username, clinicName: doctor.clinicName })),
      salesAccounts: salesAccounts.map((account) => ({ id: account.id, name: account.fullName || account.username })),
    },
  })
}

/** Country, Sales and Doctor choices; Sales narrow to the chosen country, Doctors to the country and sales rep (as on the Overview). */
async function buildFilterOptions(rows: Array<{ country: string | null; salesId: number | null; doctorId: number | null }>, country: string, salesId: number | typeof NO_SALES) {
  const ids = [...new Set(rows.flatMap((row) => [row.salesId, row.doctorId]).filter((id): id is number => Boolean(id)))]
  const names = new Map((ids.length ? await getDb().select({ id: adminUsers.id, fullName: adminUsers.fullName, username: adminUsers.username }).from(adminUsers).where(inArray(adminUsers.id, ids)) : []).map((user) => [user.id, user.fullName || user.username]))
  const named = (list: Array<number | null>) => [...new Set(list)].filter((id): id is number => Boolean(id && names.has(id))).map((id) => ({ id, name: names.get(id)! })).sort((left, right) => left.name.localeCompare(right.name))
  const inCountry = rows.filter((row) => !country || row.country === country)
  return {
    // "-" is the placeholder for an unknown country.
    countries: [...new Set(rows.map((row) => row.country).filter((value): value is string => Boolean(value) && value !== '-'))].sort(),
    sales: named(inCountry.map((row) => row.salesId)),
    filterDoctors: named(inCountry.filter((row) => !salesId || (salesId === NO_SALES ? row.salesId === null : row.salesId === salesId)).map((row) => row.doctorId)),
    /** Records in scope without a sales account (shown as "No sales" for admins). */
    unassignedSales: inCountry.some((row) => row.salesId === null),
  }
}

export async function POST(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  if (!canManageFinance(session!.user.role)) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const parsed = financeRowSchema.safeParse(await request.json().catch(() => null))
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? 'Invalid finance record' }, { status: 400 })
  const input = parsed.data
  if (!input.doctorAccountId) return NextResponse.json({ error: 'Assign the record to a doctor' }, { status: 400 })
  if (!isAllowedInvoiceUrl(input.invoiceFileUrl)) return NextResponse.json({ error: 'Upload the invoice file again' }, { status: 400 })

  const doctor = await getActiveDoctor(input.doctorAccountId)
  if (!doctor) return NextResponse.json({ error: 'Choose an active doctor account' }, { status: 400 })
  // The chosen Sales account, else the doctor's sales rep.
  const sales = input.salesAccountId ? await getActiveSalesAccount(input.salesAccountId) : input.salesAccountId === null ? null : await getDoctorSalesAccount(doctor.id)
  if (input.salesAccountId && !sales) return NextResponse.json({ error: 'Choose an active sales account' }, { status: 400 })
  const userId = Number(session!.user.id)
  const today = new Date().toISOString().slice(0, 10)

  const [created] = await getDb().insert(idesignOrders).values({
    ...financeRowValues(input),
    doctorAccountId: doctor.id,
    doctorName: doctor.fullName || doctor.username,
    salesAccountId: sales?.id ?? null,
    salespersonName: sales ? sales.fullName || sales.username : '-',
    country: doctor.country || '-',
    latestProgress: 'Entering Info',
    sourceCreatedOn: today,
    sourceUpdatedOn: today,
    createdBy: userId,
    assignmentUpdatedBy: userId,
    assignmentUpdatedAt: new Date(),
  }).returning({ id: idesignOrders.id })

  return NextResponse.json({ success: true, id: created.id }, { status: 201 })
}
