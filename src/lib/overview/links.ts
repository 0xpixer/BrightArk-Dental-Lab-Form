import { categoryLabel } from '@/lib/idesign/orders'
import { parseDateParam } from './period'

// URL filters shared by the overview's links and the lists they open, so a tile's number and the
// list behind it always use the same rules. Client-safe.

/** Overview scope filters that every list understands. */
export interface ScopeFilters { country?: string; salesId?: string; doctorId?: string; category?: string }

export interface CaseListFilters extends ScopeFilters {
  progress?: string
  /** Excludes Completed and Canceled. */
  open?: boolean
  /** Excludes Entering Info (cases still being filled in). */
  submitted?: boolean
  /** Has an approved treatment plan (at any time). */
  approved?: boolean
  /** Its finance row is Paid (at any time). */
  paid?: boolean
  createdFrom?: string
  createdTo?: string
  approvedFrom?: string
  approvedTo?: string
}

export interface FinanceListFilters extends ScopeFilters {
  tab?: string
  status?: string
  overdue?: boolean
  /** Paid or Unpaid, i.e. an invoice was issued. */
  invoiced?: boolean
  invoiceFrom?: string
  invoiceTo?: string
  paidFrom?: string
  paidTo?: string
}

export interface LabListFilters extends Omit<ScopeFilters, 'category'> {
  /** One or more order statuses (or "overdue"). */
  status?: string | string[]
  createdFrom?: string
  createdTo?: string
}

const CASE_KEYS = ['progress', 'open', 'submitted', 'approved', 'paid', 'createdFrom', 'createdTo', 'approvedFrom', 'approvedTo', 'country', 'salesId', 'doctorId', 'category'] as const
const FINANCE_KEYS = ['tab', 'status', 'overdue', 'invoiced', 'invoiceFrom', 'invoiceTo', 'paidFrom', 'paidTo', 'country', 'salesId', 'doctorId', 'category'] as const
const LAB_KEYS = ['status', 'createdFrom', 'createdTo', 'country', 'salesId', 'doctorId'] as const

function build(base: string, keys: readonly string[], filters: object) {
  const params = new URLSearchParams()
  const values = filters as Record<string, string | string[] | boolean | undefined>
  for (const key of keys) {
    const value = values[key]
    if (Array.isArray(value)) value.forEach((item) => params.append(key, item))
    else if (value === true) params.set(key, '1')
    else if (typeof value === 'string' && value) params.set(key, value)
  }
  // Overview is the Finance page's default tab and needs no parameter.
  if (params.get('tab') === 'overview') params.delete('tab')
  const query = params.toString()
  return query ? `${base}?${query}` : base
}

export const caseListHref = (base: string, filters: CaseListFilters) => build(base, CASE_KEYS, filters)
export const financeListHref = (base: string, filters: FinanceListFilters) => build(base, FINANCE_KEYS, filters)
export const labListHref = (base: string, filters: LabListFilters) => build(base, LAB_KEYS, filters)

/** Sales filter value for records without a sales account. */
export const NO_SALES = 'none'

const id = (value: string | null) => {
  const number = Number(value)
  return Number.isSafeInteger(number) && number > 0 ? String(number) : undefined
}
const text = (value: string | null) => value?.trim().slice(0, 100) || undefined

function scope(params: URLSearchParams): ScopeFilters {
  return { country: text(params.get('country')), salesId: params.get('salesId') === NO_SALES ? NO_SALES : id(params.get('salesId')), doctorId: id(params.get('doctorId')), category: text(params.get('category')) }
}

const date = (params: URLSearchParams, key: string) => parseDateParam(params.get(key)) ?? undefined

export function parseCaseListFilters(params: URLSearchParams): CaseListFilters {
  return {
    ...scope(params),
    progress: text(params.get('progress')),
    open: params.get('open') === '1',
    submitted: params.get('submitted') === '1',
    approved: params.get('approved') === '1',
    paid: params.get('paid') === '1',
    createdFrom: date(params, 'createdFrom'),
    createdTo: date(params, 'createdTo'),
    approvedFrom: date(params, 'approvedFrom'),
    approvedTo: date(params, 'approvedTo'),
  }
}

export function parseFinanceListFilters(params: URLSearchParams): FinanceListFilters {
  return {
    ...scope(params),
    status: text(params.get('status')),
    overdue: params.get('overdue') === '1',
    invoiced: params.get('invoiced') === '1',
    invoiceFrom: date(params, 'invoiceFrom'),
    invoiceTo: date(params, 'invoiceTo'),
    paidFrom: date(params, 'paidFrom'),
    paidTo: date(params, 'paidTo'),
  }
}

export function parseLabListFilters(params: URLSearchParams): Omit<LabListFilters, 'status'> {
  const { category: _category, ...rest } = scope(params)
  return { ...rest, createdFrom: date(params, 'createdFrom'), createdTo: date(params, 'createdTo') }
}

function range(from: string | undefined, to: string | undefined) {
  const day = (value: string) => new Date(`${value}T00:00:00Z`).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  if (from && to) return from === to ? day(from) : `${day(from)} – ${day(to)}`
  if (from) return `from ${day(from)}`
  return to ? `up to ${day(to)}` : ''
}

/** Human chips for the filters a list was opened with ("Created 1 Nov – 30 Nov 2026", "Open cases"). */
export function describeListFilters(filters: CaseListFilters & FinanceListFilters & Omit<LabListFilters, 'status'>, names: { doctor?: string | null; sales?: string | null } = {}) {
  const chips: string[] = []
  if (filters.open) chips.push('Open cases')
  if (filters.submitted) chips.push('Submitted')
  if (filters.approved) chips.push('Plan approved')
  if (filters.paid) chips.push('Paid')
  if (filters.createdFrom || filters.createdTo) chips.push(`Created ${range(filters.createdFrom, filters.createdTo)}`)
  if (filters.approvedFrom || filters.approvedTo) chips.push(`Approved ${range(filters.approvedFrom, filters.approvedTo)}`)
  if (filters.invoiced) chips.push('Invoiced')
  if (filters.invoiceFrom || filters.invoiceTo) chips.push(`Invoice date ${range(filters.invoiceFrom, filters.invoiceTo)}`)
  if (filters.paidFrom || filters.paidTo) chips.push(`Paid ${range(filters.paidFrom, filters.paidTo)}`)
  if (filters.country) chips.push(`Country: ${filters.country}`)
  if (filters.salesId) chips.push(filters.salesId === NO_SALES ? 'No sales' : `Sales: ${names.sales ?? `#${filters.salesId}`}`)
  if (filters.doctorId) chips.push(`Doctor: ${names.doctor ?? `#${filters.doctorId}`}`)
  if (filters.category) chips.push(`Category: ${categoryLabel(filters.category)}`)
  return chips
}

/** Every filter key a list may carry; used to clear them from the URL. */
export const LIST_FILTER_KEYS = [...new Set<string>([...CASE_KEYS, ...FINANCE_KEYS, ...LAB_KEYS])].filter((key) => key !== 'tab')
