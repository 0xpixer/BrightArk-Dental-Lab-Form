import assert from 'node:assert/strict'
import test from 'node:test'
import { translateActivity } from './activity'
import { localizeDateLabel } from './dates'
import { ES } from './es'
import { ID } from './id'
import { VI } from './vi'
import { parseLocale } from './locales'
import { createTranslate, english } from './translate'

const t = createTranslate('id', ID)
const placeholders = (text: string) => new Set(text.match(/\{\w+\}/g) ?? [])

test('translates, fills placeholders and falls back to English', () => {
  assert.equal(t('Page {page} of {totalPages}', { page: 2, totalPages: 5 }), 'Halaman 2 dari 5')
  assert.equal(t('Not translated {name}', { name: 'Ana' }), 'Not translated Ana')
  assert.equal(english('Patient: {patientName}', { patientName: 'Ana' }), 'Patient: Ana')
})

for (const [language, dictionary] of Object.entries({ Indonesian: ID, Vietnamese: VI, Spanish: ES })) test(`${language} strings use only placeholders of their English text; only plural endings may be dropped`, () => {
  for (const [source, translated] of Object.entries(dictionary)) {
    assert.ok(translated.trim(), source)
    const from = placeholders(source)
    const to = placeholders(translated)
    for (const name of to) assert.ok(from.has(name), `${name} in "${translated}"`)
    for (const name of from) if (!/^\{plural2?\}$/.test(name)) assert.ok(to.has(name), `${name} missing from "${translated}"`)
  }
})

test('saved history and notifications are translated around their values', () => {
  assert.equal(translateActivity(t, 'Status changed from Lab Designing to Shipped'), 'Status berubah dari Sedang Didesain Lab menjadi Dikirim')
  assert.equal(translateActivity(t, 'Case information updated and resubmitted — status changed from Entering Info to Lab Designing'), 'Informasi kasus diperbarui dan dikirim ulang — status berubah dari Pengisian Informasi menjadi Sedang Didesain Lab')
  assert.equal(translateActivity(t, 'Ana is scheduled to move from Stage 3 to Stage 4 tomorrow.'), 'Ana dijadwalkan berpindah dari Tahap 3 ke Tahap 4 besok.')
  assert.equal(translateActivity(t, 'A free note'), 'A free note')
})

test('filter chips and period labels are translated', () => {
  assert.equal(localizeDateLabel(t, 'Doctor: Dr May'), 'Dokter: Dr May')
  assert.equal(localizeDateLabel(t, 'Open cases'), 'Kasus terbuka')
  assert.equal(localizeDateLabel(t, 'Created from 1 May 2026'), 'Dibuat dari 1 Mei 2026')
  assert.equal(localizeDateLabel(english, 'Created from 1 May 2026'), 'Created from 1 May 2026')
})

test('only supported languages are accepted', () => {
  assert.equal(parseLocale('id'), 'id')
  assert.equal(parseLocale('xx'), null)
  assert.equal(parseLocale(undefined), null)
})

test('every language translates the same text', () => {
  for (const dictionary of [VI, ES]) assert.deepEqual(Object.keys(dictionary).sort(), Object.keys(ID).sort())
})

test('Vietnamese dates use the short month', () => {
  const vi = createTranslate('vi', VI)
  assert.equal(localizeDateLabel(vi, 'This month (Dec 2026)'), 'Tháng này (thg 12 2026)')
  assert.equal(translateActivity(vi, 'Status changed from Lab Designing to Shipped'), 'Trạng thái đổi từ Labo đang thiết kế sang Đã gửi hàng')
})

test('Spanish history, plurals and dates read naturally', () => {
  const es = createTranslate('es', ES)
  assert.equal(translateActivity(es, 'Status changed from Lab Designing to Shipped'), 'El estado cambió de En diseño a Enviado')
  assert.equal(localizeDateLabel(es, 'This month (Dec 2026)'), 'Este mes (dic 2026)')
  assert.equal(es('{total} {orderNoun} order{plural}', { total: 2, orderNoun: es('clear aligner'), plural: 's' }), '2 pedidos de alineadores')
})
