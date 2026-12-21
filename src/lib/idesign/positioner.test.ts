import assert from 'node:assert/strict'
import test from 'node:test'
import { createCaseSchemaFor, createIDesignCaseOrderNo, IDESIGN_REQUIRED_FILE_SLOTS, requiredFileSlots, XRAY_FILE_SLOTS } from './cases'
import { buildDesignerNotification } from './designerNotifications'
import { caseContextFromPath, caseListPath, CLEAR_ALIGNER, OCCLUSAL_POSITIONER } from './orderTypes'
import { addMonthsToDate, defaultPositionerWear, POSITIONER_MAX_SET_DAYS, positionerDurations, positionerStages, positionerWearText } from './positioner'
import { startTreatmentCourseSchema, startTreatmentCourseSchemaFor } from './schedule'
import { buildCaseFinanceRow } from '../finance/autoCreate'
import { financeOrderHref, financeTabForCategory, parseFinanceTab } from '../finance/calc'
import { buildAlignerOverview } from '../overview/partner'

const file = (slot: string) => [{ url: `https://example.public.blob.vercel-storage.com/idesign/${slot}.jpg`, name: `${slot}.jpg`, size: 120, type: 'image/jpeg' }]
const files = (slots: readonly string[]) => Object.fromEntries(slots.map((slot) => [slot, slot.endsWith('model')
  ? [{ url: `https://example.public.blob.vercel-storage.com/idesign/${slot}.stl`, name: `${slot}.stl`, size: 120, type: 'model/stl' }]
  : file(slot)]))
const none = (keys: string[]) => Object.fromEntries(keys.map((key) => [key, false]))
const caseWith = (slots: readonly string[]) => ({
  patientName: 'Patient One', gender: 'Female', dateOfBirth: '2000-02-20', fileUrls: files(slots),
  dentitionStage: 'Permanent Dentition', chiefComplaints: ['Crowded teeth'],
  extractionTeeth: [], lockedTeeth: [], attachmentRestrictedTeeth: [], iprRestrictedTeeth: [], reserveSpaceTeeth: [],
  maxillaryMidline: null, mandibularMidline: null, leftRelationship: null, rightRelationship: null,
  posteriorExpansionNotAllowed: none(['maxillary', 'mandibular']),
  iprNotAllowed: none(['upperAnterior', 'upperLeftPosterior', 'upperRightPosterior', 'lowerAnterior', 'lowerLeftPosterior', 'lowerRightPosterior']),
  molarDistalizationNotAllowed: none(['upperLeft', 'upperRight', 'lowerLeft', 'lowerRight']),
  remarks: '',
})

test('an occlusal positioner cannot be submitted without its X-rays', () => {
  const schema = createCaseSchemaFor(OCCLUSAL_POSITIONER)
  assert.equal(schema.safeParse(caseWith([...IDESIGN_REQUIRED_FILE_SLOTS, ...XRAY_FILE_SLOTS])).success, true)
  assert.equal(schema.safeParse(caseWith(IDESIGN_REQUIRED_FILE_SLOTS)).success, false)
  for (const missing of XRAY_FILE_SLOTS) {
    assert.equal(schema.safeParse(caseWith(requiredFileSlots(OCCLUSAL_POSITIONER).filter((slot) => slot !== missing))).success, false, missing)
  }
})

test('X-rays stay optional for clear aligners and for orders without a category', () => {
  assert.equal(createCaseSchemaFor(CLEAR_ALIGNER).safeParse(caseWith(IDESIGN_REQUIRED_FILE_SLOTS)).success, true)
  assert.equal(createCaseSchemaFor(undefined).safeParse(caseWith(IDESIGN_REQUIRED_FILE_SLOTS)).success, true)
})

test('a delivered positioner without a schedule is one set worn for three months', () => {
  const wear = defaultPositionerWear('Delivered', '2026-01-15', '2026-02-01')
  assert.deepEqual(wear, { sets: 1, monthsPerSet: 3, status: 'active', startDate: '2026-01-15', finishDate: '2026-04-14', day: 18, totalDays: 90 })
  assert.deepEqual(positionerWearText(null, wear, '2026-02-01'), { progress: '1 set · 3 months', detail: 'Day 18 of 90 · until 14/04/2026', percent: 20 })
  assert.equal(defaultPositionerWear('Delivered', '2026-01-15', '2026-04-14').status, 'active')
  assert.equal(defaultPositionerWear('Completed', '2026-01-15', '2026-04-15').status, 'completed')
})

test('before delivery the default length is shown without dates', () => {
  for (const wear of [defaultPositionerWear('Shipped', null, '2026-02-01'), defaultPositionerWear('Delivered', null, '2026-02-01'), defaultPositionerWear('In Production', '2026-01-15', '2026-02-01')]) {
    assert.equal(wear.status, 'not_started')
    assert.deepEqual(positionerWearText(null, wear, '2026-02-01'), { progress: '1 set · 3 months', detail: 'Starts on delivery', percent: 0 })
  }
})

test('three-month sets follow the calendar, including short months', () => {
  assert.equal(addMonthsToDate('2026-11-30', 3), '2027-02-28')
  assert.equal(addMonthsToDate('2027-11-30', 3), '2028-02-29')
  assert.deepEqual(positionerStages('2026-01-15', 2).map((stage) => [stage.suggestedStartDate, stage.suggestedEndDate]), [['2026-01-15', '2026-04-14'], ['2026-04-15', '2026-07-14']])
  for (let day = 0; day < 366; day += 1) {
    const start = new Date(Date.UTC(2027, 6, 1 + day)).toISOString().slice(0, 10)
    for (const days of positionerDurations(start, 5)) assert.ok(days <= POSITIONER_MAX_SET_DAYS && days >= 89, `${start}: ${days}`)
  }
})

test('three-month schedules are accepted for positioners only', () => {
  const [days] = positionerDurations('2026-01-15')
  const schedule = { startDate: '2026-01-15', totalSteps: 1, defaultDurationDays: days, durations: [days], timezone: 'Asia/Jakarta' }
  assert.equal(startTreatmentCourseSchemaFor(POSITIONER_MAX_SET_DAYS).safeParse(schedule).success, true)
  assert.equal(startTreatmentCourseSchema.safeParse(schedule).success, false)
})

test('a set schedule replaces the default wear', () => {
  const course = { status: 'active', currentStep: 2, totalSteps: 2, startDate: '2026-01-15', finishDate: '2026-07-14' }
  assert.equal(positionerWearText(course, null, '2026-04-15').progress, 'Set 2 of 2')
  assert.equal(positionerWearText({ ...course, status: 'paused' }, null, '2026-04-15').detail, 'Paused')
  assert.equal(positionerWearText({ ...course, status: 'completed' }, null, '2026-08-01').percent, 100)
})

test('positioner pages, order numbers and Finance rows are separate from clear aligners', () => {
  assert.deepEqual(caseContextFromPath('/portal/occlusal-positioner/orders/new'), { area: 'portal', orderType: OCCLUSAL_POSITIONER, listHref: '/portal/occlusal-positioner/orders' })
  assert.deepEqual(caseContextFromPath('/admin/idesign/orders/7'), { area: 'admin', orderType: CLEAR_ALIGNER, listHref: '/admin/idesign/orders' })
  assert.equal(caseListPath('admin', 'unknown'), '/admin/idesign/orders')
  assert.match(createIDesignCaseOrderNo(new Date(), OCCLUSAL_POSITIONER), /^OCP-/)
  assert.match(createIDesignCaseOrderNo(), /^IDA-/)
  assert.equal(financeTabForCategory('Occlusal Positioner'), 'positioner')
  assert.equal(parseFinanceTab('positioner'), 'positioner')
  assert.equal(financeOrderHref({ caseId: 7, dentalOrderId: null, category: 'Occlusal Positioner' }, 'admin'), '/admin/occlusal-positioner/orders/7')
  assert.equal(financeOrderHref({ caseId: 7, dentalOrderId: null, category: 'iAlign' }, 'admin'), '/admin/idesign/orders/7')
})

test('notifications and Finance rows name the category', () => {
  const notification = buildDesignerNotification('submitted', { caseId: 7, orderNo: 'OCP-1', orderType: OCCLUSAL_POSITIONER, patientName: 'A', doctorName: 'Dr', clinic: null })
  assert.equal(notification.title, 'New occlusal positioner order — OCP-1')
  const row = buildCaseFinanceRow({ id: 7, orderNo: 'OCP-1', orderType: OCCLUSAL_POSITIONER, patientName: 'A', doctorAccountId: null, salesAccountId: null, createdBy: 1, createdAt: new Date('2026-01-01T00:00:00Z') }, null, null)
  assert.equal(row.category, 'Occlusal Positioner')
})

test('overview tracks the wear of a positioner by days', () => {
  const now = new Date('2026-02-01T00:00:00Z')
  const row = { id: 1, orderNo: 'OCP-1', patientName: 'A', latestProgress: 'Delivered', createdOn: '2026-01-01', updatedAt: '2026-01-15T00:00:00Z', doctorAccountId: 1, doctorName: null, hasCourse: true }
  const overview = buildAlignerOverview([row], [{ caseId: 1, totalSteps: 1, status: 'active', today: '2026-02-01', stages: positionerStages('2026-01-15') }], now)
  assert.equal(overview.needsScheduleCount, 0)
  assert.equal(overview.wearing[0].wearPercent, 20)
  assert.equal(overview.wearing[0].finishDate, '2026-04-14')
})
