import { createHmac } from 'node:crypto'
import { caseListPath, orderTypeInfo } from '@/lib/idesign/orderTypes'

type LarkWebhookResponse = {
  code?: unknown
  msg?: unknown
  StatusCode?: unknown
  StatusMessage?: unknown
}

export interface LarkOrder {
  id: number
  orderNo: string
  patientName: string
  clinic: string
  treatmentType: string | null
  createdAt: Date
}

interface LarkDeliveryOptions {
  webhookUrl: string | undefined
  appUrl: string
  recordDelivery: (orderId: number) => Promise<void>
  fetcher?: typeof fetch
  reportError?: (message: string) => void
}

export async function notifyLarkOfOrder(order: LarkOrder, options: LarkDeliveryOptions): Promise<boolean> {
  const { webhookUrl, appUrl, recordDelivery, fetcher = fetch, reportError = console.error } = options
  try {
    if (!webhookUrl) throw new Error('LARK_WEBHOOK_URL is not configured')
    const text = [
      'New BrightArk case submitted',
      `Order: ${order.orderNo}`,
      `Patient: ${order.patientName.trim() || 'Not provided'}`,
      `Clinic: ${order.clinic}`,
      `Treatment: ${order.treatmentType ?? 'Not selected'}`,
      `Submitted: ${order.createdAt.toLocaleString('en-AU', { timeZone: 'Asia/Jakarta' })} WIB`,
      `View: ${appUrl.replace(/\/$/, '')}/admin/submissions/${order.id}`,
    ].join('\n')

    await postLarkText(webhookUrl, text, fetcher)

    // Delivery is recorded only after Lark acknowledges the message.
    await recordDelivery(order.id)
    return true
  } catch (error) {
    reportError(`Lark notification failed for order ${order.orderNo}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    return false
  }
}

/** Posts plain text to a Lark custom bot. Never throws; returns whether Lark accepted it. */
export async function sendLarkText(webhookUrl: string | undefined, text: string, options: { secret?: string; fetcher?: typeof fetch; reportError?: (message: string) => void } = {}) {
  if (!webhookUrl) return false
  try {
    await postLarkText(webhookUrl, text, options.fetcher ?? fetch, options.secret?.trim() || undefined)
    return true
  } catch (error) {
    ;(options.reportError ?? console.error)(`Lark notification failed: ${error instanceof Error ? error.message : 'Unknown error'}`)
    return false
  }
}

/** Lark custom-bot signature: base64(HMAC-SHA256(key = `${timestamp}\n${secret}`, message = '')). */
export function signLarkWebhook(secret: string, timestamp: number) {
  return createHmac('sha256', `${timestamp}\n${secret}`).update('').digest('base64')
}

async function postLarkText(webhookUrl: string, text: string, fetcher: typeof fetch, secret?: string) {
  const signature = secret
    ? (() => {
      const timestamp = Math.floor(Date.now() / 1000)
      return { timestamp: String(timestamp), sign: signLarkWebhook(secret, timestamp) }
    })()
    : {}
  const response = await fetcher(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...signature, msg_type: 'text', content: { text } }),
    signal: AbortSignal.timeout(10_000),
  })
  if (!response.ok) throw new Error(`Lark webhook returned HTTP ${response.status}`)

  const responseBody: unknown = await response.json().catch(() => null)
  const error = getLarkWebhookError(responseBody)
  if (error) throw new Error(error)
}

export type LarkAlignerEvent = 'submitted' | 'approved'

export interface LarkAlignerCase {
  id: number
  orderNo: string
  /** Clear aligner when omitted. */
  orderType?: string
  patientName: string
  doctorName: string | null
  clinic: string | null
  planVersion?: number | null
}

interface LarkAlignerDeliveryOptions {
  webhookUrl: string | undefined
  /** Signing secret, required when the Lark bot has signature verification enabled. */
  secret?: string
  appUrl: string
  occurredAt?: Date
  fetcher?: typeof fetch
  reportError?: (message: string) => void
}

const ALIGNER_EVENT_TITLES: Record<LarkAlignerEvent, (name: string) => string> = {
  submitted: (name) => `New BrightArk ${name} order submitted`,
  approved: (name) => `BrightArk ${name} treatment plan approved`,
}

/**
 * Fire-and-forget Lark notification for clear aligner and occlusal positioner (iDesign) orders.
 * Silently skips when the aligner webhook is not configured and never throws.
 */
export async function notifyLarkOfAlignerCase(
  event: LarkAlignerEvent,
  alignerCase: LarkAlignerCase,
  options: LarkAlignerDeliveryOptions,
): Promise<boolean> {
  const { webhookUrl, secret, appUrl, occurredAt = new Date(), fetcher = fetch, reportError = console.error } = options
  if (!webhookUrl) return false
  try {
    const timeLabel = event === 'approved' ? 'Approved' : 'Submitted'
    const text = [
      ALIGNER_EVENT_TITLES[event](orderTypeInfo(alignerCase.orderType).name),
      `Order: ${alignerCase.orderNo} (ID ${alignerCase.id})`,
      `Doctor: ${alignerCase.doctorName?.trim() || 'Not assigned'}`,
      `Clinic: ${alignerCase.clinic?.trim() || 'Not provided'}`,
      `Patient: ${alignerCase.patientName.trim() || 'Not provided'}`,
      ...(event === 'approved' && alignerCase.planVersion ? [`Plan: V${alignerCase.planVersion}`] : []),
      `${timeLabel}: ${occurredAt.toLocaleString('en-AU', { timeZone: 'Asia/Jakarta' })} WIB`,
      `View: ${appUrl.replace(/\/$/, '')}${caseListPath('admin', alignerCase.orderType)}/${alignerCase.id}`,
    ].join('\n')
    await postLarkText(webhookUrl, text, fetcher, secret?.trim() || undefined)
    return true
  } catch (error) {
    reportError(`Lark aligner ${event} notification failed for order ${alignerCase.orderNo}: ${error instanceof Error ? error.message : 'Unknown error'}`)
    return false
  }
}

function formatError(message: unknown, code: unknown) {
  const text = typeof message === 'string' && message.trim() ? message : 'Lark rejected the message'
  return `${text} (code ${String(code)})`
}

export function getLarkWebhookError(value: unknown): string | null {
  if (!value || typeof value !== 'object') return 'Unrecognized Lark webhook response'

  const response = value as LarkWebhookResponse
  if (response.code !== undefined) {
    return response.code === 0 ? null : formatError(response.msg, response.code)
  }
  if (response.StatusCode !== undefined) {
    return response.StatusCode === 0 ? null : formatError(response.StatusMessage, response.StatusCode)
  }

  return 'Unrecognized Lark webhook response'
}
