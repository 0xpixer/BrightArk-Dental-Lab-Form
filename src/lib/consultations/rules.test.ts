import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  DEFAULT_CONSULTATION_RULES as rules, bookingNumber, creditExpiryDate, creditTier, currentGrant, doctorCancelError,
  doctorCancelRefunds, doctorRescheduleError, expiryReminderDue, isExpiryMonth, nextGrantDate, orderBonusProgress, parseConsultationRules,
} from './rules'

test('Member, VIP, OEM and Distributor tags earn the member tier', () => {
  for (const tag of ['Member', 'VIP', 'OEM', 'Distributor', ' member ']) assert.equal(creditTier(tag), 'member')
  for (const tag of ['Regular', null, undefined, '']) assert.equal(creditTier(tag), 'regular')
})

test('members get a monthly grant, regular doctors a calendar-quarter grant (Jakarta time)', () => {
  const now = new Date('2027-05-15T03:00:00Z')
  assert.deepEqual(currentGrant('member', now, rules), { reason: 'member_monthly_grant', periodKey: '2027-05', amount: 1 })
  assert.deepEqual(currentGrant('regular', now, rules), { reason: 'regular_quarterly_grant', periodKey: '2027-Q2', amount: 1 })
  // 18:00Z on Mar 31 is already Apr 1 in Jakarta.
  assert.equal(currentGrant('regular', new Date('2027-03-31T18:00:00Z'), rules).periodKey, '2027-Q2')
})

test('next grant dates follow calendar months and quarters', () => {
  assert.equal(nextGrantDate('member', new Date('2027-05-15T03:00:00Z'), rules), '2027-06-01')
  assert.equal(nextGrantDate('regular', new Date('2027-05-15T03:00:00Z'), rules), '2027-07-01')
  assert.equal(nextGrantDate('member', new Date('2027-12-15T03:00:00Z'), rules), '2028-01-01')
  assert.equal(nextGrantDate('regular', new Date('2027-11-15T03:00:00Z'), rules), '2028-01-01')
})

test('credits expire on Dec 31; reminders go out from Dec 1 and Dec 24', () => {
  assert.equal(creditExpiryDate(new Date('2027-06-01T00:00:00Z'), rules), '2027-12-31')
  assert.equal(expiryReminderDue(new Date('2027-11-30T03:00:00Z'), rules), null)
  assert.deepEqual(expiryReminderDue(new Date('2027-12-01T03:00:00Z'), rules), { key: 'expiry-2027-30d', daysLeft: 31 })
  assert.deepEqual(expiryReminderDue(new Date('2027-12-24T03:00:00Z'), rules), { key: 'expiry-2027-7d', daysLeft: 8 })
  assert.equal(isExpiryMonth(new Date('2027-12-10T00:00:00Z'), rules), true)
  assert.equal(isExpiryMonth(new Date('2027-11-10T00:00:00Z'), rules), false)
})

test('cancellation refunds only 12+ hours before the start', () => {
  const now = new Date('2027-01-05T00:00:00Z')
  assert.equal(doctorCancelRefunds({ startsAt: new Date('2027-01-05T12:00:00Z'), status: 'confirmed', rescheduleCount: 0 }, now, rules), true)
  assert.equal(doctorCancelRefunds({ startsAt: new Date('2027-01-05T11:59:00Z'), status: 'confirmed', rescheduleCount: 0 }, now, rules), false)
  assert.equal(doctorCancelError({ startsAt: new Date('2027-01-04T23:00:00Z'), status: 'confirmed', rescheduleCount: 0 }, now), 'This consultation has already started.')
  assert.ok(doctorCancelError({ startsAt: new Date('2027-01-06T00:00:00Z'), status: 'cancelled', rescheduleCount: 0 }, now))
})

test('rescheduling needs 12+ hours notice and at most two changes', () => {
  const now = new Date('2027-01-05T00:00:00Z')
  const later = new Date('2027-01-06T00:00:00Z')
  assert.equal(doctorRescheduleError({ startsAt: later, status: 'confirmed', rescheduleCount: 1 }, now, rules), null)
  assert.match(doctorRescheduleError({ startsAt: later, status: 'confirmed', rescheduleCount: 2 }, now, rules) ?? '', /2 times/)
  assert.match(doctorRescheduleError({ startsAt: new Date('2027-01-05T06:00:00Z'), status: 'confirmed', rescheduleCount: 0 }, now, rules) ?? '', /12 hours/)
})

test('stored rules override defaults and ignore bad values', () => {
  const parsed = parseConsultationRules(JSON.stringify({ regularPerQuarter: 2, memberPerMonth: -1, periodTimezone: 'Asia/Shanghai' }))
  assert.equal(parsed.regularPerQuarter, 2)
  assert.equal(parsed.memberPerMonth, 1)
  assert.equal(parsed.periodTimezone, 'Asia/Shanghai')
  assert.deepEqual(parseConsultationRules('not json'), rules)
})

test('booking numbers carry the date', () => {
  assert.equal(bookingNumber(new Date('2027-01-05T00:00:00Z'), () => 0), 'CS270105-0000')
})

test('orderBonusProgress counts toward the next paid-order credit', () => {
  assert.deepEqual(orderBonusProgress(0, rules), { perCredit: 2, towardNext: 0, ordersToNext: 2 })
  assert.deepEqual(orderBonusProgress(1, rules), { perCredit: 2, towardNext: 1, ordersToNext: 1 })
  assert.deepEqual(orderBonusProgress(3, { ...rules, paidOrdersPerCredit: 3 }), { perCredit: 3, towardNext: 0, ordersToNext: 3 })
  assert.equal(orderBonusProgress(1, { ...rules, paidOrdersPerCredit: 0 }).perCredit, 1)
})
