import assert from 'node:assert/strict'
import test from 'node:test'
import { PgDialect } from 'drizzle-orm/pg-core'
import { canAssignIDesignOrders, canChangeIDesignStatus, iDesignStatusOptions, canCreateIDesignCases, canDeleteIDesignOrders, canDownloadIDesignCaseFiles, canEditIDesignCaseInformation, canManageIDesignPlans, canResubmitIDesignCase, canManageIDesignSchedule, canPublishIDesignPlans, canViewIDesign, getIDesignAccessCondition, getIDesignCaseAccessCondition } from './access'

const dialect = new PgDialect()

test('iDesign Sales and Doctors are restricted to their separately assigned orders', async () => {
  for (const [role, column] of [['sales', 'sales_account_id'], ['doctor', 'doctor_account_id']]) {
    const condition = await getIDesignAccessCondition(4, role)
    assert.ok(condition)
    const query = dialect.sqlToQuery(condition)
    assert.equal(query.sql, `"idesign_orders"."${column}" = $1`)
    assert.deepEqual(query.params, [4])
  }
})

test('Superadmin and Lab Admin receive an unrestricted iDesign scope', async () => {
  assert.equal(await getIDesignAccessCondition(1, 'superadmin'), undefined)
  assert.equal(await getIDesignAccessCondition(2, 'admin'), undefined)
  assert.equal(canViewIDesign('admin'), true)
  for (const role of ['unknown', '']) {
    assert.equal(canViewIDesign(role), false)
    assert.equal(dialect.sqlToQuery((await getIDesignAccessCondition(4, role))!).sql, 'false')
  }
})

test('Treatment Plan Designers can read every iDesign order and publish plans only', async () => {
  assert.equal(await getIDesignAccessCondition(8, 'treatment_designer'), undefined)
  assert.equal(await getIDesignCaseAccessCondition(8, 'treatment_designer'), undefined)
  assert.equal(canViewIDesign('treatment_designer'), true)
  assert.equal(canPublishIDesignPlans('treatment_designer'), true)
  assert.equal(canDownloadIDesignCaseFiles('treatment_designer'), true)
  assert.equal(canManageIDesignPlans('treatment_designer'), false)
  assert.equal(canCreateIDesignCases('treatment_designer'), false)
  assert.equal(canManageIDesignSchedule('treatment_designer'), false)
  assert.equal(canAssignIDesignOrders('treatment_designer'), false)
  assert.equal(canDeleteIDesignOrders('treatment_designer'), false)
  assert.equal(canEditIDesignCaseInformation('treatment_designer', 'Entering Info'), false)
})

test('new clinical cases use the same Doctor and Sales ownership rules', async () => {
  for (const [role, column] of [['sales', 'sales_account_id'], ['doctor', 'doctor_account_id']]) {
    const condition = await getIDesignCaseAccessCondition(7, role)
    assert.ok(condition)
    const query = dialect.sqlToQuery(condition)
    assert.equal(query.sql, `"idesign_cases"."${column}" = $1`)
    assert.deepEqual(query.params, [7])
  }
  assert.equal(await getIDesignCaseAccessCondition(1, 'superadmin'), undefined)
})

test('allows admin and clinical roles to manage iDesign wear schedules', () => {
  for (const role of ['superadmin', 'admin', 'doctor', 'clinic_staff']) {
    assert.equal(canManageIDesignSchedule(role), true, `${role} should manage schedules`)
  }
  assert.equal(canManageIDesignSchedule('sales'), false)
})

test('allows only Superadmin and Lab Admin to assign iDesign order access', () => {
  assert.equal(canAssignIDesignOrders('superadmin'), true)
  assert.equal(canAssignIDesignOrders('admin'), true)
  for (const role of ['sales', 'doctor', 'clinic_staff', 'treatment_designer']) {
    assert.equal(canAssignIDesignOrders(role), false)
  }
})

test('allows only Superadmin and Lab Admin to delete iDesign orders', () => {
  assert.equal(canDeleteIDesignOrders('superadmin'), true)
  assert.equal(canDeleteIDesignOrders('admin'), true)
  for (const role of ['sales', 'doctor', 'clinic_staff', 'treatment_designer']) {
    assert.equal(canDeleteIDesignOrders(role), false)
  }
})

test('locks submitted case information for clinical and sales accounts', () => {
  assert.equal(canEditIDesignCaseInformation('superadmin', 'Lab Designing'), true)
  assert.equal(canEditIDesignCaseInformation('admin', 'Lab Designing'), true)
  for (const role of ['doctor', 'clinic_staff', 'sales', 'treatment_designer']) {
    for (const progress of ['Lab Designing', 'Awaiting Approval', 'Approved', 'Delivered', 'Canceled']) {
      assert.equal(canEditIDesignCaseInformation(role, progress), false)
    }
  }
})

test('lets the doctor and clinic staff edit and resubmit a case returned to Entering Info', () => {
  for (const role of ['doctor', 'clinic_staff']) {
    assert.equal(canEditIDesignCaseInformation(role, 'Entering Info'), true)
    assert.equal(canResubmitIDesignCase(role, 'Entering Info'), true)
    assert.equal(canResubmitIDesignCase(role, 'Lab Designing'), false)
  }
  for (const role of ['sales', 'sales_director', 'treatment_designer']) assert.equal(canEditIDesignCaseInformation(role, 'Entering Info'), false)
  for (const role of ['admin', 'superadmin']) assert.equal(canResubmitIDesignCase(role, 'Entering Info'), false)
})

test('allows Lab Admin, Superadmin and Treatment Plan Designers to download case files as a ZIP', () => {
  assert.equal(canDownloadIDesignCaseFiles('superadmin'), true)
  assert.equal(canDownloadIDesignCaseFiles('admin'), true)
  assert.equal(canDownloadIDesignCaseFiles('treatment_designer'), true)
  for (const role of ['doctor', 'clinic_staff', 'sales']) {
    assert.equal(canDownloadIDesignCaseFiles(role), false)
  }
})

test('only Superadmin suspends a case or changes a suspended one', () => {
  assert.equal(canChangeIDesignStatus('superadmin', 'Delivered', 'Suspended'), true)
  assert.equal(canChangeIDesignStatus('superadmin', 'Suspended', 'In Production'), true)
  assert.equal(canChangeIDesignStatus('admin', 'Delivered', 'Suspended'), false)
  assert.equal(canChangeIDesignStatus('admin', 'Suspended', 'Delivered'), false)
  assert.equal(canChangeIDesignStatus('admin', 'Approved', 'Delivered'), true)
  assert.ok(!iDesignStatusOptions('admin', 'Approved').includes('Suspended'))
  assert.deepEqual(iDesignStatusOptions('admin', 'Suspended'), [])
  assert.ok(iDesignStatusOptions('superadmin', 'Approved').includes('Suspended'))
})

test('Treatment Plan Designers move cases through In Production, Produced and Shipped only', () => {
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Approved', 'In Production'), true)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'In Production', 'Produced'), true)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Produced', 'Shipped'), true)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Shipped', 'In Production'), true)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Shipped', 'Delivered'), false)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Lab Designing', 'In Production'), false)
  assert.equal(canChangeIDesignStatus('treatment_designer', 'Approved', 'Canceled'), false)
  assert.deepEqual(iDesignStatusOptions('treatment_designer', 'Approved'), ['Approved', 'In Production', 'Produced', 'Shipped'])
  assert.deepEqual(iDesignStatusOptions('treatment_designer', 'Produced'), ['In Production', 'Produced', 'Shipped'])
  assert.deepEqual(iDesignStatusOptions('treatment_designer', 'Delivered'), [])
  assert.deepEqual(iDesignStatusOptions('sales', 'Approved'), [])
  assert.deepEqual(iDesignStatusOptions('doctor', 'Approved'), [])
})
