import { z } from 'zod'
import { isSalesRole } from '@/lib/admin/roles'
import { addDaysToDate } from './schedule'

/** Aligners are produced and delivered in batches of this many stages. */
export const STAGES_PER_BATCH = 10
/** The next batch should go into production this many days after the current batch was delivered. */
export const PRODUCTION_INTERVAL_DAYS = 80
/** Stored deliveredBatch value for the retainer; above every real batch so "later" compares naturally. */
export const RETAINER_BATCH = 1000
export const MAX_TOTAL_STAGES = 200
/** Production dates follow the lab's local calendar. */
export const PRODUCTION_TIMEZONE = 'Asia/Jakarta'

/** Only Superadmin and Sales (incl. Sales Directors) see the production tracker. */
export function canViewAlignerProduction(role: string) {
  return role === 'superadmin' || isSalesRole(role)
}

export function batchCount(totalStages: number | null | undefined) {
  return totalStages && totalStages > 0 ? Math.ceil(totalStages / STAGES_PER_BATCH) : 0
}

/** "1-10", "11-20", … with the last batch ending at the total (e.g. "21-25"); "Retainer" for the retainer. */
export function batchLabel(batch: number, totalStages: number | null | undefined) {
  if (batch === RETAINER_BATCH) return 'Retainer'
  const start = (batch - 1) * STAGES_PER_BATCH + 1
  const fullEnd = batch * STAGES_PER_BATCH
  const end = totalStages && totalStages >= start ? Math.min(fullEnd, totalStages) : fullEnd
  return `${start}-${end}`
}

/** Dropdown options: one per batch of 10 stages, then the retainer. Batch 1-10 is always offered. */
export function batchOptions(totalStages: number | null | undefined) {
  const count = Math.max(1, batchCount(totalStages))
  return [
    ...Array.from({ length: count }, (_, index) => ({ value: index + 1, label: batchLabel(index + 1, totalStages) })),
    { value: RETAINER_BATCH, label: 'Retainer' },
  ]
}

export function isValidBatch(batch: number, totalStages: number | null | undefined) {
  return batch === RETAINER_BATCH || (Number.isInteger(batch) && batch >= 1 && batch <= Math.max(1, batchCount(totalStages)))
}

/** True once the batch holding the last stage is delivered (e.g. 1-10 of a 10-stage case): nothing left to produce. */
export function isFinalBatchDelivered(deliveredBatch: number | null | undefined, totalStages: number | null | undefined) {
  const count = batchCount(totalStages)
  return Boolean(deliveredBatch && deliveredBatch !== RETAINER_BATCH && count > 0 && deliveredBatch >= count)
}

/**
 * Next production due date: the current batch's delivered date + 80 days. None once the retainer or the
 * final batch is delivered. An unknown total still gets a date, since more batches may follow.
 */
export function nextProductionDue(
  deliveredBatch: number | null | undefined,
  batchDeliveredOn: string | null | undefined,
  totalStages?: number | null,
) {
  if (!deliveredBatch || deliveredBatch === RETAINER_BATCH || !batchDeliveredOn) return null
  if (isFinalBatchDelivered(deliveredBatch, totalStages)) return null
  return addDaysToDate(batchDeliveredOn, PRODUCTION_INTERVAL_DAYS)
}

/** Due for a reminder: the due date has arrived and no reminder went out for this batch yet. */
export function isProductionReminderDue(
  row: { deliveredBatch: number | null; batchDeliveredOn: string | null; notifiedBatch: number | null; totalStages?: number | null },
  today: string,
) {
  const due = nextProductionDue(row.deliveredBatch, row.batchDeliveredOn, row.totalStages)
  return due !== null && due <= today && row.notifiedBatch !== row.deliveredBatch
}

/** Moving the dropdown to a different batch records that batch as delivered today. */
export function applyBatchChange(
  current: { deliveredBatch: number | null; batchDeliveredOn: string | null },
  nextBatch: number,
  today: string,
) {
  if (current.deliveredBatch === nextBatch) return { deliveredBatch: nextBatch, batchDeliveredOn: current.batchDeliveredOn }
  return { deliveredBatch: nextBatch, batchDeliveredOn: today }
}

/** Statuses a case can be in before its first stages reach the doctor; only these move to Delivered on their own. */
export const PRE_DELIVERY_PROGRESS = ['Approved', 'In Production', 'Produced', 'Shipped'] as const
export const DELIVERED_PROGRESS = 'Delivered'

type DeliveryState = { deliveredBatch: number | null; batchDeliveredOn: string | null }

/** Delivered needs a date: orders older than the tracker were pre-filled with batch 1-10 and no date. */
function hasDelivery(state: DeliveryState | null | undefined) {
  return Boolean(state?.deliveredBatch && state.batchDeliveredOn)
}

/**
 * The first delivery (Not delivered → 1-10, straight to a later batch for older cases, or the date filled in on a
 * pre-filled 1-10) moves the order to Delivered. Later batches, date corrections, clearing the delivery, and cases
 * already past Shipped (Completed, Suspended …) leave the status alone. Returns the new status, or null when it stays.
 */
export function progressAfterDelivery(previous: DeliveryState | null | undefined, next: DeliveryState, currentProgress: string) {
  if (hasDelivery(previous) || !hasDelivery(next)) return null
  return (PRE_DELIVERY_PROGRESS as readonly string[]).includes(currentProgress) ? DELIVERED_PROGRESS : null
}

/** Total stages from an imported spreadsheet value ("24", "24 steps"); null when it is not a usable number. */
export function parseTotalStages(value: string | number | null | undefined) {
  if (value === null || value === undefined) return null
  const parsed = typeof value === 'number' ? value : Number.parseInt(String(value).trim(), 10)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= MAX_TOTAL_STAGES ? parsed : null
}

/** Longest note sales can keep on a production row. */
export const MAX_PRODUCTION_NOTE_LENGTH = 2000

const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((value) => !Number.isNaN(Date.parse(`${value}T00:00:00Z`)), 'Invalid date')

export const updateAlignerProductionSchema = z.union([
  z.object({ totalStages: z.number().int().min(1).max(MAX_TOTAL_STAGES).nullable() }),
  z.object({ deliveredBatch: z.number().int().min(1).nullable() }),
  z.object({ batchDeliveredOn: dateValue.nullable() }),
  z.object({ note: z.string().max(MAX_PRODUCTION_NOTE_LENGTH).nullable() }),
])
