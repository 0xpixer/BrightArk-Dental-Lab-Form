import assert from 'node:assert/strict'
import test from 'node:test'
import { FAQ, searchFaq } from './faq'
import { FAQ_ES } from './faq.es'
import { FAQ_ID } from './faq.id'
import { FAQ_VI } from './faq.vi'
import { faqForLocale } from './localized'

const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, '')).sort()

for (const [language, faq] of Object.entries({ Indonesian: FAQ_ID, Vietnamese: FAQ_VI, Spanish: FAQ_ES })) test(`the ${language} FAQ answers every English question in the same order`, () => {
  assert.deepEqual(Object.keys(faq), FAQ.map((category) => category.id))
  for (const category of FAQ) {
    const translated = faq[category.id].items
    assert.equal(translated.length, category.items.length, category.id)
    category.items.forEach((item, index) => {
      const { q, a } = translated[index]
      assert.match(q, /\?$/, q)
      const bullets = (text: string) => text.split('\n').filter((line) => line.startsWith('- ')).length
      assert.equal(bullets(a), bullets(item.a), q)
      assert.equal(a.split('\n\n').length, item.a.split('\n\n').length, q)
      if (!/9 p\.m\./.test(item.a)) assert.deepEqual(numbers(a), numbers(item.a), q)
    })
  }
  const questions = Object.values(faq).flatMap((category) => category.items.map((item) => item.q))
  assert.equal(new Set(questions).size, questions.length)
})

test('localised questions keep their Academy links and are found in both languages', () => {
  const faq = faqForLocale('id')
  assert.deepEqual(faq.flatMap((c) => c.items.map((i) => i.slug)), FAQ.flatMap((c) => c.items.map((i) => i.slug)))
  assert.equal(searchFaq('bagaimana cara membersihkan aligner', faq)[0].q, 'Bagaimana cara membersihkan clear aligner?')
  assert.ok(searchFaq('crowding', faq).length > 0)
  assert.equal(faqForLocale('en'), FAQ)
})

test('Vietnamese questions are found with and without tone marks', () => {
  const faq = faqForLocale('vi')
  assert.equal(searchFaq('Làm sạch khay niềng', faq)[0].q, 'Làm sạch khay niềng trong suốt như thế nào?')
  assert.equal(searchFaq('lam sach khay nieng', faq)[0].q, 'Làm sạch khay niềng trong suốt như thế nào?')
  assert.equal(searchFaq('đĩa ipr', faq)[0].q, 'Đĩa IPR gắn tay khoan dùng để làm gì?')
  assert.ok(searchFaq('crowding', faq).length > 0)
})

test('Spanish questions are found with and without accents', () => {
  const faq = faqForLocale('es')
  assert.equal(searchFaq('¿Cómo limpio mis alineadores?', faq)[0].q, '¿Cómo limpio mis alineadores transparentes?')
  assert.equal(searchFaq('que es la reduccion interproximal', faq)[0].q, '¿Qué es la reducción interproximal (IPR)?')
  assert.ok(searchFaq('crowding', faq).length > 0)
})
