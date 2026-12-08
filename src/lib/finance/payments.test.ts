import { test } from 'node:test'
import assert from 'node:assert/strict'
import { deriveRecordFromPayments, financePaymentSchema, isPaymentOverdue, paymentDueDate, summarizePayments } from './payments'

const payment = (amount: number, paymentStatus: string, dates: { invoiceDate?: string; dueDate?: string; paymentDate?: string } = {}) => ({ amount: String(amount), paymentStatus, invoiceDate: dates.invoiceDate ?? null, dueDate: dates.dueDate ?? null, paymentDate: dates.paymentDate ?? null })
const record = (total: number | null, paymentStatus = 'Invoice not issue', invoiceDate: string | null = null) => ({ total, paymentStatus, invoiceDate })

test('summarizePayments adds paid and invoiced amounts and the balance', () => {
  const summary = summarizePayments(9_000_000, [payment(3_000_000, 'Paid'), payment(2_500_000, 'Paid'), payment(3_500_000, 'Unpaid')])
  assert.deepEqual(summary, { count: 3, paid: 5_500_000, invoicedUnpaid: 3_500_000, balance: 3_500_000 })
  assert.equal(summarizePayments(null, [payment(10, 'Paid')]).balance, null)
})

test('a payment is due the 5th of the month after its invoice unless it has its own due date', () => {
  assert.equal(paymentDueDate(payment(1, 'Unpaid', { invoiceDate: '2026-11-20' })), '2026-12-05')
  assert.equal(paymentDueDate(payment(1, 'Unpaid', { invoiceDate: '2026-11-20', dueDate: '2026-11-30' })), '2026-11-30')
  assert.equal(isPaymentOverdue(payment(1, 'Unpaid', { invoiceDate: '2026-10-01' }), '2026-11-06'), true)
  assert.equal(isPaymentOverdue(payment(1, 'Unpaid', { invoiceDate: '2026-10-01' }), '2026-11-05'), false)
  assert.equal(isPaymentOverdue(payment(1, 'Paid', { invoiceDate: '2026-10-01', paymentDate: '2026-12-01' }), '2026-12-08'), false)
})

test('a record with no payments is left alone', () => {
  assert.equal(deriveRecordFromPayments(record(100), []), null)
})

test('paid in full makes the record Paid on the last payment date', () => {
  const result = deriveRecordFromPayments(record(9_000_000), [
    payment(3_000_000, 'Paid', { invoiceDate: '2026-10-02', paymentDate: '2026-10-10' }),
    payment(6_000_000, 'Paid', { invoiceDate: '2026-11-03', paymentDate: '2026-11-25' }),
  ])
  assert.deepEqual(result, { paymentStatus: 'Paid', paymentDate: '2026-11-25', invoiceDate: '2026-10-02', dueDate: null })
})

test('an invoiced unpaid balance makes the record Unpaid, due with that payment', () => {
  const result = deriveRecordFromPayments(record(9_000_000, 'Invoice not issue', '2026-09-30'), [
    payment(3_000_000, 'Paid', { invoiceDate: '2026-10-02', paymentDate: '2026-10-10' }),
    payment(6_000_000, 'Unpaid', { invoiceDate: '2026-11-03' }),
  ])
  assert.deepEqual(result, { paymentStatus: 'Unpaid', paymentDate: null, invoiceDate: '2026-09-30', dueDate: '2026-12-05' })
})

test('part paid with the rest not invoiced yet is No invoice, so it is not overdue', () => {
  const result = deriveRecordFromPayments(record(9_000_000, 'Unpaid'), [payment(3_000_000, 'Paid', { invoiceDate: '2026-10-02', paymentDate: '2026-10-10' })])
  assert.equal(result?.paymentStatus, 'Invoice not issue')
  assert.equal(result?.dueDate, null)
})

test('only planned payments keep the record status', () => {
  assert.equal(deriveRecordFromPayments(record(100, 'Unpaid', '2026-11-01'), [payment(50, 'Invoice not issue')])?.paymentStatus, 'Unpaid')
})

test('a Paid payment needs its payment date and a positive amount', () => {
  assert.equal(financePaymentSchema.safeParse({ amount: '100', paymentStatus: 'Paid' }).success, false)
  assert.equal(financePaymentSchema.safeParse({ amount: '0', paymentStatus: 'Unpaid' }).success, false)
  const parsed = financePaymentSchema.parse({ amount: '1,500,000', paymentStatus: 'Paid', paymentDate: '2026-12-01' })
  assert.equal(parsed.amount, '1500000')
})

test('a payment link must be a full http(s) link', () => {
  assert.equal(financePaymentSchema.safeParse({ amount: '100', paymentStatus: 'Unpaid', paymentLink: 'pay.example.com' }).success, false)
  assert.equal(financePaymentSchema.parse({ amount: '100', paymentStatus: 'Unpaid', paymentLink: 'https://pay.example.com/dp' }).paymentLink, 'https://pay.example.com/dp')
})

import { buildFinanceMonthSummary, financeReceipts } from './calc'
import { buildAdminFinance } from '../overview/admin'
import { parsePeriod } from '../overview/period'

const priced = (paymentStatus: string, paymentDate: string | null, payments?: Array<ReturnType<typeof payment>>) => ({ paymentStatus, paymentDate, invoiceDate: '2026-11-02', dueDate: null, originalPrice: '80000000', discount: null, totalAmount: '80000000', currency: 'IDR', payments })

test('each paid installment is received on its own date; a record without installments on its payment date', () => {
  const split = priced('Unpaid', null, [payment(20_000_000, 'Paid', { paymentDate: '2026-11-10' }), payment(60_000_000, 'Unpaid', { invoiceDate: '2026-12-01' })])
  assert.deepEqual(financeReceipts(split).map(({ date, amount }) => ({ date, amount })), [{ date: '2026-11-10', amount: 20_000_000 }])
  assert.deepEqual(financeReceipts(priced('Paid', '2026-12-03')).map(({ date, amount }) => ({ date, amount })), [{ date: '2026-12-03', amount: 80_000_000 }])
  assert.equal(financeReceipts(priced('Unpaid', null)).length, 0)
})

test('Paid this month counts the installments paid in the month', () => {
  const rows = [
    priced('Paid', '2026-12-20', [payment(20_000_000, 'Paid', { paymentDate: '2026-11-10' }), payment(60_000_000, 'Paid', { paymentDate: '2026-12-20' })]),
    priced('Paid', '2026-12-05'),
  ]
  const november = buildFinanceMonthSummary(rows, '2026-11', '2026-11-30')
  assert.deepEqual(november.paid, [{ currency: 'IDR', amount: 20_000_000 }])
  assert.equal(november.counts.paid, 1)
  const december = buildFinanceMonthSummary(rows, '2026-12', '2026-12-31')
  assert.deepEqual(december.paid, [{ currency: 'IDR', amount: 140_000_000 }])
  assert.equal(december.counts.paid, 2)
})

test('the overview Paid tile counts installments by their own dates too', () => {
  const rows = [priced('Unpaid', null, [payment(20_000_000, 'Paid', { paymentDate: '2026-11-10' }), payment(60_000_000, 'Unpaid', { invoiceDate: '2026-11-20' })])]
  const finance = buildAdminFinance(rows, '2026-11-30', parsePeriod('month:2026-11', new Date('2026-11-30T00:00:00Z')))
  assert.deepEqual(finance.paid, [{ currency: 'IDR', amount: 20_000_000 }])
  assert.equal(finance.counts.paid, 1)
})

import { PgDialect } from 'drizzle-orm/pg-core'
import { financeListConditions } from '../overview/listConditions'

test('the Paid date filter checks installments first, then the record', () => {
  const query = new PgDialect().sqlToQuery(financeListConditions({ paidFrom: '2026-12-01', paidTo: '2026-12-31' })[0])
  const text = query.sql.replace(/\s+/g, ' ')
  assert.match(text, /case when exists \(select 1 from finance_payments fp where fp\.finance_id = "idesign_orders"\."id"\) then exists \(.*fp\.payment_status = 'Paid' and true and fp\.payment_date >= \$1::date and fp\.payment_date <= \$2::date\) else "idesign_orders"\."payment_status" = 'Paid' and true and "idesign_orders"\."payment_date" >= \$3::date and "idesign_orders"\."payment_date" <= \$4::date end/)
  assert.deepEqual(query.params, ['2026-12-01', '2026-12-31', '2026-12-01', '2026-12-31'])
})

import { financeRowSchema } from './finance'
import { NO_SALES, parseFinanceListFilters } from '../overview/links'

test('a finance record keeps, sets or clears its sales account', () => {
  const base = { patientName: 'Riki', category: 'Others', paymentStatus: 'Unpaid' }
  assert.equal(financeRowSchema.parse(base).salesAccountId, undefined)
  assert.equal(financeRowSchema.parse({ ...base, salesAccountId: 22 }).salesAccountId, 22)
  assert.equal(financeRowSchema.parse({ ...base, salesAccountId: null }).salesAccountId, null)
})

test('the "No sales" filter finds records without a sales account', () => {
  const filters = parseFinanceListFilters(new URLSearchParams(`salesId=${NO_SALES}`))
  assert.equal(filters.salesId, NO_SALES)
  const query = new PgDialect().sqlToQuery(financeListConditions(filters)[0])
  assert.equal(query.sql, '"idesign_orders"."sales_account_id" is null')
  assert.equal(parseFinanceListFilters(new URLSearchParams('salesId=abc')).salesId, undefined)
})
