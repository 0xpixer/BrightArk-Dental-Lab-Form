import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import test from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { articleExcerpt, canManageAcademy, formatAcademyDate, parseArticleInput, parseEventInput, sanitizeArticleHtml, slugify } from './academy'

test('only admins and superadmins manage Academy content', () => {
  assert.equal(canManageAcademy('superadmin'), true)
  assert.equal(canManageAcademy('admin'), true)
  for (const role of ['sales', 'sales_director', 'treatment_designer', 'doctor', 'clinic_staff', undefined]) assert.equal(canManageAcademy(role), false)
})

test('article HTML keeps rich text and drops scripts, handlers and foreign media', () => {
  const html = sanitizeArticleHtml([
    '<h1>Title</h1><p onclick="x()">Hi <b>bold</b> <span>plain</span><script>alert(1)</script></p>',
    '<a href="javascript:alert(1)">bad</a><a href="https://thebrightark.com">good</a>',
    '<img src="/academy/a.webp" alt="ok"><img src="http://insecure/x.png"><img src="/etc/x.png">',
    '<video src="https://cdn.example.com/v.mp4" controls></video><iframe src="https://evil"></iframe>',
    '<table><tbody><tr><td colspan="2" style="color:red">cell</td></tr></tbody></table>',
  ].join(''))
  assert.match(html, /<h2>Title<\/h2>/)
  assert.match(html, /<p>Hi <strong>bold<\/strong> plain<\/p>/)
  assert.doesNotMatch(html, /script|onclick|javascript|iframe|insecure|\/etc\/|style=/)
  assert.match(html, /<a target="_blank" rel="noopener noreferrer">bad<\/a>|<a rel="noopener noreferrer" target="_blank">bad<\/a>/)
  assert.match(html, /href="https:\/\/thebrightark.com"/)
  assert.match(html, /<img src="\/academy\/a.webp" alt="ok" \/>/)
  assert.match(html, /<video src="https:\/\/cdn.example.com\/v.mp4" controls><\/video>/)
  assert.match(html, /<td colspan="2">cell<\/td>/)
})

test('article input is validated, slugged and sanitized', () => {
  const ok = parseArticleInput({ title: 'How To Use the iDesign Portal!', section: 'knowledge-base', bodyHtml: '<p>Body<script>x</script></p>', status: 'published' })
  assert.ok(ok.ok)
  assert.equal(ok.values.slug, 'how-to-use-the-idesign-portal')
  assert.equal(ok.values.bodyHtml, '<p>Body</p>')
  assert.equal(ok.values.tag, null)

  const custom = parseArticleInput({ title: 'x', slug: 'My Custom Slug', section: 'news', bodyHtml: '', status: 'draft' })
  assert.ok(custom.ok)
  assert.equal(custom.values.slug, 'my-custom-slug')

  assert.deepEqual(parseArticleInput({ title: 'x', section: 'other', bodyHtml: '' }).ok, false)
  assert.deepEqual(parseArticleInput({ title: ' ', section: 'news', bodyHtml: '' }).ok, false)
  assert.deepEqual(parseArticleInput({ title: '!!!', section: 'news', bodyHtml: '' }).ok, false)
  assert.deepEqual(parseArticleInput({ title: 'Empty', section: 'news', bodyHtml: '<p> </p>', status: 'published' }).ok, false)
  assert.deepEqual(parseArticleInput({ title: 'x', section: 'news', bodyHtml: '', coverImageUrl: 'javascript:alert(1)' }).ok, false)
  assert.deepEqual(parseArticleInput({ title: 'x', section: 'news', bodyHtml: '', coverImageUrl: 'https://store.public.blob.vercel-storage.com/academy/a.png' }).ok, true)
})

test('event input needs a title and a date', () => {
  assert.equal(parseEventInput({ title: 'Workshop', eventDate: '2026-05-22' }).ok, true)
  assert.equal(parseEventInput({ title: 'Workshop', eventDate: '22 May' }).ok, false)
  assert.equal(parseEventInput({ title: '', eventDate: '2026-05-22' }).ok, false)
})

test('helpers', () => {
  assert.equal(slugify('Clear Aligners vs. Braces — Which?'), 'clear-aligners-vs-braces-which')
  assert.equal(articleExcerpt('<p>One <strong>two</strong></p><p>three</p>'), 'One two three')
  assert.equal(articleExcerpt(`<p>${'a'.repeat(200)}</p>`, 10), `${'a'.repeat(9)}…`)
  assert.equal(formatAcademyDate('2026-05-15'), 'May 15, 2026')
  assert.equal(formatAcademyDate(null), '')
})

test('migration imports every Academy article with local images', async (t) => {
  const db = new PGlite()
  t.after(() => db.close())
  const migrations = new URL('../../../drizzle/', import.meta.url)
  for (const file of (await readdir(migrations)).filter((name) => name.endsWith('.sql')).sort()) {
    await db.exec(await readFile(new URL(file, migrations), 'utf8'))
  }
  const { rows } = await db.query<{ section: string; count: number }>(`SELECT section, count(*)::int AS count FROM academy_articles WHERE status = 'published' GROUP BY section ORDER BY section`)
  assert.deepEqual(rows, [
    { section: 'attachment-bonding', count: 4 },
    { section: 'clear-aligners-101', count: 12 },
    { section: 'clinical-cases', count: 2 },
    { section: 'ipr', count: 6 },
    { section: 'knowledge-base', count: 5 },
    { section: 'news', count: 4 },
    { section: 'occlusal-positioner', count: 2 },
    { section: 'plan-modification', count: 1 },
    { section: 'plan-review', count: 8 },
  ])
  const articles = await db.query<{ slug: string; body_html: string; cover_image_url: string }>('SELECT slug, body_html, cover_image_url FROM academy_articles')
  for (const article of articles.rows) {
    assert.equal(sanitizeArticleHtml(article.body_html), article.body_html, `${article.slug} is stored sanitized`)
    assert.match(article.cover_image_url, /^\/academy\//)
    for (const [, src] of article.body_html.matchAll(/<img src="([^"]+)"/g)) assert.match(src, /^\/academy\//)
  }
  const events = await db.query('SELECT * FROM academy_events')
  assert.equal(events.rows.length, 1)
})
