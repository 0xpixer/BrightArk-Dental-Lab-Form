import { NextResponse } from 'next/server'
import { desc, eq } from 'drizzle-orm'
import { requireSession } from '@/lib/admin/session'
import { getDb } from '@/lib/db/client'
import { financeVisibleCondition } from '@/lib/finance/server'
import { withInstallments } from '@/lib/finance/paymentsServer'
import { adminUsers, appSettings, idesignCases, idesignOrders, idesignTreatmentPlans, orders, salesDoctorAssignments } from '@/lib/db/schema'
import { isAdminRole, isDesignerRole, isSalesRole, SALES_ROLES } from '@/lib/admin/roles'
import { ALIGNER_CATEGORY, financeTabForCategory, POSITIONER_CATEGORY } from '@/lib/finance/calc'
import { CLEAR_ALIGNER, OCCLUSAL_POSITIONER } from '@/lib/idesign/orderTypes'
import { getSalesScopeIds } from '@/lib/sales/access'
import { buildOverviewMetrics } from '@/lib/overviewMetrics'
import { latestOrderMessageAt, unreadLatestOrderMessageCondition } from '@/lib/orderUnread'
import { buildLabExtras } from '@/lib/overview/partner'
import { parsePeriod, periodOptions } from '@/lib/overview/period'
import { casePaid } from '@/lib/overview/listConditions'
import {
  buildAdminAlignerOverview,
  buildAdminFinance,
  buildAdminLabOverview,
  buildDevicesOverview,
  parseSalesTargets,
  registeredDoctors,
  SALES_TARGETS_KEY,
  type AdminCaseInput,
  type AdminLabOrderInput,
} from '@/lib/overview/admin'

type Tab = 'aligners' | 'positioner' | 'lab' | 'devices'

/**
 * Admin / superadmin / designer / sales overview. Data volumes are small (hundreds of rows), so rows are
 * loaded once and the country / sales / doctor / category / period filters are applied in memory. That keeps
 * every panel, filter option and total on the same resolved country. Sales see only their own scope
 * (a director: their team), the same rows the case, order and Finance lists show them.
 *
 * Every number here has a matching list filter (src/lib/overview/listConditions.ts); keep the two in step.
 */
export async function GET(request: Request) {
  const { session, error } = await requireSession()
  if (error) return error
  const role = session!.user.role
  const designer = isDesignerRole(role)
  const sales = isSalesRole(role)
  if (!isAdminRole(role) && !designer && !sales) return NextResponse.json({ error: 'Forbidden' }, { status: 403 })

  const userId = Number(session!.user.id)
  const { searchParams } = new URL(request.url)
  const requestedTab = searchParams.get('tab')
  const tab: Tab = requestedTab === 'positioner' ? 'positioner' : designer ? 'aligners' : requestedTab === 'lab' || requestedTab === 'devices' ? requestedTab : 'aligners'
  const country = searchParams.get('country')?.trim() || ''
  const salesId = Number(searchParams.get('salesId')) || null
  const doctorId = Number(searchParams.get('doctorId')) || null
  const category = searchParams.get('category')?.trim() || ''
  const now = new Date()
  const today = now.toISOString().slice(0, 10)
  const period = parsePeriod(searchParams.get('period'), now)
  const db = getDb()

  const [accounts, assignments] = await Promise.all([
    db.select({ id: adminUsers.id, name: adminUsers.fullName, username: adminUsers.username, role: adminUsers.role, country: adminUsers.country, isActive: adminUsers.isActive, clinicName: adminUsers.clinicName, createdAt: adminUsers.createdAt }).from(adminUsers),
    db.select({ salesId: salesDoctorAssignments.salesId, doctorId: salesDoctorAssignments.doctorId, createdAt: salesDoctorAssignments.createdAt }).from(salesDoctorAssignments).orderBy(salesDoctorAssignments.createdAt),
  ])
  const accountById = new Map(accounts.map((account) => [account.id, { ...account, label: account.name || account.username }]))
  const salesByDoctor = new Map<number, number[]>()
  for (const row of assignments) salesByDoctor.set(row.doctorId, [...(salesByDoctor.get(row.doctorId) ?? []), row.salesId])

  // Sales scope: their own account, or a director's team. Doctors are everyone ever assigned to it (as the lists do).
  const scopeSalesIds = sales ? new Set(await getSalesScopeIds(userId)) : null
  const scopeDoctorIds = scopeSalesIds ? new Set(assignments.filter((row) => scopeSalesIds.has(row.salesId)).map((row) => row.doctorId)) : null
  if (salesId && scopeSalesIds && !scopeSalesIds.has(salesId)) return NextResponse.json({ error: 'Selected sales account is unavailable' }, { status: 400 })

  const salesAccounts = accounts
    .filter((account) => (SALES_ROLES as readonly string[]).includes(account.role) && account.isActive && (!scopeSalesIds || scopeSalesIds.has(account.id)))
    .map((account) => ({ id: account.id, name: account.name || account.username, country: account.country }))
    .sort((left, right) => left.name.localeCompare(right.name))
  const salesInCountry = salesAccounts.filter((account) => !country || account.country === country)
  const accountCountries = accounts
    .filter((account) => (account.role === 'doctor' && (!scopeDoctorIds || scopeDoctorIds.has(account.id))) || ((SALES_ROLES as readonly string[]).includes(account.role) && (!scopeSalesIds || scopeSalesIds.has(account.id))))
    .map((account) => account.country)
  const countryOptions = (extra: Array<string | null>) => [...new Set([...accountCountries, ...extra].filter((value): value is string => Boolean(value)))].sort()
  // A case or finance row belongs to its doctor's country; imported rows fall back to the spreadsheet country, then the sales account.
  const resolveCountry = (doctor: number | null, salesAccount: number | null, source: string | null) =>
    (doctor ? accountById.get(doctor)?.country : null) || source || (salesAccount ? accountById.get(salesAccount)?.country : null) || null
  // A doctor (or lab order) country: the doctor's own, else the first of their sales reps' countries.
  const doctorCountry = (doctor: number | null) => doctor
    ? accountById.get(doctor)?.country || (salesByDoctor.get(doctor) ?? []).map((id) => accountById.get(id)?.country).find(Boolean) || null
    : null

  const base = {
    tab,
    viewer: sales ? 'sales' as const : designer ? 'designer' as const : 'admin' as const,
    canSeeLab: !designer,
    canSeeFinance: !designer,
    canManageTargets: isAdminRole(role),
    filters: { country, salesId, doctorId, category },
    period,
    periodOptions: periodOptions(now),
    generatedAt: now.toISOString(),
  }

  const loadFinanceRows = async () => {
    if (designer) return []
    const rows = await db.select({
      id: idesignOrders.id,
      paymentStatus: idesignOrders.paymentStatus,
      dueDate: idesignOrders.dueDate,
      invoiceDate: idesignOrders.invoiceDate,
      paymentDate: idesignOrders.paymentDate,
      originalPrice: idesignOrders.originalPrice,
      discount: idesignOrders.discount,
      totalAmount: idesignOrders.totalAmount,
      currency: idesignOrders.originalCurrency,
      category: idesignOrders.category,
      purchasedProducts: idesignOrders.purchasedProducts,
      doctorAccountId: idesignOrders.doctorAccountId,
      salesAccountId: idesignOrders.salesAccountId,
      sourceCountry: idesignOrders.country,
    }).from(idesignOrders).where(financeVisibleCondition())
    // Same scope as the Finance page for sales: rows of their doctors or filed under their sales accounts.
    // Installments are attached so Paid totals count each one on its own payment date.
    return withInstallments(rows).then((list) => list.filter((row) => !scopeSalesIds
      || (row.doctorAccountId !== null && scopeDoctorIds!.has(row.doctorAccountId))
      || (row.salesAccountId !== null && scopeSalesIds.has(row.salesAccountId))))
  }
  const scopeFinance = <T extends { doctorAccountId: number | null; salesAccountId: number | null; sourceCountry: string | null }>(rows: T[]) => rows.filter((row) =>
    (!country || resolveCountry(row.doctorAccountId, row.salesAccountId, row.sourceCountry) === country)
    && (!salesId || row.salesAccountId === salesId)
    && (!doctorId || row.doctorAccountId === doctorId))

  // Occlusal Positioner is the same case workflow, on its own cases and Finance rows.
  if (tab === 'aligners' || tab === 'positioner') {
    const [caseRows, financeRows, targetRow, approvals] = await Promise.all([
      db.select({
        id: idesignCases.id,
        orderNo: idesignCases.orderNo,
        patientName: idesignCases.patientName,
        latestProgress: idesignCases.latestProgress,
        createdAt: idesignCases.createdAt,
        updatedAt: idesignCases.updatedAt,
        doctorAccountId: idesignCases.doctorAccountId,
        salesAccountId: idesignCases.salesAccountId,
        sourceCreatedOn: idesignOrders.sourceCreatedOn,
        sourceUpdatedOn: idesignOrders.sourceUpdatedOn,
        sourceDoctorName: idesignOrders.doctorName,
        sourceSalesName: idesignOrders.salespersonName,
        sourceCountry: idesignOrders.country,
        category: idesignOrders.category,
        paid: casePaid,
      }).from(idesignCases).leftJoin(idesignOrders, eq(idesignOrders.id, idesignCases.importedOrderId)).where(eq(idesignCases.orderType, tab === 'positioner' ? OCCLUSAL_POSITIONER : CLEAR_ALIGNER)),
      loadFinanceRows(),
      db.select({ value: appSettings.value }).from(appSettings).where(eq(appSettings.key, SALES_TARGETS_KEY)).limit(1),
      db.select({ caseId: idesignTreatmentPlans.caseId, approvedAt: idesignTreatmentPlans.approvedAt }).from(idesignTreatmentPlans).where(eq(idesignTreatmentPlans.status, 'approved')),
    ])
    // Earliest approval per case, for the "approved" counts.
    const approvedOnByCase = new Map<number, string>()
    for (const row of approvals) {
      if (!row.approvedAt) continue
      const day = row.approvedAt.toISOString().slice(0, 10)
      const current = approvedOnByCase.get(row.caseId)
      if (!current || day < current) approvedOnByCase.set(row.caseId, day)
    }

    const allCases = caseRows
      // Sales see the cases filed under their sales accounts, as on the case list.
      .filter((row) => !scopeSalesIds || (row.salesAccountId !== null && scopeSalesIds.has(row.salesAccountId)))
      .map((row) => {
        const updated = row.updatedAt.toISOString()
        return {
          id: row.id,
          orderNo: row.orderNo,
          patientName: row.patientName,
          latestProgress: row.latestProgress,
          createdOn: row.sourceCreatedOn ?? row.createdAt.toISOString().slice(0, 10),
          updatedAt: row.sourceUpdatedOn && row.sourceUpdatedOn > updated.slice(0, 10) ? `${row.sourceUpdatedOn}T00:00:00.000Z` : updated,
          doctorAccountId: row.doctorAccountId,
          doctorName: (row.doctorAccountId ? accountById.get(row.doctorAccountId)?.label : null) ?? row.sourceDoctorName ?? null,
          salesAccountId: row.salesAccountId,
          salesName: (row.salesAccountId ? accountById.get(row.salesAccountId)?.label : null) ?? row.sourceSalesName ?? null,
          category: row.category ?? (tab === 'positioner' ? POSITIONER_CATEGORY : ALIGNER_CATEGORY),
          approvedOn: approvedOnByCase.get(row.id) ?? null,
          paid: Boolean(row.paid),
          country: resolveCountry(row.doctorAccountId, row.salesAccountId, row.sourceCountry),
        }
      })
    const countries = countryOptions(allCases.map((row) => row.country))
    const inCountry = allCases.filter((row) => !country || row.country === country)
    const doctorOptions = uniqueDoctors(inCountry.filter((row) => !salesId || row.salesAccountId === salesId))
    const cases: AdminCaseInput[] = inCountry.filter((row) =>
      (!salesId || row.salesAccountId === salesId)
      && (!doctorId || row.doctorAccountId === doctorId)
      && (!category || row.category === category))

    // Sales shown in targets: everyone in the selected country, plus anyone with cases in the filtered set.
    const salesWithCases = new Set(cases.map((row) => row.salesAccountId))
    const leaderboardSales = salesAccounts.filter((account) => (salesId ? account.id === salesId : (!country || account.country === country || salesWithCases.has(account.id))))
    const targets = parseSalesTargets(targetRow[0]?.value)

    const scopedFinanceRows = scopeFinance(financeRows).filter((row) => (tab === 'positioner' ? row.category === POSITIONER_CATEGORY : row.category !== 'Dental Lab' && row.category !== POSITIONER_CATEGORY) && (!category || row.category === category))
    // The payments panel matches the Finance page's tab of the same category (iAlign only for Clear Aligners); the case volume chart still uses every category.
    const finance = designer ? null : buildAdminFinance(scopedFinanceRows.filter((row) => financeTabForCategory(row.category) === tab), today, period)
    const payments = scopedFinanceRows.flatMap((row) => row.paymentStatus === 'Paid' && row.paymentDate ? [{ paidOn: row.paymentDate, category: row.category, salesAccountId: row.salesAccountId, aligner: financeTabForCategory(row.category) === 'aligners' }] : [])

    return NextResponse.json({
      ...base,
      options: { countries, sales: salesInCountry.map(({ id, name }) => ({ id, name })), doctors: doctorOptions, categories: [...new Set(allCases.map((row) => row.category))].sort() },
      aligners: buildAdminAlignerOverview(cases, leaderboardSales, designer || tab === 'positioner' ? {} : targets, now, payments, period),
      registered: designer ? null : registeredDoctors(scopedDoctors(), period),
      finance,
      allTargets: isAdminRole(role) && tab === 'aligners' ? salesAccounts.map((account) => ({ id: account.id, name: account.name, country: account.country, target: targets[account.id] ?? 0 })) : [],
    })
  }

  if (tab === 'devices') {
    const financeRows = await loadFinanceRows()
    const deviceRows = financeRows.filter((row) => financeTabForCategory(row.category) === 'devices')
    const rows = scopeFinance(deviceRows).filter((row) => !category || row.category === category)
    const doctors = new Map<number, { id: number; name: string }>()
    for (const row of deviceRows) {
      if (!row.doctorAccountId || (salesId && row.salesAccountId !== salesId)) continue
      if (country && resolveCountry(row.doctorAccountId, row.salesAccountId, row.sourceCountry) !== country) continue
      doctors.set(row.doctorAccountId, { id: row.doctorAccountId, name: accountById.get(row.doctorAccountId)?.label ?? 'Doctor' })
    }
    return NextResponse.json({
      ...base,
      options: {
        countries: countryOptions(deviceRows.map((row) => resolveCountry(row.doctorAccountId, row.salesAccountId, row.sourceCountry))),
        sales: salesInCountry.map(({ id, name }) => ({ id, name })),
        doctors: [...doctors.values()].sort((left, right) => left.name.localeCompare(right.name)),
        categories: [...new Set(deviceRows.map((row) => row.category))].sort(),
      },
      devices: buildDevicesOverview(rows, period),
      finance: buildAdminFinance(rows, today, period),
    })
  }

  // ---------- Dental Lab ----------
  const [orderRows, financeRows, unread] = await Promise.all([
    db.select({ id: orders.id, orderNo: orders.orderNo, patientName: orders.patientName, status: orders.status, treatmentType: orders.treatmentType, createdAt: orders.createdAt, statusUpdatedAt: orders.statusUpdatedAt, submittedBy: orders.submittedBy, dentist: orders.dentist }).from(orders),
    loadFinanceRows(),
    (async () => {
      const latestMessageAt = latestOrderMessageAt()
      return db.select({ orderId: orders.id, orderNo: orders.orderNo, patientName: orders.patientName, latestMessageAt }).from(orders).where(unreadLatestOrderMessageCondition(userId)).orderBy(desc(latestMessageAt)).limit(50)
    })(),
  ])

  const allOrders = orderRows
    // Sales see orders submitted by their doctors, as on the order list.
    .filter((row) => !scopeDoctorIds || (row.submittedBy !== null && scopeDoctorIds.has(row.submittedBy)))
    .map((row) => {
      const doctor = row.submittedBy ? accountById.get(row.submittedBy) : null
      return {
        id: row.id,
        orderNo: row.orderNo,
        patientName: row.patientName,
        status: row.status,
        treatmentType: row.treatmentType,
        createdAt: row.createdAt.toISOString(),
        statusUpdatedAt: row.statusUpdatedAt.toISOString(),
        doctorId: doctor?.role === 'doctor' ? doctor.id : null,
        doctorName: doctor?.role === 'doctor' ? doctor.label : row.dentist,
        submittedBy: row.submittedBy,
        salesIds: row.submittedBy ? salesByDoctor.get(row.submittedBy) ?? [] : [],
        country: doctorCountry(row.submittedBy),
      }
    })
  const countries = countryOptions(allOrders.map((row) => row.country))
  const inCountry = allOrders.filter((row) => !country || row.country === country)
  const labRows: AdminLabOrderInput[] = inCountry.filter((row) => (!salesId || row.salesIds.includes(salesId)) && (!doctorId || row.submittedBy === doctorId))
  const scopedIds = new Set(labRows.map((row) => row.id))
  const doctorOptions = [...new Map(inCountry.filter((row) => row.doctorId && (!salesId || row.salesIds.includes(salesId))).map((row) => [row.doctorId!, { id: row.doctorId!, name: row.doctorName ?? 'Doctor' }])).values()].sort((left, right) => left.name.localeCompare(right.name))

  return NextResponse.json({
    ...base,
    options: { countries, sales: salesInCountry.map(({ id, name }) => ({ id, name })), doctors: doctorOptions, categories: [] },
    lab: {
      metrics: buildOverviewMetrics(labRows, 'month', now),
      ...buildLabExtras(labRows.map((row) => ({ ...row, submittedBy: row.doctorId }))),
      ...buildAdminLabOverview(labRows, salesInCountry, now, period),
      newMessages: unread.filter((row) => scopedIds.has(row.orderId)).slice(0, 8),
    },
    finance: buildAdminFinance(scopeFinance(financeRows.filter((row) => row.category === 'Dental Lab')), today, period),
  })

  /** Doctor accounts in scope and filters, for the Register tile. */
  function scopedDoctors() {
    return accounts
      .filter((account) => account.role === 'doctor'
        && (!scopeDoctorIds || scopeDoctorIds.has(account.id))
        && (!country || doctorCountry(account.id) === country)
        && (!salesId || (salesByDoctor.get(account.id) ?? []).includes(salesId))
        && (!doctorId || account.id === doctorId))
      .map((account) => {
        const salesNames = (salesByDoctor.get(account.id) ?? []).map((id) => accountById.get(id)?.label).filter(Boolean)
        return { id: account.id, name: account.name || account.username, clinicName: account.clinicName, country: doctorCountry(account.id), salesName: salesNames.join(', ') || null, createdAt: account.createdAt.toISOString() }
      })
  }
}

function uniqueDoctors(rows: Array<{ doctorAccountId: number | null; doctorName: string | null }>) {
  const map = new Map<number, { id: number; name: string }>()
  for (const row of rows) if (row.doctorAccountId) map.set(row.doctorAccountId, { id: row.doctorAccountId, name: row.doctorName ?? 'Doctor' })
  return [...map.values()].sort((left, right) => left.name.localeCompare(right.name))
}
