import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultPeriod, inPeriod, parseDateParam, parsePeriod, periodOptions, periodTarget, previousPeriod } from './period'
import { buildAdminAlignerOverview, buildAdminFinance, buildDevicesOverview, registeredDoctors, type AdminCaseInput } from './admin'
import { caseListHref, describeListFilters, financeListHref, labListHref, parseCaseListFilters, parseFinanceListFilters } from './links'

// Friday 27 Nov 2026
const now = new Date('2026-11-27T08:00:00Z')

test('the default period is this calendar month', () => {
  const period = defaultPeriod(now)
  assert.equal(period.value, 'month:2026-11')
  assert.equal(period.start, '2026-11-01')
  assert.equal(period.end, '2026-11-30')
  assert.match(period.label, /^This month/)
})

test('weeks run Monday to Sunday and invalid values fall back to this month', () => {
  const week = parsePeriod('week:2026-11-23', now)
  assert.deepEqual([week.kind, week.start, week.end], ['week', '2026-11-23', '2026-11-29'])
  assert.match(week.label, /^This week/)
  assert.equal(parsePeriod('week:2026-11-24', now).value, 'month:2026-11', 'not a Monday')
  assert.equal(parsePeriod('month:2027-01', now).value, 'month:2026-11', 'future month')
  assert.equal(parsePeriod('month:2026-13', now).value, 'month:2026-11')
  assert.equal(parsePeriod('garbage', now).value, 'month:2026-11')
  assert.equal(parsePeriod('month:2026-02', now).end, '2026-02-28')
})

test('previous period and options', () => {
  assert.equal(previousPeriod(parsePeriod('month:2026-01', now), now).value, 'month:2025-12')
  assert.equal(previousPeriod(parsePeriod('week:2026-11-23', now), now).value, 'week:2026-11-16')
  assert.deepEqual(periodOptions(now).map((option) => option.value), ['ytd', 'month:2026-11', 'month:2026-10', 'week:2026-11-23', 'week:2026-11-16'])
  assert.match(periodOptions(now)[2].label, /^Last month/)
  assert.match(periodOptions(now)[4].label, /^Last week/)
})

test('inPeriod compares the UTC day; weekly targets are a share of the month', () => {
  const period = parsePeriod('week:2026-11-23', now)
  assert.equal(inPeriod('2026-11-29T23:59:00.000Z', period), true)
  assert.equal(inPeriod('2026-11-30', period), false)
  assert.equal(inPeriod(null, period), false)
  assert.equal(periodTarget(30, period), 7)
  assert.equal(periodTarget(10, period), 3)
  assert.equal(periodTarget(10, defaultPeriod(now)), 10)
  assert.equal(parseDateParam('2026-02-30'), null)
  assert.equal(parseDateParam('2026-02-28'), '2026-02-28')
})

function adminCase(id: number, latestProgress: string, createdOn: string, approvedOn: string | null = null, extra: Partial<AdminCaseInput> = {}): AdminCaseInput {
  return { id, orderNo: `IDA-${id}`, patientName: `P${id}`, latestProgress, createdOn, updatedAt: '2026-11-20T00:00:00.000Z', doctorAccountId: 10, doctorName: 'Dr A', salesAccountId: 20, salesName: 'Sales A', category: 'iAlign', approvedOn, ...extra }
}

test('aligner totals follow the period; Active and To approve only count cases that existed by its end', () => {
  const cases = [
    adminCase(1, 'Lab Designing', '2026-11-24'),
    adminCase(2, 'Entering Info', '2026-11-25'),
    adminCase(3, 'Awaiting Approval', '2026-11-18'),
    adminCase(4, 'Approved', '2026-10-05', '2026-11-26'),
    adminCase(5, 'Completed', '2026-10-01', '2026-10-10'),
    adminCase(6, 'Lab Designing', '2026-11-17'),
  ]
  const payments = [
    { paidOn: '2026-11-24', category: 'iAlign', salesAccountId: 20, aligner: true },
    { paidOn: '2026-11-25', category: 'iScan', salesAccountId: 20, aligner: false },
    { paidOn: '2026-11-20', category: 'iAlign', salesAccountId: 20, aligner: true },
    { paidOn: '2026-11-26', category: 'iAlign', salesAccountId: 99, aligner: true },
  ]
  const week = buildAdminAlignerOverview(cases, [{ id: 20, name: 'Sales A' }], { 20: 30 }, now, payments, parsePeriod('week:2026-11-23', now))
  assert.equal(week.totals.newThisMonth, 2)
  assert.equal(week.totals.submitted, 1, 'Entering Info is not submitted')
  assert.equal(week.totals.newLastMonth, 2, 'previous week')
  assert.equal(week.totals.submittedPrevious, 2)
  assert.equal(week.totals.approvedThisMonth, 1)
  assert.equal(week.targets.totalTarget, 7)
  assert.equal(week.targets.actual, 1, 'targets count paid clear aligner cases of the sales account in the period')
  assert.equal(week.salesLeaderboard[0].paid, 1)

  const october = buildAdminAlignerOverview(cases, [], {}, now, [], parsePeriod('month:2026-10', now))
  assert.equal(october.totals.all, 2)
  assert.equal(october.totals.active, 1, 'case 4 existed; case 5 is closed')
  assert.equal(october.totals.awaitingApproval, 0)
  assert.equal(october.totals.approvedThisMonth, 1)
})

test('finance tiles: invoiced and unpaid by invoice date, paid by payment date, overdue right now', () => {
  const row = (paymentStatus: string, invoiceDate: string | null, paymentDate: string | null, totalAmount = '100') => ({ paymentStatus, invoiceDate, paymentDate, dueDate: null, originalPrice: null, discount: null, totalAmount, currency: 'SGD' })
  const finance = buildAdminFinance([
    row('Paid', '2026-10-20', '2026-11-03'),
    row('Paid', '2026-11-02', '2026-11-04'),
    row('Unpaid', '2026-11-10', null),
    row('Unpaid', '2026-08-01', null),
    row('Invoice not issue', null, null),
  ], '2026-11-27', defaultPeriod(now))
  assert.deepEqual(finance.counts, { invoiced: 2, paid: 2, unpaid: 1, overdue: 1, notInvoiced: 1 })
  assert.deepEqual(finance.paid, [{ currency: 'SGD', amount: 200 }])
})

test('devices overview groups invoices issued in the period by category and product', () => {
  const row = (category: string, product: string | null, paymentStatus: string, invoiceDate: string, paymentDate: string | null = null) => ({ category, purchasedProducts: product, paymentStatus, invoiceDate, paymentDate, dueDate: null, originalPrice: null, discount: null, totalAmount: '50', currency: 'IDR' })
  const devices = buildDevicesOverview([
    row('iScan', 'Scanner', 'Paid', '2026-11-02', '2026-11-05'),
    row('iScan', 'Scanner', 'Unpaid', '2026-11-12'),
    row('Others', null, 'Unpaid', '2026-11-15'),
    row('Others', 'Training', 'Paid', '2026-09-01', '2026-11-20'),
  ], defaultPeriod(now))
  assert.deepEqual(devices.byCategory.map((item) => [item.category, item.invoicedCount, item.paidCount]), [['Others', 1, 1], ['iScan', 2, 1]])
  assert.deepEqual(devices.products, [{ label: 'Scanner', count: 2 }, { label: 'Not specified', count: 1 }])
})

test('registered doctors are those created in the period, newest first', () => {
  const rows = [
    { id: 1, name: 'A', clinicName: null, country: null, salesName: null, createdAt: '2026-11-03T02:00:00.000Z' },
    { id: 2, name: 'B', clinicName: null, country: null, salesName: null, createdAt: '2026-10-30T02:00:00.000Z' },
    { id: 3, name: 'C', clinicName: null, country: null, salesName: null, createdAt: '2026-11-20T02:00:00.000Z' },
  ]
  assert.deepEqual(registeredDoctors(rows, defaultPeriod(now)).map((row) => row.id), [3, 1])
})

test('list links round-trip through the list parsers', () => {
  const href = caseListHref('/admin/idesign/orders', { submitted: true, createdFrom: '2026-11-01', createdTo: '2026-11-30', salesId: '20', country: 'Indonesia', category: '', open: false })
  assert.equal(href, '/admin/idesign/orders?submitted=1&createdFrom=2026-11-01&createdTo=2026-11-30&country=Indonesia&salesId=20')
  const parsed = parseCaseListFilters(new URLSearchParams(href.split('?')[1]))
  assert.equal(parsed.submitted, true)
  assert.equal(parsed.createdTo, '2026-11-30')
  assert.equal(parsed.salesId, '20')
  assert.equal(parsed.open, false)

  const finance = financeListHref('/admin/finance', { tab: 'aligners', status: 'Paid', paidFrom: '2026-11-01', paidTo: '2026-11-30' })
  assert.equal(finance, '/admin/finance?tab=aligners&status=Paid&paidFrom=2026-11-01&paidTo=2026-11-30')
  assert.equal(financeListHref('/admin/finance', { tab: 'overview', status: 'Paid' }), '/admin/finance?status=Paid')
  assert.equal(parseFinanceListFilters(new URLSearchParams('invoiceFrom=2026-13-01&doctorId=abc')).invoiceFrom, undefined)
  assert.equal(labListHref('/admin/submissions', { status: ['pending', 'in_production'] }), '/admin/submissions?status=pending&status=in_production')
  assert.deepEqual(describeListFilters({ createdFrom: '2026-11-01', createdTo: '2026-11-30', category: 'iAlign' }), ['Created 1 Nov 2026 – 30 Nov 2026', 'Category: Clear Aligners'])
})

test('year to date runs from 1 January to today and compares with the same stretch last year', () => {
  const ytd = parsePeriod('ytd', now)
  assert.deepEqual([ytd.kind, ytd.start, ytd.end, ytd.label], ['ytd', '2026-01-01', '2026-11-27', 'Year to date (2026)'])
  const previous = previousPeriod(ytd, now)
  assert.deepEqual([previous.start, previous.end], ['2025-01-01', '2025-11-27'])
  assert.equal(periodTarget(10, ytd), 110, 'January to November')
  assert.equal(inPeriod('2026-03-04', ytd), true)
  assert.equal(inPeriod('2025-12-31', ytd), false)
})

test('a custom range is inclusive, ends no later than today and compares with the days just before it', () => {
  const range = parsePeriod('range:2026-11-03_2026-11-12', now)
  assert.deepEqual([range.kind, range.start, range.end, range.label], ['range', '2026-11-03', '2026-11-12', '3 Nov – 12 Nov 2026'])
  const previous = previousPeriod(range, now)
  assert.deepEqual([previous.start, previous.end], ['2026-10-24', '2026-11-02'])
  assert.equal(parsePeriod('range:2026-11-20_2027-01-01', now).end, '2026-11-27', 'clamped to today')
  assert.equal(parsePeriod('range:2026-11-12_2026-11-03', now).value, 'month:2026-11', 'start after end')
  assert.equal(parsePeriod('range:2026-12-01_2026-12-05', now).value, 'month:2026-11', 'in the future')
  assert.equal(parsePeriod('range:2025-12-30_2026-01-02', now).label, '30 Dec 2025 – 2 Jan 2026')
  assert.equal(periodTarget(30, range), 10, '30 a month = 360 a year; 10 days of it, rounded up')
})

test('the overview funnel counts approvals and payments among the cases submitted in the period', () => {
  const cases = [
    adminCase(1, 'Approved', '2026-11-03', '2026-11-20', { paid: true }),
    adminCase(2, 'Awaiting Approval', '2026-11-05'),
    adminCase(3, 'Lab Designing', '2026-11-06', null, { paid: true }),
    adminCase(4, 'Entering Info', '2026-11-07', null, { paid: true }),
    adminCase(5, 'Approved', '2026-10-20', '2026-11-02', { paid: true }),
  ]
  const totals = buildAdminAlignerOverview(cases, [], {}, now, [], defaultPeriod(now)).totals
  assert.deepEqual([totals.submitted, totals.submittedApproved, totals.submittedPaid], [3, 1, 2])
})
