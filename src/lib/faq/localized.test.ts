import assert from 'node:assert/strict'
import test from 'node:test'
import { FAQ, searchFaq } from './faq'
import { FAQ_ID } from './faq.id'
import { faqForLocale } from './localized'

const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, '')).sort()

test('the Indonesian FAQ answers every English question in the same order', () => {
  assert.deepEqual(Object.keys(FAQ_ID), FAQ.map((category) => category.id))
  for (const category of FAQ) {
    const translated = FAQ_ID[category.id].items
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
  const questions = Object.values(FAQ_ID).flatMap((category) => category.items.map((item) => item.q))
  assert.equal(new Set(questions).size, questions.length)
})

test('localised questions keep their Academy links and are found in both languages', () => {
  const faq = faqForLocale('id')
  assert.deepEqual(faq.flatMap((c) => c.items.map((i) => i.slug)), FAQ.flatMap((c) => c.items.map((i) => i.slug)))
  assert.equal(searchFaq('bagaimana cara membersihkan aligner', faq)[0].q, 'Bagaimana cara membersihkan clear aligner?')
  assert.ok(searchFaq('crowding', faq).length > 0)
  assert.equal(faqForLocale('en'), FAQ)
})
