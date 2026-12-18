import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dateInZone, generateSlots, minutesInZone, openIntervalsForDate, parseTimeOfDay, zonedTimeToUtc } from './time'

test('parseTimeOfDay accepts HH:MM up to 24:00 only', () => {
  assert.equal(parseTimeOfDay('09:30'), 570)
  assert.equal(parseTimeOfDay('24:00'), 1440)
  assert.equal(parseTimeOfDay('24:30'), null)
  assert.equal(parseTimeOfDay('9:60'), null)
  assert.equal(parseTimeOfDay(null), null)
})

test('zonedTimeToUtc converts Beijing and Jakarta wall time', () => {
  assert.equal(zonedTimeToUtc('2027-01-05', 10 * 60, 'Asia/Shanghai').toISOString(), '2027-01-05T02:00:00.000Z')
  assert.equal(zonedTimeToUtc('2027-01-05', 0, 'Asia/Jakarta').toISOString(), '2027-01-04T17:00:00.000Z')
})

test('zonedTimeToUtc handles daylight saving zones', () => {
  // Sydney is UTC+11 in January and UTC+10 in July.
  assert.equal(zonedTimeToUtc('2027-01-10', 9 * 60, 'Australia/Sydney').toISOString(), '2027-01-09T22:00:00.000Z')
  assert.equal(zonedTimeToUtc('2027-07-10', 9 * 60, 'Australia/Sydney').toISOString(), '2027-07-09T23:00:00.000Z')
})

test('dateInZone and minutesInZone read the local calendar', () => {
  const instant = new Date('2027-01-04T17:30:00Z')
  assert.equal(dateInZone(instant, 'Asia/Jakarta'), '2027-01-05')
  assert.equal(minutesInZone(instant, 'Asia/Jakarta'), 30)
  assert.equal(dateInZone(instant, 'UTC'), '2027-01-04')
})

test('openIntervalsForDate adds extra hours and removes blocked ones', () => {
  const weekly = [{ weekday: 2, startTime: '09:00', endTime: '12:00' }] // Tuesday
  assert.deepEqual(openIntervalsForDate('2027-01-05', weekly, []), [{ start: 540, end: 720 }])
  assert.deepEqual(openIntervalsForDate('2027-01-05', weekly, [{ date: '2027-01-05', startTime: '10:00', endTime: '10:30', kind: 'blocked' }]), [{ start: 540, end: 600 }, { start: 630, end: 720 }])
  assert.deepEqual(openIntervalsForDate('2027-01-05', weekly, [{ date: '2027-01-05', startTime: null, endTime: null, kind: 'blocked' }]), [])
  assert.deepEqual(openIntervalsForDate('2027-01-06', weekly, [{ date: '2027-01-06', startTime: '14:00', endTime: '15:00', kind: 'extra' }]), [{ start: 840, end: 900 }])
  assert.deepEqual(openIntervalsForDate('2027-01-05', weekly, [{ date: '2027-01-05', startTime: '11:00', endTime: '13:00', kind: 'extra' }]), [{ start: 540, end: 780 }])
})

const base = {
  timeZone: 'Asia/Shanghai',
  slotMinutes: 30,
  weekly: [{ weekday: 2, startTime: '09:00', endTime: '10:30' }],
  exceptions: [],
  busy: [],
  minLeadHours: 24,
  maxDaysAhead: 30,
}

test('generateSlots cuts open hours into 30-minute slots in UTC', () => {
  const slots = generateSlots({ ...base, from: new Date('2027-01-04T00:00:00Z'), to: new Date('2027-01-06T00:00:00Z'), now: new Date('2027-01-01T00:00:00Z') })
  assert.deepEqual(slots.map((slot) => slot.startsAt.toISOString()), ['2027-01-05T01:00:00.000Z', '2027-01-05T01:30:00.000Z', '2027-01-05T02:00:00.000Z'])
  assert.equal(slots[0].endsAt.toISOString(), '2027-01-05T01:30:00.000Z')
})

test('generateSlots skips busy time, the lead time and the horizon', () => {
  const from = new Date('2027-01-04T00:00:00Z')
  const to = new Date('2027-01-06T00:00:00Z')
  const busy = [{ startsAt: new Date('2027-01-05T01:30:00Z'), endsAt: new Date('2027-01-05T02:00:00Z') }]
  assert.equal(generateSlots({ ...base, busy, from, to, now: new Date('2027-01-01T00:00:00Z') }).length, 2)
  // Less than 24h before the 01:00Z slot: only the later ones remain.
  assert.deepEqual(generateSlots({ ...base, from, to, now: new Date('2027-01-04T01:15:00Z') }).map((slot) => slot.startsAt.toISOString()), ['2027-01-05T01:30:00.000Z', '2027-01-05T02:00:00.000Z'])
  // More than 30 days ahead: nothing.
  assert.equal(generateSlots({ ...base, from, to, now: new Date('2026-12-01T00:00:00Z') }).length, 0)
})

test('generateSlots drops a trailing partial slot', () => {
  const slots = generateSlots({ ...base, weekly: [{ weekday: 2, startTime: '09:00', endTime: '09:45' }], from: new Date('2027-01-04T00:00:00Z'), to: new Date('2027-01-06T00:00:00Z'), now: new Date('2027-01-01T00:00:00Z') })
  assert.equal(slots.length, 1)
})

test('weekly ranges can be painted on and off the calendar', async () => {
  const { addWeeklyRange, removeWeeklyRange } = await import('./time')
  let weekly = addWeeklyRange([], 1, 540, 570)
  weekly = addWeeklyRange(weekly, 1, 570, 600)
  assert.deepEqual(weekly, [{ weekday: 1, startTime: '09:00', endTime: '10:00' }])
  weekly = removeWeeklyRange(weekly, 1, 540, 570)
  assert.deepEqual(weekly, [{ weekday: 1, startTime: '09:30', endTime: '10:00' }])
  weekly = addWeeklyRange(weekly, 3, 840, 900)
  assert.deepEqual(removeWeeklyRange(weekly, 1, 0, 1440), [{ weekday: 3, startTime: '14:00', endTime: '15:00' }])
})
