import { test } from 'node:test'
import assert from 'node:assert/strict'
import { bookingEmail, bookingLarkText, buildIcs, creditExpiryEmail, formatInZone } from './messages'

const booking = {
  id: 7, bookingNo: 'CS270105-AB12', startsAt: new Date('2027-01-05T02:00:00Z'), endsAt: new Date('2027-01-05T02:30:00Z'),
  topic: 'treatment_plan', meetingUrl: 'https://zoom.us/j/123', doctorName: 'Dr Ayu', clinicName: 'Senyum Clinic',
  consultantName: 'Gong Li', caseLabel: 'A-001 — Budi',
}

test('times show in the reader zone', () => {
  assert.match(formatInZone(booking.startsAt, 'Asia/Jakarta'), /09:00 \(GMT\+7\)/)
  assert.match(formatInZone(booking.startsAt, 'Asia/Shanghai'), /10:00 \(GMT\+8\)/)
})

test('ics has a stable UID, UTC times and cancels cleanly', () => {
  const ics = buildIcs(booking, { now: new Date('2027-01-01T00:00:00Z') })
  assert.match(ics, /UID:consultation-7@brightark/)
  assert.match(ics, /DTSTART:20270105T020000Z/)
  assert.match(ics, /DTEND:20270105T023000Z/)
  assert.match(ics, /METHOD:PUBLISH/)
  assert.match(buildIcs(booking, { cancelled: true }), /STATUS:CANCELLED/)
  assert.ok(ics.split('\r\n').every((line) => line.length <= 75))
})

test('sales emails invite optional attendance; doctor cancellation states the credit outcome', () => {
  const sales = bookingEmail('booked', 'sales', booking, { timeZone: 'Asia/Jakarta', link: null })
  assert.match(sales.text, /attendance is optional/)
  assert.match(sales.text, /https:\/\/zoom\.us\/j\/123/)
  const late = bookingEmail('cancelled', 'doctor', booking, { timeZone: 'Asia/Jakarta', link: null, refunded: false })
  assert.match(late.text, /credit was not returned/)
  assert.doesNotMatch(late.text, /Meeting link/)
  assert.match(bookingEmail('cancelled', 'doctor', booking, { timeZone: 'Asia/Jakarta', link: null, refunded: true }).text, /credit has been returned/)
})

test('lark text uses Beijing time', () => {
  assert.match(bookingLarkText('booked', booking, null), /10:00 \(GMT\+8\)/)
})

test('expiry email pluralises', () => {
  assert.match(creditExpiryEmail({ doctorName: 'Dr Ayu', balance: 2, expiresOn: '2027-12-31', daysLeft: 31, link: null }).subject, /2 consultation credits expire/)
  assert.match(creditExpiryEmail({ doctorName: 'Dr Ayu', balance: 1, expiresOn: '2027-12-31', daysLeft: 8, link: null }).subject, /1 consultation credit expire/)
})
