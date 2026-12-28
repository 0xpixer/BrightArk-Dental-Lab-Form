import assert from 'node:assert/strict'
import test from 'node:test'
import { askAssistant } from './assistant'
import { faqKnowledge, faqKnowledgeFor } from './faqKnowledge'
import { portalRulesKnowledge } from './portalRules'
import { FAQ } from '@/lib/faq/faq'

test('the assistant knowledge holds every FAQ question and answer', () => {
  const text = faqKnowledge('/portal/academy')
  for (const category of FAQ) {
    assert.ok(text.includes(`## ${category.title}`), category.title)
    for (const item of category.items) {
      assert.ok(text.includes(`Q: ${item.q}`), item.q)
      assert.ok(text.includes(item.a.trim()), item.q)
    }
  }
  assert.ok(text.includes('Full article: /portal/academy/how-clear-aligners-work'))
  assert.ok(faqKnowledgeFor('/admin/academy').includes('Full article: /admin/academy/'))
  assert.ok(faqKnowledgeFor('/portal/academy').endsWith(text))
})

test('the FAQ knowledge is sent to the chat bot with the question', async () => {
  let sent: Record<string, unknown> = {}
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    sent = JSON.parse(String(init.body))
    return new Response(JSON.stringify({ type: 'reply', reply: 'ok' }))
  }) as unknown as typeof fetch
  const outcome = await askAssistant({
    config: { url: 'https://chatbot.test', secret: 's' }, userKey: 'k'.repeat(32), role: 'admin', locale: 'en',
    knowledge: 'FAQ text', turns: [{ role: 'user', content: 'What is IPR?' }], fetchImpl,
  })
  assert.deepEqual(outcome, { ok: true, reply: 'ok' })
  assert.equal(sent.knowledge, 'FAQ text')
})

test('portal rules come first and follow the case form: X-rays optional for clear aligners, required for occlusal positioners', () => {
  const rules = portalRulesKnowledge()
  const [aligner, positioner] = rules.split('## ').slice(1)
  const requiredPart = (section: string) => section.split('Optional files')[0]
  assert.match(aligner, /^Clear Aligners cases/)
  assert.doesNotMatch(requiredPart(aligner), /X-ray|Ceph/)
  assert.match(aligner.split('Optional files')[1], /Panoramic X-ray[\s\S]*Lateral Ceph/)
  assert.match(positioner, /^Occlusal Positioner cases/)
  assert.match(requiredPart(positioner), /Panoramic X-ray[\s\S]*Lateral Ceph/)
  assert.ok(faqKnowledgeFor('/portal/academy').startsWith(rules))
})

test('the FAQ no longer lists X-rays or intraoral photos as mandatory for clear aligners', () => {
  const answer = FAQ.flatMap((c) => c.items).find((item) => item.q === 'What records are mandatory when submitting a case?')
  assert.ok(answer)
  assert.match(answer.a, /Intraoral photos and radiographs .* are recommended but optional for clear aligner cases/)
  assert.doesNotMatch(answer.a, /5 intraoral/)
})

test('the assistant never gets prices and sends pricing questions to sales', () => {
  const knowledge = faqKnowledgeFor('/portal/academy')
  assert.doesNotMatch(knowledge, /SGD|\$\s?\d|\d[\d,.]*\s?(?:USD|IDR|VND|EUR)/)
  assert.match(knowledge, /^# Pricing\n.*contact their BrightArk sales representative/)
  const cost = FAQ.flatMap((c) => c.items).find((item) => item.q === 'How much do clear aligners cost?')
  assert.match(cost?.a ?? '', /contact your BrightArk sales representative/)
})
