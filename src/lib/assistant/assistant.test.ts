import assert from 'node:assert/strict'
import test from 'node:test'
import { askAssistant, assistantConversationId, assistantUserKey, parseAssistantTurns } from './assistant'
import { toAssistantOrder } from './orderTools'

const config = { url: 'https://chatbot.test', secret: 'secret' }

test('user keys are stable, opaque and differ per account', () => {
  const key = assistantUserKey(7, 'secret')
  assert.match(key, /^[a-f0-9]{32}$/)
  assert.equal(key, assistantUserKey(7, 'secret'))
  assert.notEqual(key, assistantUserKey(8, 'secret'))
  assert.equal(assistantConversationId(key, 'abc-12345678'), `portal_${key}_abc-12345678`)
  assert.equal(assistantConversationId(key, 'bad id!'), undefined)
})

test('history must end with the user and is trimmed', () => {
  assert.equal(parseAssistantTurns([]), null)
  assert.equal(parseAssistantTurns([{ role: 'user', content: 'hi' }, { role: 'assistant', content: 'hello' }]), null)
  assert.equal(parseAssistantTurns([{ role: 'system', content: 'x' }]), null)
  assert.deepEqual(parseAssistantTurns([{ role: 'assistant', content: 'welcome' }, { role: 'user', content: '  hi  ' }]), [{ role: 'user', content: 'hi' }])
})

test('the order sent to the model carries no patient or contact details', () => {
  const order = toAssistantOrder({
    orderNo: 'BA-1', treatmentType: 'Clear Aligner', status: 'in_production', dateSent: new Date('2026-12-01T03:00:00Z'),
    dateRequired: '2026-12-20', statusUpdatedAt: new Date('2026-12-05T03:00:00Z'), isUrgent: true, isRedo: false, isRepair: false,
  })
  assert.deepEqual(Object.keys(order).sort(), ['order_no', 'redo', 'repair', 'required_by', 'status', 'status_changed_on', 'submitted_on', 'treatment_type', 'urgent'])
  assert.equal(order.status, 'In Production')
  assert.equal(order.submitted_on, '2026-12-01')
})

test('tool calls are run in the Portal and sent back until Claude replies', async () => {
  const bodies: Record<string, unknown>[] = []
  const replies = [
    { type: 'tool_calls', assistantContent: [{ type: 'tool_use', id: 't1', name: 'list_my_orders', input: {} }], toolCalls: [{ id: 't1', name: 'list_my_orders', input: {} }] },
    { type: 'reply', reply: 'Your order BA-1 is in production.' },
  ]
  const fetchImpl = (async (_url: string, init: RequestInit) => {
    bodies.push(JSON.parse(String(init.body)))
    assert.equal((init.headers as Record<string, string>).Authorization, 'Bearer secret')
    return new Response(JSON.stringify(replies.shift()), { status: 200 })
  }) as typeof fetch
  const ran: string[] = []
  const outcome = await askAssistant({
    config, userKey: 'k'.repeat(32), role: 'doctor', locale: 'id', turns: [{ role: 'user', content: 'Where is my order?' }], fetchImpl,
    runTools: async (calls) => calls.map((call) => { ran.push(call.name); return { type: 'tool_result', tool_use_id: call.id, content: '{}' } }),
  })
  assert.deepEqual(outcome, { ok: true, reply: 'Your order BA-1 is in production.' })
  assert.deepEqual(ran, ['list_my_orders'])
  assert.equal(bodies[0].ordersEnabled, true)
  assert.equal(bodies[0].locale, 'id')
  assert.equal((bodies[1].messages as unknown[]).length, 3)
})

test('without order access the assistant never runs tools', async () => {
  const fetchImpl = (async () => new Response(JSON.stringify({ type: 'tool_calls', assistantContent: [], toolCalls: [{ id: 't', name: 'get_order', input: {} }] }))) as unknown as typeof fetch
  const outcome = await askAssistant({ config, userKey: 'k'.repeat(32), role: 'admin', locale: 'en', turns: [{ role: 'user', content: 'hi' }], fetchImpl })
  assert.deepEqual(outcome, { ok: false, status: 502, error: 'unavailable' })
})

test('rate limits and refusals are passed on', async () => {
  const limited = (async () => new Response('{}', { status: 429 })) as unknown as typeof fetch
  assert.deepEqual(await askAssistant({ config, userKey: 'k', role: 'doctor', locale: 'en', turns: [{ role: 'user', content: 'hi' }], fetchImpl: limited }), { ok: false, status: 429, error: 'rate_limited' })
  const refused = (async () => new Response(JSON.stringify({ type: 'refused', reply: '' }))) as unknown as typeof fetch
  assert.deepEqual(await askAssistant({ config, userKey: 'k', role: 'doctor', locale: 'en', turns: [{ role: 'user', content: 'hi' }], fetchImpl: refused }), { ok: false, status: 422, error: 'refused' })
})
