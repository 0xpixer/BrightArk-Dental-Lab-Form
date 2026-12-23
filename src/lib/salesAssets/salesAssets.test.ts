import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import type { HandleUploadBody } from '@vercel/blob/client'
import type { SalesAssetEntry, SalesAssetFile } from '@/lib/db/schema'
import { getUploadStoreToken } from '@/lib/uploads/storeToken'
import {
  canManageSalesAssets, canReadSalesAssetEntry, canViewSalesAssets, isNewSalesAsset, parseEntryInput, publishStamps,
  quickEntryChange, replacedFiles, resolveSalesAssetFile, salesAssetDownloadHeaders, salesAssetFileHref,
} from './salesAssets'
import { buildSalesAssetsLibrary } from './server'
import { salesAssetUploadAccess, salesAssetUploadOptions } from './storage'

const ALL_ROLES = ['superadmin', 'admin', 'sales_director', 'sales', 'treatment_designer', 'doctor', 'clinic_staff', '', undefined, null]
const OUTSIDERS = ['treatment_designer', 'doctor', 'clinic_staff', '', undefined, null]

const file = (name = 'rate-card.pdf'): SalesAssetFile => ({
  pathname: `sales-assets/${name}`, url: `https://abc.private.blob.vercel-storage.com/sales-assets/${name}`, name, size: 2048, contentType: 'application/pdf', access: 'private',
})

function entry(overrides: Partial<SalesAssetEntry> = {}): SalesAssetEntry {
  const now = new Date('2026-12-01T00:00:00Z')
  return {
    id: 1, sectionId: 1, groupId: null, kind: 'file', title: 'Rate card 2027', note: null, linkUrl: null, file: file(), bodyHtml: null,
    secondaryLabel: null, secondaryUrl: null, secondaryFile: null, country: null, important: false, expired: false, status: 'published',
    publishedAt: now, newUntil: null, position: 0, createdBy: null, updatedBy: null, createdAt: now, updatedAt: now, ...overrides,
  }
}

test('only admins and superadmins manage Sales Assets', () => {
  for (const role of ALL_ROLES) assert.equal(canManageSalesAssets(role), role === 'admin' || role === 'superadmin', String(role))
})

test('admins and sales read Sales Assets; doctors, clinic staff and designers never do', () => {
  for (const role of ['superadmin', 'admin', 'sales_director', 'sales']) assert.equal(canViewSalesAssets(role), true, role)
  for (const role of OUTSIDERS) assert.equal(canViewSalesAssets(role), false, String(role))
})

test('sales see published entries only; managers also see drafts; outsiders see nothing', () => {
  const draft = entry({ status: 'draft' })
  const published = entry()
  for (const role of ['admin', 'superadmin']) {
    assert.equal(canReadSalesAssetEntry(role, draft), true)
    assert.equal(canReadSalesAssetEntry(role, published), true)
  }
  for (const role of ['sales', 'sales_director']) {
    assert.equal(canReadSalesAssetEntry(role, draft), false)
    assert.equal(canReadSalesAssetEntry(role, published), true)
  }
  for (const role of OUTSIDERS) {
    assert.equal(canReadSalesAssetEntry(role, draft), false)
    assert.equal(canReadSalesAssetEntry(role, published), false)
  }
})

test('file downloads follow the same rules and only serve files in the sales-assets folder', () => {
  const published = entry({ secondaryLabel: 'No price version', secondaryFile: file('no-price.pdf') })
  assert.equal(resolveSalesAssetFile('sales', published, 'primary')?.pathname, 'sales-assets/rate-card.pdf')
  assert.equal(resolveSalesAssetFile('sales', published, 'secondary')?.pathname, 'sales-assets/no-price.pdf')
  for (const role of OUTSIDERS) assert.equal(resolveSalesAssetFile(role, published, 'primary'), null, String(role))
  assert.equal(resolveSalesAssetFile('sales', entry({ status: 'draft' }), 'primary'), null)
  assert.equal(resolveSalesAssetFile('admin', entry({ status: 'draft' }), 'primary')?.name, 'rate-card.pdf')
  // A link or document has no primary file, even if an old file value lingers.
  assert.equal(resolveSalesAssetFile('admin', entry({ kind: 'link' }), 'primary'), null)
  // Never a blob outside sales-assets/ (e.g. a doctor's case file), even for admins.
  assert.equal(resolveSalesAssetFile('admin', entry({ file: { ...file(), pathname: 'idesign/42/upper.stl' } }), 'primary'), null)
  assert.equal(resolveSalesAssetFile('admin', entry({ file: { ...file(), pathname: 'sales-assets/../idesign/x' } }), 'primary'), null)
})

test('page data hides drafts from sales and never carries storage URLs', () => {
  const sections = [{ id: 1, title: 'Materials', position: 0, createdAt: new Date(), updatedAt: new Date() }]
  const rows = [entry({ id: 1 }), entry({ id: 2, status: 'draft', title: 'Rate card 2028' })]
  const forSales = buildSalesAssetsLibrary('sales', sections, [], rows)
  assert.deepEqual(forSales.entries.map((item) => item.id), [1])
  const forAdmin = buildSalesAssetsLibrary('admin', sections, [], rows)
  assert.deepEqual(forAdmin.entries.map((item) => item.id), [1, 2])
  assert.equal(buildSalesAssetsLibrary('doctor', sections, [], rows).entries.length, 0)
  const json = JSON.stringify([forSales, forAdmin])
  assert.doesNotMatch(json, /blob\.vercel-storage|sales-assets\//)
  assert.equal(salesAssetFileHref(1), '/api/sales-assets/files/1')
  assert.equal(salesAssetFileHref(1, 'secondary', true), '/api/sales-assets/files/1?slot=secondary&download=1')
})

test('uploads to sales-assets/ are for admins only and use the private store when configured', () => {
  for (const role of ['admin', 'superadmin']) assert.equal(salesAssetUploadOptions(role).addRandomSuffix, true)
  for (const role of ['sales', 'sales_director', ...OUTSIDERS]) assert.throws(() => salesAssetUploadOptions(role), /Only administrators/)
  const body: HandleUploadBody = { type: 'blob.generate-client-token', payload: { pathname: 'sales-assets/deck.pdf', multipart: false, clientPayload: null } }
  assert.equal(getUploadStoreToken(body, { BLOB_READ_WRITE_TOKEN: 'main', SALES_ASSETS_READ_WRITE_TOKEN: 'private' }), 'private')
  assert.equal(getUploadStoreToken(body, { BLOB_READ_WRITE_TOKEN: 'main' }), 'main')
  const other: HandleUploadBody = { type: 'blob.generate-client-token', payload: { pathname: 'orders/1/x.png', multipart: false, clientPayload: null } }
  assert.equal(getUploadStoreToken(other, { BLOB_READ_WRITE_TOKEN: 'main', SALES_ASSETS_READ_WRITE_TOKEN: 'private' }), 'main')
  assert.equal(salesAssetUploadAccess({ SALES_ASSETS_READ_WRITE_TOKEN: 'x' }), 'private')
  assert.equal(salesAssetUploadAccess({}), 'public')
})

test('entry input keeps only the chosen kind and checks files, links and publishing', () => {
  const base = { sectionId: 1, title: 'Deck', status: 'draft' }
  const parsed = parseEntryInput({ ...base, kind: 'link', linkUrl: 'https://docs.google.com/x', file: file(), bodyHtml: '<p>x</p>' })
  assert.ok(parsed.ok)
  assert.equal(parsed.values.linkUrl, 'https://docs.google.com/x')
  assert.equal(parsed.values.file, null)
  assert.equal(parsed.values.bodyHtml, null)

  const doc = parseEntryInput({ ...base, kind: 'doc', bodyHtml: '<p onclick="x()">Hi<script>alert(1)</script></p>', status: 'published' })
  assert.ok(doc.ok)
  assert.equal(doc.values.bodyHtml, '<p>Hi</p>')

  assert.deepEqual(parseEntryInput({ ...base, kind: 'link', linkUrl: 'javascript:alert(1)' }), { ok: false, error: 'Links must start with https:// or http://.' })
  assert.equal(parseEntryInput({ ...base, kind: 'file', file: { ...file(), pathname: 'idesign/1/a.stl' } }).ok, false)
  assert.equal(parseEntryInput({ ...base, kind: 'file', file: { ...file(), url: 'https://evil.example/sales-assets/a.pdf' } }).ok, false)
  assert.deepEqual(parseEntryInput({ ...base, kind: 'file', status: 'published' }), { ok: false, error: 'Upload the file before publishing.' })
  assert.deepEqual(parseEntryInput({ ...base, kind: 'link', status: 'published' }), { ok: false, error: 'Add the link before publishing.' })
  assert.deepEqual(parseEntryInput({ ...base, kind: 'doc', bodyHtml: '<p> </p>', status: 'published' }), { ok: false, error: 'Write the document before publishing.' })
  assert.deepEqual(parseEntryInput({ ...base, kind: 'link', secondaryUrl: 'https://x.com' }), { ok: false, error: 'Give the second link a label.' })
  const noSecondary = parseEntryInput({ ...base, kind: 'link', secondaryLabel: 'Orphan label' })
  assert.ok(noSecondary.ok)
  assert.equal(noSecondary.values.secondaryLabel, null)
})

test('first publish shows "New" for 14 days; the editor box keeps, restarts or clears it', () => {
  const now = new Date('2026-12-23T00:00:00Z')
  const in14 = new Date('2027-01-06T00:00:00Z')
  assert.deepEqual(publishStamps(null, 'draft', false, now), { publishedAt: null, newUntil: null })
  assert.deepEqual(publishStamps(null, 'published', false, now), { publishedAt: now, newUntil: in14 })
  const live = { publishedAt: new Date('2026-12-20T00:00:00Z'), newUntil: new Date('2027-01-03T00:00:00Z') }
  assert.deepEqual(publishStamps(live, 'published', true, now), live)
  assert.deepEqual(publishStamps(live, 'published', false, now), { publishedAt: live.publishedAt, newUntil: null })
  assert.deepEqual(publishStamps({ publishedAt: live.publishedAt, newUntil: null }, 'published', true, now), { publishedAt: live.publishedAt, newUntil: in14 })
  assert.equal(isNewSalesAsset({ newUntil: in14 }, now), true)
  assert.equal(isNewSalesAsset({ newUntil: now }, now), false)
})

test('one-click changes accept only status, expired and important', () => {
  assert.deepEqual(quickEntryChange({ status: 'published' }), { status: 'published' })
  assert.deepEqual(quickEntryChange({ expired: true, important: false }), { expired: true, important: false })
  assert.equal(quickEntryChange({ status: 'archived' }), null)
  assert.equal(quickEntryChange({ expired: 'yes' }), null)
  assert.equal(quickEntryChange({ status: 'published', title: 'x' }), null)
  assert.equal(quickEntryChange({}), null)
})

test('replaced files are the ones a save no longer uses', () => {
  const a = file('a.pdf')
  const b = file('b.pdf')
  assert.deepEqual(replacedFiles({ file: a, secondaryFile: b }, { file: a, secondaryFile: null }), [b])
  assert.deepEqual(replacedFiles({ file: a, secondaryFile: null }, { file: b, secondaryFile: null }), [a])
  assert.deepEqual(replacedFiles({ file: a, secondaryFile: null }, { file: a, secondaryFile: null }), [])
})

test('only safe file types open in the browser; SVG and others download', () => {
  assert.match(salesAssetDownloadHeaders({ name: 'Rate card.pdf', contentType: 'application/pdf', size: 10 }, false)['Content-Disposition'], /^inline;/)
  assert.match(salesAssetDownloadHeaders({ name: 'Rate card.pdf', contentType: 'application/pdf', size: 10 }, true)['Content-Disposition'], /^attachment;/)
  const svg = salesAssetDownloadHeaders({ name: 'logo.svg', contentType: 'image/svg+xml', size: 10 }, false)
  assert.match(svg['Content-Disposition'], /^attachment;/)
  assert.equal(svg['Content-Type'], 'application/octet-stream')
  assert.equal(svg['Cache-Control'], 'private, no-store')
  assert.match(salesAssetDownloadHeaders({ name: '价格表.pdf', contentType: 'application/pdf', size: 1 }, true)['Content-Disposition'], /filename\*=UTF-8''%E4%BB%B7/)
})

test('migration creates the Sales Assets tables and deleting a section removes its groups and entries', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  const migrations = new URL('../../../drizzle/', import.meta.url)
  for (const name of (await readdir(migrations)).filter((item) => item.endsWith('.sql')).sort()) await db.exec(await readFile(new URL(name, migrations), 'utf8'))
  await db.exec(`
    INSERT INTO sales_asset_sections (id, title) VALUES (1, 'Materials');
    INSERT INTO sales_asset_groups (id, section_id, title, icon) VALUES (1, 1, 'Printables', '🖨');
    INSERT INTO sales_asset_entries (section_id, group_id, kind, title) VALUES (1, 1, 'file', 'Brochure'), (1, NULL, 'link', 'Tracker');
  `)
  const { rows } = await db.query<{ status: string; important: boolean; expired: boolean }>('SELECT status, important, expired FROM sales_asset_entries LIMIT 1')
  assert.deepEqual(rows[0], { status: 'draft', important: false, expired: false })
  await db.exec('DELETE FROM sales_asset_sections WHERE id = 1')
  const left = await db.query<{ count: number }>('SELECT (SELECT count(*) FROM sales_asset_groups)::int + (SELECT count(*) FROM sales_asset_entries)::int AS count')
  assert.equal(left.rows[0].count, 0)
})
