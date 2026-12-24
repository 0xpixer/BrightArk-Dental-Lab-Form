import { z } from 'zod'
import { crmWeekStart, isCrmWeekStart } from './weeks'
import { composeFullName, NAME_PREFIXES, splitFullName } from '@/lib/personName'

// Client-safe CRM rules (no database imports), shared by the API and the CRM table.

export const CRM_ROLES = ['superadmin', 'sales_director', 'sales'] as const
export const CRM_STATUSES = ['lead', 'contacted', 'trial', 'active', 'inactive'] as const
export const CRM_STATUS_LABELS: Record<CrmStatus, string> = {
  lead: 'Lead', contacted: 'Contacted', trial: 'Trial', active: 'Active', inactive: 'Inactive',
}
export const CRM_STATUS_STYLES: Record<CrmStatus, string> = {
  lead: 'border-sky-200 bg-sky-100 text-sky-800',
  contacted: 'border-violet-200 bg-violet-100 text-violet-800',
  trial: 'border-amber-200 bg-amber-100 text-amber-800',
  active: 'border-green-200 bg-green-100 text-green-800',
  inactive: 'border-neutral-200 bg-neutral-100 text-neutral-500',
}
export const CRM_SOURCES = ['registered', 'sales'] as const
export const CRM_ACTIVITY_KINDS = ['note', 'call', 'email', 'meeting', 'visit'] as const
export const CRM_WEEKLY_FILTERS = ['written', 'missing'] as const

export type CrmStatus = (typeof CRM_STATUSES)[number]
export type CrmSource = (typeof CRM_SOURCES)[number]
export type CrmActivityKind = (typeof CRM_ACTIVITY_KINDS)[number]

/** Only Superadmin, Sales Directors and Sales see the CRM. Lab Admin does not. */
export function canViewCrm(role: string) {
  return (CRM_ROLES as readonly string[]).includes(role)
}

export interface CrmAccess {
  userId: number
  role: string
  /** Superadmin sees every record. */
  all: boolean
  /** Sales accounts whose records are in scope: the user plus, for a director, their reps. */
  salesIds: number[]
}

/** Builds the viewer's scope from their role and their getSalesScopeIds() result. */
export function buildCrmAccess(userId: number, role: string, salesScopeIds: number[]): CrmAccess | null {
  if (!canViewCrm(role)) return null
  if (role === 'superadmin') return { userId, role, all: true, salesIds: [] }
  // A plain Sales account never inherits other reps, whatever the assignment table says.
  const salesIds = role === 'sales_director' ? [...new Set([userId, ...salesScopeIds])] : [userId]
  return { userId, role, all: false, salesIds: salesIds.filter((id) => Number.isSafeInteger(id) && id > 0) }
}

export function canAccessCrmOwner(access: CrmAccess, salesId: number) {
  return access.all || access.salesIds.includes(salesId)
}

/** Directors and Superadmin can pick or change a record's sales rep; a Sales rep owns its own records. */
export function canChooseCrmOwner(access: CrmAccess) {
  return access.all || access.role === 'sales_director'
}

export const CRM_ACCOUNT_TYPES = ['Regular', 'Member', 'VIP', 'OEM', 'Distributor'] as const
export type CrmAccountType = (typeof CRM_ACCOUNT_TYPES)[number]
export const CRM_ACCOUNT_TYPE_STYLES: Record<CrmAccountType, string> = {
  Regular: 'border-neutral-200 bg-neutral-100 text-neutral-600',
  Member: 'border-orange-200 bg-orange-50 text-orange-800',
  VIP: 'border-amber-300 bg-amber-100 text-amber-900',
  OEM: 'border-indigo-200 bg-indigo-50 text-indigo-800',
  Distributor: 'border-teal-200 bg-teal-50 text-teal-800',
}
/** Every tag except Regular is a contracted relationship with a contract on file. */
export function crmNeedsContract(accountType: string | null | undefined) {
  return accountType === 'Member' || accountType === 'VIP' || accountType === 'OEM' || accountType === 'Distributor'
}
/** Discount that comes with the Tag (percent off). OEM / Distributor terms are set per contract, so none here. */
export const CRM_TAG_DISCOUNTS: Partial<Record<CrmAccountType, number>> = { Regular: 0, Member: 30, VIP: 40 }
export function crmTagDiscount(accountType: string | null | undefined): number | null {
  return accountType && accountType in CRM_TAG_DISCOUNTS ? CRM_TAG_DISCOUNTS[accountType as CrmAccountType]! : null
}

export const CRM_SPECIALTIES = [
  'Orthodontics', 'General Practice (GP)', 'Prosthodontics', 'Endodontics', 'Periodontics',
  'Pediatric Dentistry', 'Oral & Maxillofacial Surgery', 'Implantology', 'Cosmetic Dentistry', 'Other',
] as const

export const CRM_NAME_FIELDS = ['namePrefix', 'firstName', 'lastName'] as const
export const CRM_TEXT_FIELDS = ['fullName', ...CRM_NAME_FIELDS, 'email', 'phone', 'clinicName', 'country', 'city', 'address', 'notes'] as const
export const CRM_FIELDS = [...CRM_TEXT_FIELDS, 'specialty', 'accountType', 'status', 'isBig', 'tags', 'salesId', 'avatarUrl', 'contractUrl', 'contractFileName'] as const
export type CrmField = (typeof CRM_FIELDS)[number]

/** Account-owned fields: shown from the doctor's account and locked in the CRM. */
export const CRM_MIRRORED_FIELDS = ['fullName', 'namePrefix', 'firstName', 'lastName', 'email', 'clinicName', 'address'] as const
/** Safe contact fields: editing them in the CRM also updates the doctor's account. */
export const CRM_WRITE_THROUGH_FIELDS = ['phone', 'country', 'city'] as const

export interface CrmFieldAccess {
  /** Fields that cannot be edited on this record. */
  locked: CrmField[]
  /** Fields whose edits are also written to the linked doctor account. */
  writeThrough: CrmField[]
}

/**
 * Sync policy for a record.
 * - Linked to an account the owner is currently assigned to: name, email, clinic and address are
 *   read-only mirrors of the account (the doctor's profile owns them); phone, country and city are
 *   two-way (saved to both); CRM fields (status, BIG, notes, tags, specialty) are CRM-only.
 *   The sales rep is locked too: it follows the assignment managed in Accounts.
 * - Linked but not (or no longer) assigned: the CRM keeps its own copy; only the email is locked
 *   because it is the link key.
 * - Not linked: every field is the CRM's own and editable.
 */
export function crmFieldAccess(row: { doctorAccountId: number | null; assigned: boolean }): CrmFieldAccess {
  if (!row.doctorAccountId) return { locked: [], writeThrough: [] }
  if (!row.assigned) return { locked: ['email'], writeThrough: [] }
  // The owner of an assigned doctor changes through the sales↔doctor assignment (Accounts).
  return { locked: [...CRM_MIRRORED_FIELDS, 'salesId'], writeThrough: [...CRM_WRITE_THROUGH_FIELDS] }
}

export function normalizeCrmEmail(value: string | null | undefined) {
  const email = (value ?? '').trim().toLowerCase()
  return email || null
}

const optionalText = (max: number) => z.union([z.string(), z.null()]).optional()
  .transform((value) => (typeof value === 'string' ? value.trim() : value) || null)
  .refine((value) => value === null || value.length <= max, `Must be ${max} characters or fewer`)

const optionalEmail = z.union([z.string(), z.null()]).optional().transform((value, context) => {
  const email = normalizeCrmEmail(value)
  if (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Enter a valid email' })
    return z.NEVER
  }
  return email
})

/** Doctor photos must be our own Vercel Blob uploads under crm-avatars/. */
export function isAllowedCrmAvatarUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.blob.vercel-storage.com') && url.pathname.startsWith('/crm-avatars/')
  } catch {
    return false
  }
}

const avatarUrl = z.union([z.string(), z.null()]).optional().transform((value, context) => {
  const url = (value ?? '').trim()
  if (!url) return null
  if (url.length > 2000 || !isAllowedCrmAvatarUrl(url)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Upload the photo again' })
    return z.NEVER
  }
  return url
})

/** Contracts must be our own Vercel Blob uploads under crm-contracts/. */
export function isAllowedCrmContractUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.blob.vercel-storage.com') && url.pathname.startsWith('/crm-contracts/')
  } catch {
    return false
  }
}

const contractUrl = z.union([z.string(), z.null()]).optional().transform((value, context) => {
  const url = (value ?? '').trim()
  if (!url) return null
  if (url.length > 2000 || !isAllowedCrmContractUrl(url)) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Upload the contract again' })
    return z.NEVER
  }
  return url
})

/** Optional choice from a fixed list; '' or null clears it. */
const optionalChoice = <T extends readonly [string, ...string[]]>(values: T, message: string) =>
  z.union([z.string(), z.null()]).optional().transform((value, context): T[number] | null => {
    const text = (value ?? '').trim()
    if (!text) return null
    if (!(values as readonly string[]).includes(text)) {
      context.addIssue({ code: z.ZodIssueCode.custom, message })
      return z.NEVER
    }
    return text as T[number]
  })

const tags = z.union([z.array(z.string()), z.string(), z.null()]).optional().transform((value) => {
  const list = Array.isArray(value) ? value : (value ?? '').split(',')
  return [...new Set(list.map((tag) => tag.trim()).filter(Boolean).map((tag) => tag.slice(0, 40)))].slice(0, 20)
})

export const crmFieldSchemas = {
  fullName: z.string().trim().min(1, 'Name is required').max(200),
  namePrefix: optionalChoice(NAME_PREFIXES, 'Choose a title from the list'),
  firstName: optionalText(100),
  lastName: z.string().trim().min(1, 'Last name is required').max(100),
  email: optionalEmail,
  phone: optionalText(60),
  clinicName: optionalText(200),
  country: optionalText(100),
  city: optionalText(120),
  address: optionalText(500),
  specialty: optionalChoice(CRM_SPECIALTIES, 'Choose a specialty from the list'),
  accountType: optionalChoice(CRM_ACCOUNT_TYPES, 'Choose Regular, Member, VIP, OEM or Distributor'),
  notes: optionalText(5000),
  status: z.enum(CRM_STATUSES),
  isBig: z.boolean(),
  tags,
  salesId: z.coerce.number().int().positive(),
  avatarUrl,
  contractUrl,
  contractFileName: optionalText(300),
} satisfies Record<CrmField, z.ZodTypeAny>

/** New records: give the name as prefix / first / last (a legacy single fullName is split). */
export const crmCreateSchema = z.object({
  ...crmFieldSchemas,
  fullName: crmFieldSchemas.fullName.optional(),
  lastName: crmFieldSchemas.lastName.optional(),
  status: crmFieldSchemas.status.default('lead'),
  isBig: crmFieldSchemas.isBig.default(false),
  salesId: crmFieldSchemas.salesId.optional(),
}).transform((input, context) => {
  const legacy = !input.lastName && input.fullName ? splitFullName(input.fullName) : null
  const name = {
    namePrefix: legacy ? legacy.namePrefix : input.namePrefix ?? 'Dr',
    firstName: legacy ? legacy.firstName : input.firstName ?? null,
    lastName: legacy ? legacy.lastName : input.lastName ?? '',
  }
  if (!name.lastName) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Last name is required' })
    return z.NEVER
  }
  if (!input.email) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['email'], message: 'Email is required' })
    return z.NEVER
  }
  return { ...input, ...name, fullName: composeFullName(name) }
})

/**
 * Applies a patch's name parts to the current ones and recomposes the display name. Returns only the
 * name columns to write (empty when the patch has no name change). A bare fullName is split.
 */
export function crmNameUpdate(patch: { fullName?: string; namePrefix?: string | null; firstName?: string | null; lastName?: string }, current: { namePrefix: string | null; firstName: string | null; lastName: string | null; fullName: string | null }) {
  const touched = patch.namePrefix !== undefined || patch.firstName !== undefined || patch.lastName !== undefined
  if (!touched && patch.fullName === undefined) return {}
  const base = current.lastName ? current : { ...current, ...splitFullName(current.fullName) }
  const next = touched
    ? { namePrefix: patch.namePrefix !== undefined ? patch.namePrefix : base.namePrefix, firstName: patch.firstName !== undefined ? patch.firstName : base.firstName, lastName: patch.lastName ?? base.lastName ?? '' }
    : splitFullName(patch.fullName, base.namePrefix ?? 'Dr')
  return { ...next, fullName: composeFullName(next) }
}

export const crmPatchSchema = z.object(crmFieldSchemas).partial().strict()
export type CrmPatch = z.infer<typeof crmPatchSchema>

export const crmActivitySchema = z.object({
  kind: z.enum(CRM_ACTIVITY_KINDS).default('note'),
  body: z.string().trim().min(1, 'Write something first').max(5000),
})

/** Fields a patch tries to change that this record does not allow. */
export function lockedFieldsInPatch(patch: Record<string, unknown>, access: CrmFieldAccess) {
  return Object.keys(patch).filter((field) => access.locked.includes(field as CrmField))
}

export interface MoneyTotal { currency: string; amount: number }

/** Sums amounts per currency, largest first. Rows without an amount are skipped. */
export function sumByCurrency(rows: { currency: string | null; amount: number | null }[]): MoneyTotal[] {
  const totals = new Map<string, number>()
  for (const row of rows) {
    if (row.amount === null || !Number.isFinite(row.amount)) continue
    const currency = row.currency || '—'
    totals.set(currency, Math.round(((totals.get(currency) ?? 0) + row.amount) * 100) / 100)
  }
  return [...totals].map(([currency, amount]) => ({ currency, amount })).sort((a, b) => b.amount - a.amount)
}

/** A weekly update: one note per doctor per week, filed under the week's Monday. */
export const crmWeeklySchema = z.object({
  weekStart: z.string().refine(isCrmWeekStart, 'Choose a valid week')
    .refine((week) => !isCrmWeekStart(week) || week <= crmWeekStart(), 'That week has not started yet'),
  body: z.string().trim().min(1, 'Write the update first').max(5000),
})

export const crmReorderSchema = z.object({
  id: z.number().int().positive(),
  anchorId: z.number().int().positive(),
  place: z.enum(['before', 'after']),
}).refine((value) => value.id !== value.anchorId, 'Nothing to move')

const CHANGE_LABELS: Partial<Record<CrmField, string>> = {
  email: 'Email', phone: 'Phone', clinicName: 'Clinic', country: 'Country', city: 'City', address: 'Address',
  specialty: 'Specialty', notes: 'Notes', tags: 'Labels', avatarUrl: 'Photo', contractUrl: 'Contract',
}

type ChangeRecord = { fullName: string | null; status: string; accountType: string | null; isBig: boolean; ownerName: string }

/** Log lines for the activity history: what an edit changed, so weekly reviews can see the progress. */
export function crmChangeLines(before: ChangeRecord & Record<string, unknown>, after: ChangeRecord, patch: CrmPatch) {
  const lines: string[] = []
  if (before.status !== after.status) lines.push(`Status: ${CRM_STATUS_LABELS[before.status as CrmStatus] ?? before.status} → ${CRM_STATUS_LABELS[after.status as CrmStatus] ?? after.status}`)
  if (before.accountType !== after.accountType) lines.push(`Tag: ${before.accountType ?? 'none'} → ${after.accountType ?? 'none'}`)
  if (before.isBig !== after.isBig) lines.push(after.isBig ? 'Marked as BIG' : 'BIG removed')
  if (before.ownerName !== after.ownerName) lines.push(`Sales rep: ${before.ownerName} → ${after.ownerName}`)
  if (before.fullName !== after.fullName) lines.push(`Name: ${before.fullName ?? ''} → ${after.fullName ?? ''}`)
  for (const [field, label] of Object.entries(CHANGE_LABELS)) {
    const value = patch[field as CrmField]
    if (value !== undefined && JSON.stringify(value) !== JSON.stringify(before[field] ?? null)) lines.push(`${label} ${value === null || value === '' ? 'removed' : 'updated'}`)
  }
  return lines
}

export interface CrmPayment { state: 'none' | 'not_invoiced' | 'paid' | 'unpaid'; unpaidCount: number; overdueCount: number }

/** Payment state of a doctor from their Finance records. */
export function crmPaymentState(records: { paymentStatus: string; overdue: boolean }[]): CrmPayment {
  const unpaid = records.filter((record) => record.paymentStatus === 'Unpaid')
  const state = unpaid.length ? 'unpaid' : records.some((record) => record.paymentStatus === 'Paid') ? 'paid' : records.length ? 'not_invoiced' : 'none'
  return { state, unpaidCount: unpaid.length, overdueCount: unpaid.filter((record) => record.overdue).length }
}
