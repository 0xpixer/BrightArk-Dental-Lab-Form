import assert from 'node:assert/strict'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { drizzle } from 'drizzle-orm/pglite'
import { asc } from 'drizzle-orm'
import { idesignOrders } from '@/lib/db/schema'
import { financeVisibleCondition } from './server'

test('Finance shows an aligner record only once the doctor has approved the case', async () => {
  const client = new PGlite()
  await client.exec(`
    create table idesign_orders (id int primary key, patient_name text, latest_progress text not null, case_id int, dental_order_id int);
    create table idesign_cases (id int primary key, imported_order_id int, latest_progress text not null, plan_review_status text not null);
    create table idesign_treatment_plans (case_id int, status text, approved_at timestamptz);
    create table orders (id int primary key, status text);
    insert into idesign_cases values
      (1, null, 'Lab Designing', 'no_plan'),
      (2, null, 'Awaiting Approval', 'awaiting_review'),
      (3, null, 'Approved', 'approved'),
      (4, 14, 'Delivered', 'no_plan'),
      (5, 15, 'Awaiting Approval', 'no_plan'),
      (6, null, 'Suspended', 'awaiting_review'),
      (7, null, 'Suspended', 'approved'),
      (8, null, 'Awaiting Approval', 'awaiting_review'),
      (9, null, 'Canceled', 'approved');
    insert into idesign_treatment_plans values (2, 'published', null), (8, 'superseded', now()), (8, 'published', null);
    insert into orders values (1, 'pending'), (2, 'canceled');
    insert into idesign_orders values
      (1, 'designing', 'Entering Info', 1, null),
      (2, 'awaiting', 'Entering Info', 2, null),
      (3, 'approved', 'Entering Info', 3, null),
      (14, 'imported delivered', 'Delivered', null, null),
      (15, 'imported awaiting', 'Awaiting Approval', null, null),
      (16, 'suspended before approval', 'Entering Info', 6, null),
      (17, 'suspended after approval', 'Entering Info', 7, null),
      (18, 'approved earlier, new plan', 'Entering Info', 8, null),
      (19, 'canceled', 'Entering Info', 9, null),
      (20, 'no case', 'Entering Info', null, null),
      (21, 'lab order', 'Entering Info', null, 1),
      (22, 'canceled lab order', 'Entering Info', null, 2);
  `)
  const rows = await drizzle(client).select({ name: idesignOrders.patientName }).from(idesignOrders).where(financeVisibleCondition()).orderBy(asc(idesignOrders.id))
  assert.deepEqual(rows.map((row) => row.name), ['approved', 'imported delivered', 'suspended after approval', 'approved earlier, new plan', 'no case', 'lab order'])
  await client.close()
})
