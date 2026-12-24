import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildCrmAccess, canAccessCrmOwner, canChooseCrmOwner, canViewCrm, crmCreateSchema, crmFieldAccess,
  crmPatchSchema, crmChangeLines, crmNameUpdate, crmPaymentState, crmReorderSchema, crmWeeklySchema, crmNeedsContract, crmTagDiscount, isAllowedCrmAvatarUrl, isAllowedCrmContractUrl, lockedFieldsInPatch, normalizeCrmEmail, sumByCurrency,
} from './crm'
import { crmToday, crmWeekLabel, crmWeekRange, crmWeekStart, isCrmWeekStart } from './weeks'

test('only Superadmin, Sales Directors and Sales can see the CRM', () => {
  for (const role of ['superadmin', 'sales_director', 'sales']) assert.equal(canViewCrm(role), true, role)
  for (const role of ['admin', 'doctor', 'clinic_staff', 'treatment_designer', '']) assert.equal(canViewCrm(role), false, role)
  assert.equal(buildCrmAccess(1, 'admin', [1]), null)
})

test('scope: superadmin sees all, a director sees their reps, a rep sees only themselves', () => {
  const superadmin = buildCrmAccess(1, 'superadmin', [])!
  assert.equal(superadmin.all, true)
  assert.equal(canAccessCrmOwner(superadmin, 999), true)

  const director = buildCrmAccess(10, 'sales_director', [10, 11, 12])!
  assert.deepEqual(director.salesIds.sort(), [10, 11, 12])
  assert.equal(canAccessCrmOwner(director, 11), true)
  assert.equal(canAccessCrmOwner(director, 13), false)
  assert.equal(canChooseCrmOwner(director), true)

  // Even if the assignment table lists reps under a plain Sales account, it only sees its own.
  const rep = buildCrmAccess(11, 'sales', [11, 12])!
  assert.deepEqual(rep.salesIds, [11])
  assert.equal(canAccessCrmOwner(rep, 12), false)
  assert.equal(canChooseCrmOwner(rep), false)
})

test('sync policy: mirrored fields lock only while the owner is assigned to the linked doctor', () => {
  assert.deepEqual(crmFieldAccess({ doctorAccountId: null, assigned: false }), { locked: [], writeThrough: [] })
  assert.deepEqual(crmFieldAccess({ doctorAccountId: 5, assigned: false }), { locked: ['email'], writeThrough: [] })
  const linked = crmFieldAccess({ doctorAccountId: 5, assigned: true })
  assert.deepEqual(linked.writeThrough, ['phone', 'country', 'city'])
  assert.deepEqual(lockedFieldsInPatch({ fullName: 'X', phone: '1', status: 'active' }, linked), ['fullName'])
  assert.deepEqual(lockedFieldsInPatch({ salesId: 3 }, linked), ['salesId'])
  assert.deepEqual(lockedFieldsInPatch({ notes: 'n', tags: [], isBig: true, specialty: 'Ortho' }, linked), [])
})

test('input validation normalises emails, tags and dates', () => {
  assert.equal(normalizeCrmEmail('  Dr.Who@Example.COM '), 'dr.who@example.com')
  assert.equal(normalizeCrmEmail('   '), null)
  const created = crmCreateSchema.parse({ fullName: ' Dr A ', email: 'A@B.co', tags: 'vip, ortho ,vip,', phone: '' })
  assert.equal(created.fullName, 'Dr A')
  assert.equal(created.email, 'a@b.co')
  assert.deepEqual(created.tags, ['vip', 'ortho'])
  assert.equal(created.phone, null)
  assert.equal(created.status, 'lead')
  assert.equal(crmCreateSchema.safeParse({ fullName: '' }).success, false)
  assert.equal(crmCreateSchema.safeParse({ firstName: 'Jane' }).success, false, 'last name is required')
  assert.equal(crmCreateSchema.safeParse({ lastName: 'Tan' }).success, false, 'email is required')
  assert.equal(crmCreateSchema.safeParse({ lastName: 'Tan', email: '  ' }).success, false, 'blank email is rejected')
  assert.equal(crmPatchSchema.safeParse({ email: 'not-an-email' }).success, false)
  assert.equal(created.isBig, false)
  assert.deepEqual(crmPatchSchema.parse({ isBig: true }), { isBig: true })
  assert.deepEqual(crmPatchSchema.parse({ status: 'trial' }), { status: 'trial' }, 'a patch never adds other fields')
  assert.equal(crmPatchSchema.safeParse({ status: 'won' }).success, false)
  assert.equal(crmPatchSchema.safeParse({ doctorAccountId: 1 }).success, false, 'link key cannot be set by clients')
})

test('unpaid totals are summed per currency', () => {
  assert.deepEqual(sumByCurrency([
    { currency: 'IDR', amount: 1000 }, { currency: 'SGD', amount: 10.1 }, { currency: 'IDR', amount: 500 },
    { currency: 'SGD', amount: 0.2 }, { currency: 'THB', amount: null },
  ]), [{ currency: 'IDR', amount: 1500 }, { currency: 'SGD', amount: 10.3 }])
})

test('CRM weeks start on Monday in the team timezone', () => {
  const sundayNight = new Date('2026-12-20T16:59:00Z') // Sunday 23:59 in Jakarta
  assert.equal(crmToday(sundayNight), '2026-12-20')
  assert.equal(crmWeekStart(sundayNight), '2026-12-14')
  const monday = new Date('2026-12-20T17:00:00Z') // Monday 00:00 in Jakarta, still Sunday in UTC
  assert.equal(crmWeekStart(monday), '2026-12-21')
  assert.equal(crmWeekStart(monday, -1), '2026-12-14')
  assert.equal(crmWeekLabel('2026-12-21', monday), 'This week')
  assert.equal(crmWeekLabel('2026-12-14', monday), 'Last week')
  assert.equal(crmWeekLabel('2026-12-07', monday), '7–13 Dec')
  assert.equal(crmWeekRange('2026-11-30', monday), '30 Nov – 6 Dec')
  assert.equal(crmWeekRange('2025-12-22', monday), '22–28 Dec 2025')
  assert.equal(isCrmWeekStart('2026-12-21'), true)
  for (const bad of ['2026-12-22', '2026-02-30', '', 'monday']) assert.equal(isCrmWeekStart(bad), false, bad)
})

test('weekly updates: a Monday that has started, with text', () => {
  assert.deepEqual(crmWeeklySchema.parse({ weekStart: crmWeekStart(), body: ' Trial case sent ' }), { weekStart: crmWeekStart(), body: 'Trial case sent' })
  assert.equal(crmWeeklySchema.safeParse({ weekStart: crmWeekStart(new Date(), 1), body: 'x' }).success, false, 'future week')
  assert.equal(crmWeeklySchema.safeParse({ weekStart: '2026-12-22', body: 'x' }).success, false, 'not a Monday')
  assert.equal(crmWeeklySchema.safeParse({ weekStart: crmWeekStart(), body: '  ' }).success, false)
  assert.equal(crmReorderSchema.safeParse({ id: 1, anchorId: 1, place: 'after' }).success, false)
})

test('payment state counts unpaid and overdue records', () => {
  assert.deepEqual(crmPaymentState([]), { state: 'none', unpaidCount: 0, overdueCount: 0 })
  assert.equal(crmPaymentState([{ paymentStatus: 'Invoice not issue', overdue: false }]).state, 'not_invoiced')
  assert.equal(crmPaymentState([{ paymentStatus: 'Paid', overdue: false }, { paymentStatus: 'Invoice not issue', overdue: false }]).state, 'paid')
  assert.deepEqual(crmPaymentState([{ paymentStatus: 'Unpaid', overdue: true }, { paymentStatus: 'Unpaid', overdue: false }, { paymentStatus: 'Paid', overdue: false }]), { state: 'unpaid', unpaidCount: 2, overdueCount: 1 })
})

test('edits are described for the activity history', () => {
  const before = { fullName: 'Dr A', status: 'lead', accountType: null, isBig: false, ownerName: 'LJ', phone: null, notes: 'x' }
  assert.deepEqual(crmChangeLines(before, { ...before, status: 'trial', accountType: 'VIP', isBig: true }, { status: 'trial', accountType: 'VIP', isBig: true }), ['Status: Lead → Trial', 'Tag: none → VIP', 'Marked as BIG'])
  assert.deepEqual(crmChangeLines(before, before, { phone: '1', notes: null }), ['Phone updated', 'Notes removed'])
  assert.deepEqual(crmChangeLines(before, before, { notes: 'x' }), [], 'unchanged values are not logged')
})

test('doctor photos only accept our own crm-avatars blob uploads', () => {
  const good = 'https://abc123.public.blob.vercel-storage.com/crm-avatars/dr-x-AbC.webp'
  assert.equal(isAllowedCrmAvatarUrl(good), true)
  for (const bad of ['http://abc.public.blob.vercel-storage.com/crm-avatars/x.webp', 'https://evil.com/crm-avatars/x.webp',
    'https://abc.public.blob.vercel-storage.com/finance-invoices/x.pdf', 'javascript:alert(1)', 'not a url']) {
    assert.equal(isAllowedCrmAvatarUrl(bad), false, bad)
  }
  assert.deepEqual(crmPatchSchema.parse({ avatarUrl: good }), { avatarUrl: good })
  assert.deepEqual(crmPatchSchema.parse({ avatarUrl: null }), { avatarUrl: null })
  assert.equal(crmPatchSchema.safeParse({ avatarUrl: 'https://evil.com/x.png' }).success, false)
  // Photos stay CRM-owned, so they are editable even on account-linked records.
  assert.deepEqual(lockedFieldsInPatch({ avatarUrl: good }, crmFieldAccess({ doctorAccountId: 5, assigned: true })), [])
})

test('Tag is Regular / Member / VIP / OEM / Distributor; every tag except Regular needs a contract', () => {
  for (const type of ['Member', 'VIP', 'OEM', 'Distributor']) assert.equal(crmNeedsContract(type), true, type)
  for (const type of ['Regular', null, '', 'member', 'KA']) assert.equal(crmNeedsContract(type), false, String(type))
  assert.deepEqual(crmPatchSchema.parse({ accountType: 'VIP' }), { accountType: 'VIP' })
  assert.deepEqual(crmPatchSchema.parse({ accountType: '' }), { accountType: null })
  assert.equal(crmPatchSchema.safeParse({ accountType: 'KA' }).success, false, 'old names are no longer accepted')
})

test('Tag discounts: Regular 0%, Member 30%, VIP 40%; none set for OEM / Distributor', () => {
  assert.equal(crmTagDiscount('Regular'), 0)
  assert.equal(crmTagDiscount('Member'), 30)
  assert.equal(crmTagDiscount('VIP'), 40)
  assert.equal(crmTagDiscount('OEM'), null)
  assert.equal(crmTagDiscount('Distributor'), null)
  assert.equal(crmTagDiscount(null), null)
})

test('CRM names: prefix / first / last in, display name composed', () => {
  const created = crmCreateSchema.parse({ namePrefix: 'Prof', lastName: ' Tan ', firstName: ' Mei  Ling ', email: 'tan@clinic.com' })
  assert.deepEqual([created.namePrefix, created.firstName, created.lastName, created.fullName], ['Prof', 'Mei  Ling', 'Tan', 'Prof Mei  Ling Tan'.replace(/\s+/g, ' ')])
  assert.equal(crmCreateSchema.parse({ lastName: 'Loke', email: 'loke@clinic.com' }).fullName, 'Dr Loke', 'title defaults to Dr')
  assert.equal(crmCreateSchema.parse({ fullName: 'drg. Putri Lestari', email: 'putri@clinic.com' }).lastName, 'Lestari', 'legacy single name is split')
  assert.equal(crmPatchSchema.safeParse({ namePrefix: 'Sir' }).success, false)
  const current = { namePrefix: 'Dr', firstName: 'Andi', lastName: 'Wijaya', fullName: 'Dr Andi Wijaya' }
  assert.deepEqual(crmNameUpdate({ status: 'active' } as never, current), {})
  assert.deepEqual(crmNameUpdate({ firstName: null }, current), { namePrefix: 'Dr', firstName: null, lastName: 'Wijaya', fullName: 'Dr Wijaya' })
  assert.deepEqual(crmNameUpdate({ namePrefix: 'Mr', lastName: 'Santoso' }, current), { namePrefix: 'Mr', firstName: 'Andi', lastName: 'Santoso', fullName: 'Mr Andi Santoso' })
  assert.deepEqual(crmNameUpdate({ namePrefix: 'Ms' }, { namePrefix: null, firstName: null, lastName: null, fullName: 'Dr Pua' }), { namePrefix: 'Ms', firstName: null, lastName: 'Pua', fullName: 'Ms Pua' })
})

test('Specialty comes from the fixed list', () => {
  assert.deepEqual(crmPatchSchema.parse({ specialty: 'Orthodontics' }), { specialty: 'Orthodontics' })
  assert.deepEqual(crmPatchSchema.parse({ specialty: null }), { specialty: null })
  assert.equal(crmPatchSchema.safeParse({ specialty: 'Brain surgery' }).success, false)
})

test('contracts only accept our own crm-contracts blob uploads', () => {
  const good = 'https://abc.public.blob.vercel-storage.com/crm-contracts/dr-x-contract-Ab1.pdf'
  assert.equal(isAllowedCrmContractUrl(good), true)
  for (const bad of ['https://abc.public.blob.vercel-storage.com/crm-avatars/x.pdf', 'https://evil.com/crm-contracts/x.pdf', 'http://abc.public.blob.vercel-storage.com/crm-contracts/x.pdf']) {
    assert.equal(isAllowedCrmContractUrl(bad), false, bad)
  }
  assert.deepEqual(crmPatchSchema.parse({ contractUrl: good, contractFileName: 'MoU.pdf' }), { contractUrl: good, contractFileName: 'MoU.pdf' })
  assert.equal(crmPatchSchema.safeParse({ contractUrl: 'https://evil.com/x.pdf' }).success, false)
  assert.equal(crmPatchSchema.safeParse({ contractUploadedAt: '2026-01-01' }).success, false, 'upload time is server-owned')
})
