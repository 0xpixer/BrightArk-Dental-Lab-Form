import { and, desc, eq, notInArray } from 'drizzle-orm'
import { getDb } from '@/lib/db/client'
import { orders } from '@/lib/db/schema'
import { ORDER_STATUS_LABELS, ORDER_STATUS_VALUES, ORDER_TERMINAL_STATUSES } from '@/lib/orderStatus'
import { doctorOrderScope } from '@/lib/portal/orderScope'

/**
 * The only order fields the AI assistant may send to the model provider. Patient details (name, date of birth,
 * age, sex), the dentist's and clinic's contact details, addresses, instructions, notes, tooth selection,
 * treatment data and files never leave the Portal.
 */
export const ASSISTANT_ORDER_COLUMNS = {
  orderNo: orders.orderNo,
  treatmentType: orders.treatmentType,
  status: orders.status,
  dateSent: orders.dateSent,
  dateRequired: orders.dateRequired,
  statusUpdatedAt: orders.statusUpdatedAt,
  isUrgent: orders.isUrgent,
  isRedo: orders.isRedo,
  isRepair: orders.isRepair,
}

type AssistantOrderRow = {
  orderNo: string
  treatmentType: string | null
  status: string
  dateSent: Date
  dateRequired: string | null
  statusUpdatedAt: Date
  isUrgent: boolean
  isRedo: boolean
  isRepair: boolean
}

const day = (value: Date) => value.toISOString().slice(0, 10)

export function toAssistantOrder(row: AssistantOrderRow) {
  return {
    order_no: row.orderNo,
    treatment_type: row.treatmentType ?? null,
    status: ORDER_STATUS_LABELS[row.status] ?? row.status,
    submitted_on: day(row.dateSent),
    required_by: row.dateRequired,
    status_changed_on: day(row.statusUpdatedAt),
    urgent: row.isUrgent,
    redo: row.isRedo,
    repair: row.isRepair,
  }
}

export type ToolCall = { id: string; name: string; input: unknown }
export type ToolResult = { type: 'tool_result'; tool_use_id: string; content: string; is_error?: boolean }

function clampLimit(value: unknown): number {
  const n = typeof value === 'number' && Number.isInteger(value) ? value : 10
  return Math.min(20, Math.max(1, n))
}

/** Runs one tool call on the orders of `ownerId` only (the doctor, or the doctor a clinic staff member works for). */
export async function runOrderTool(call: ToolCall, ownerId: number): Promise<ToolResult> {
  const input = call.input && typeof call.input === 'object' ? (call.input as Record<string, unknown>) : {}
  const scope = doctorOrderScope([ownerId])
  const db = getDb()
  const result = (content: unknown, isError = false): ToolResult => ({
    type: 'tool_result',
    tool_use_id: call.id,
    content: JSON.stringify(content),
    ...(isError ? { is_error: true } : {}),
  })

  if (call.name === 'list_my_orders') {
    const status = typeof input.status === 'string' ? input.status : undefined
    const statusFilter =
      status === 'open'
        ? notInArray(orders.status, ORDER_TERMINAL_STATUSES)
        : status && ORDER_STATUS_VALUES.has(status)
          ? eq(orders.status, status)
          : undefined
    const rows = await db
      .select(ASSISTANT_ORDER_COLUMNS)
      .from(orders)
      .where(statusFilter ? and(scope, statusFilter) : scope)
      .orderBy(desc(orders.dateSent))
      .limit(clampLimit(input.limit))
    return result({ orders: rows.map(toAssistantOrder) })
  }

  if (call.name === 'get_order') {
    const orderNo = typeof input.order_no === 'string' ? input.order_no.trim() : ''
    if (!orderNo) return result({ error: 'order_no is required' }, true)
    const [row] = await db.select(ASSISTANT_ORDER_COLUMNS).from(orders).where(and(scope, eq(orders.orderNo, orderNo))).limit(1)
    return result(row ? { order: toAssistantOrder(row) } : { error: 'No order with that number on this account.' }, !row)
  }

  return result({ error: `Unknown tool ${call.name}` }, true)
}
