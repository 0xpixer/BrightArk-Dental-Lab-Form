import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { isAccountRole, isPortalRole } from '@/lib/admin/roles'
import { askAssistant, assistantConfig, assistantConversationId, assistantUserKey, parseAssistantTurns } from '@/lib/assistant/assistant'
import { faqKnowledgeFor } from '@/lib/assistant/faqKnowledge'
import { runOrderTool } from '@/lib/assistant/orderTools'
import { accountLocale } from '@/lib/i18n/server'
import { getOrderOwnerId } from '@/lib/portal/access'

export const dynamic = 'force-dynamic'
export const maxDuration = 60

/** The AI assistant for every signed-in account. Doctors and clinic staff can also ask about their own orders. */
export async function POST(request: Request) {
  const session = await auth()
  if (!session?.user || !isAccountRole(session.user.role)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  const config = assistantConfig()
  if (!config) return NextResponse.json({ error: 'not_configured' }, { status: 503 })

  const body = await request.json().catch(() => null)
  const turns = parseAssistantTurns(body?.messages)
  if (!turns) return NextResponse.json({ error: 'invalid_request' }, { status: 400 })

  const userId = Number(session.user.id)
  const role = session.user.role
  const userKey = assistantUserKey(userId, config.secret)
  const ownerId = await getOrderOwnerId(userId, role)

  try {
    const outcome = await askAssistant({
      config,
      userKey,
      role,
      locale: await accountLocale(userId),
      conversationId: assistantConversationId(userKey, body?.conversationId),
      knowledge: faqKnowledgeFor(isPortalRole(role) ? '/portal/academy' : '/admin/academy'),
      turns,
      runTools: ownerId ? (calls) => Promise.all(calls.map((call) => runOrderTool(call, ownerId))) : undefined,
    })
    return outcome.ok ? NextResponse.json({ reply: outcome.reply }) : NextResponse.json({ error: outcome.error }, { status: outcome.status })
  } catch (error) {
    console.error('assistant', error)
    return NextResponse.json({ error: 'unavailable' }, { status: 502 })
  }
}
