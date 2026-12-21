import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { FAQ, faqQueryTerms, searchFaq } from './faq'

test('FAQ questions are unique questions and link to existing Academy articles', async () => {
  const questions = FAQ.flatMap((category) => category.items.map((item) => item.q))
  assert.equal(new Set(questions).size, questions.length)
  for (const q of questions) assert.match(q, /\?$/, q)
  const migrations = (await Promise.all(['0044_academy.sql', '0045_academy_training_articles.sql', '0046_academy_hands_on_articles.sql', '0057_academy_occlusal_positioner.sql']
    .map((file) => readFile(new URL(`../../../drizzle/${file}`, import.meta.url), 'utf8')))).join('\n')
  for (const item of FAQ.flatMap((category) => category.items)) {
    if (item.slug) assert.ok(migrations.includes(`'${item.slug}'`), `${item.slug} is an Academy article`)
  }
})

test('search ignores filler words and matches questions first', () => {
  assert.deepEqual(faqQueryTerms('How to do IPR?'), ['ipr'])
  assert.deepEqual(faqQueryTerms('what is'), ['what', 'is'])
  const results = searchFaq('ipr')
  assert.ok(results.length > 5)
  assert.match(results[0].q, /IPR/)
  assert.equal(searchFaq('   ').length, 0)
})

test('search tolerates typos and partial words', () => {
  assert.ok(searchFaq('atachment bonding').some((r) => r.q === 'How to bond attachments step by step?'))
  assert.ok(searchFaq('retainr').some((r) => r.q === 'Why do I need a retainer after treatment?'))
  assert.ok(searchFaq('clean align').some((r) => r.q === 'How do I clean my clear aligners?'))
  assert.equal(searchFaq('zzqx').length, 0)
})

test('every term must match', () => {
  const results = searchFaq('cbct dicom')
  assert.equal(results.length, 1)
  assert.equal(results[0].q, 'When is a CBCT needed?')
})

test('occlusal positioner questions are searchable', () => {
  assert.equal(searchFaq('what is occlusal positioner')[0].q, 'What is the BrightArk Occlusal Positioner?')
  assert.ok(searchFaq('oclusal positoner age').some((r) => r.q === 'What age is the Occlusal Positioner suitable for?'))
  assert.ok(searchFaq('impression').some((r) => r.q === 'Can I send physical casts or impressions for an Occlusal Positioner case?'))
})
