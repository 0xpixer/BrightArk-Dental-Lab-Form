import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { PgDialect } from 'drizzle-orm/pg-core'
import type { SQL } from 'drizzle-orm'
import { listListingsQuery, publicDoctorsQuery, publicListingsQuery } from './queries'
import { toPublicClinic, type PublicDoctorRow, type PublicListingRow } from './locator'

test('clinic locator queries on isolated in-memory Postgres', async (t) => {
  // Never opens a network connection or reads DATABASE_URL.
  const db = new PGlite()
  t.after(() => db.close())
  const migrations = new URL('../../../drizzle/', import.meta.url)
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(file, migrations), 'utf8'))
  }
  const dialect = new PgDialect()
  const run = async (query: SQL) => {
    const { sql, params } = dialect.sqlToQuery(query)
    return (await db.query(sql, params)).rows as Record<string, unknown>[]
  }

  await db.exec(`
    INSERT INTO admin_users (id, username, password_hash, role, full_name) VALUES
      (1, 'dr.tan@example.test', 'x', 'doctor', 'Dr Tan Wei'),
      (2, 'dr.nameless@example.test', 'x', 'doctor', ''),
      (5, 'rep@example.test', 'x', 'sales', 'Anna Rep'),
      (6, 'other@example.test', 'x', 'sales', 'Other Rep');
    INSERT INTO sales_doctor_assignments (sales_id, doctor_id) VALUES (5, 1);
    INSERT INTO clinic_listings (id, slug, name, status, country_code, city, lat, lng, consent_at, internal_notes, sales_id) VALUES
      ('clc_pub', 'pub', 'Published SG', 'published', 'SG', 'Singapore', 1.3, 103.8, now(), 'internal only', null),
      ('clc_pub_th', 'pub-th', 'Published TH', 'published', 'TH', 'Bangkok', 13.7, 100.5, now(), null, 6),
      ('clc_draft', 'draft', 'Draft', 'draft', 'SG', 'Singapore', 1.3, 103.8, now(), null, null),
      ('clc_hidden', 'hidden', 'Hidden', 'hidden', 'SG', 'Singapore', 1.3, 103.8, now(), null, null),
      ('clc_noconsent', 'noconsent', 'No consent draft', 'draft', 'SG', 'Singapore', 1.3, 103.8, null, null, null);
    INSERT INTO clinic_listing_doctors (listing_id, doctor_id, show_publicly) VALUES ('clc_pub', 1, true), ('clc_pub', 2, true), ('clc_draft', 1, true);
  `)

  await t.test('the database refuses to publish without consent or coordinates', async () => {
    await assert.rejects(db.exec("UPDATE clinic_listings SET status = 'published' WHERE id = 'clc_noconsent'"), /clinic_listings_published_check/)
    await assert.rejects(db.exec("INSERT INTO clinic_listings (id, slug, name, status, consent_at) VALUES ('clc_x', 'x', 'X', 'published', now())"), /clinic_listings_published_check/)
    await assert.rejects(db.exec("UPDATE clinic_listings SET status = 'live' WHERE id = 'clc_draft'"), /clinic_listings_status_check/)
  })

  await t.test('only published listings with consent, filtered by country', async () => {
    const all = await run(publicListingsQuery())
    assert.deepEqual(all.map((row) => row.id).sort(), ['clc_pub', 'clc_pub_th'])
    assert.equal(all.some((row) => 'internal_notes' in row || 'internalNotes' in row || 'sales_id' in row), false)
    const sg = await run(publicListingsQuery({ countryCode: 'SG' }))
    assert.deepEqual(sg.map((row) => row.id), ['clc_pub'])
    assert.deepEqual(await run(publicListingsQuery({ updatedSince: new Date(Date.now() + 60_000) })), [])
  })

  await t.test('public doctors: opted-in only, never the username', async () => {
    const doctors = await run(publicDoctorsQuery(['clc_pub'])) as unknown as PublicDoctorRow[]
    const listing = (await run(publicListingsQuery({ countryCode: 'SG' })))[0] as unknown as PublicListingRow
    const clinic = toPublicClinic(listing, doctors)!
    assert.deepEqual(clinic.doctors, [{ name: 'Dr Tan Wei', title: null, photoUrl: null }])
    assert.equal(JSON.stringify(clinic).includes('@example.test'), false)
  })

  await t.test('sales scope and order stats in the staff list', async () => {
    const forRep = await run(listListingsQuery([5]))
    assert.deepEqual(forRep.map((row) => row.id).sort(), ['clc_draft', 'clc_pub'])
    const forOther = await run(listListingsQuery([6]))
    assert.deepEqual(forOther.map((row) => row.id), ['clc_pub_th'])
    assert.equal((await run(listListingsQuery([]))).length, 0)
    const all = await run(listListingsQuery(null))
    assert.equal(all.length, 5)
    const pub = all.find((row) => row.id === 'clc_pub')!
    assert.equal(pub.ownerSalesId, 5)
    assert.equal(pub.orders12, 0)
  })
})
