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
