import assert from 'node:assert/strict'
import test from 'node:test'
import { askAssistant } from './assistant'
import { faqKnowledge, faqKnowledgeFor } from './faqKnowledge'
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
  assert.equal(faqKnowledgeFor('/portal/academy'), text)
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
