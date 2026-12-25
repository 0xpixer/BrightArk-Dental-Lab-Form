import { createHmac } from 'node:crypto'

export const ASSISTANT_MAX_TURNS = 20
export const ASSISTANT_MAX_CHARS = 2000
const MAX_TOOL_ROUNDS = 3

export type AssistantTurn = { role: 'user' | 'assistant'; content: string }

export function assistantConfig() {
  const url = process.env.CHATBOT_API_URL?.trim().replace(/\/+$/, '')
  const secret = process.env.PORTAL_ASSISTANT_SECRET?.trim()
  return url && secret ? { url, secret } : null
}

/** An opaque per-account key, so the chat bot can store and rate-limit conversations without knowing who it is. */
export function assistantUserKey(userId: number, secret: string): string {
  return createHmac('sha256', secret).update(`brightark-portal-user:${userId}`).digest('hex').slice(0, 32)
}

export function assistantConversationId(userKey: string, clientId: unknown): string | undefined {
  return typeof clientId === 'string' && /^[A-Za-z0-9-]{8,64}$/.test(clientId) ? `portal_${userKey}_${clientId}` : undefined
}

/** Plain-text history from the browser: alternating turns that start and end with the user. */
export function parseAssistantTurns(raw: unknown): AssistantTurn[] | null {
  if (!Array.isArray(raw) || raw.length === 0) return null
  const turns: AssistantTurn[] = []
  for (const item of raw.slice(-ASSISTANT_MAX_TURNS)) {
    const role = (item as { role?: unknown })?.role
    const content = (item as { content?: unknown })?.content
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') return null
    const text = content.trim().slice(0, ASSISTANT_MAX_CHARS)
    if (!text) return null
    turns.push({ role, content: text })
  }
  while (turns.length && turns[0].role !== 'user') turns.shift()
  if (!turns.length || turns[turns.length - 1].role !== 'user') return null
  return turns
}

type ChatbotResult =
  | { type: 'reply'; reply: string }
  | { type: 'refused'; reply: string }
  | { type: 'tool_calls'; assistantContent: unknown[]; toolCalls: { id: string; name: string; input: unknown }[] }

export type AssistantOutcome = { ok: true; reply: string } | { ok: false; status: number; error: string }

export async function askAssistant(args: {
  config: { url: string; secret: string }
  userKey: string
  role: string
  locale: string
  conversationId?: string
  /** Product knowledge for the assistant: the Order Portal FAQ. */
  knowledge?: string
  turns: AssistantTurn[]
  runTools?: (calls: { id: string; name: string; input: unknown }[]) => Promise<unknown[]>
  fetchImpl?: typeof fetch
}): Promise<AssistantOutcome> {
  const doFetch = args.fetchImpl ?? fetch
  const messages: { role: 'user' | 'assistant'; content: unknown }[] = args.turns.map((turn) => ({ ...turn }))

  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const response = await doFetch(`${args.config.url}/api/portal-chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${args.config.secret}` },
      body: JSON.stringify({
        userKey: args.userKey,
        role: args.role,
        locale: args.locale,
        conversationId: args.conversationId,
        knowledge: args.knowledge,
        ordersEnabled: Boolean(args.runTools),
        messages,
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(55_000),
    })
    if (response.status === 429) return { ok: false, status: 429, error: 'rate_limited' }
    if (!response.ok) return { ok: false, status: 502, error: 'unavailable' }
    const result = (await response.json()) as ChatbotResult

    if (result.type === 'reply') return result.reply ? { ok: true, reply: result.reply } : { ok: false, status: 502, error: 'unavailable' }
    if (result.type === 'refused') return { ok: false, status: 422, error: 'refused' }
    if (result.type !== 'tool_calls' || !args.runTools || round === MAX_TOOL_ROUNDS) break
    const toolResults = await args.runTools(result.toolCalls)
    messages.push({ role: 'assistant', content: result.assistantContent }, { role: 'user', content: toolResults })
  }
  return { ok: false, status: 502, error: 'unavailable' }
}
