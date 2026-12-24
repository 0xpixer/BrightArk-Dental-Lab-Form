'use client'

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Lock, LockKeyhole, RefreshCw, RefreshCcw } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { CityInput, CountrySelect } from '@/components/ui/LocationInputs'
import { DEFAULT_NAME_PREFIX, NAME_PREFIXES, splitFullName } from '@/lib/personName'
import { CRM_ACCOUNT_TYPE_STYLES, CRM_ACCOUNT_TYPES, CRM_SPECIALTIES, CRM_STATUS_LABELS, CRM_STATUS_STYLES, type CrmAccountType, type CrmStatus } from '@/lib/crm/crm'
import {
  CRM_FIELD_INPUT_CLASS, formatCrmDate, formatMoney,
  type CrmFieldDef, type CrmOwnerOption, type CrmRow, type CrmStats, type CrmValue,
} from './crmTypes'

/** Base URL of the CRM API (overridable for previews). */
export const CrmApiBase = createContext('/api/crm/doctors')

export function StatusBadge({ status }: { status: string }) {
  const style = CRM_STATUS_STYLES[status as CrmStatus] ?? 'border-border bg-bg text-text-muted'
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${style}`}>{CRM_STATUS_LABELS[status as CrmStatus] ?? status}</span>
}

export function AccountTypeBadge({ type }: { type: string }) {
  const style = CRM_ACCOUNT_TYPE_STYLES[type as CrmAccountType] ?? 'border-border bg-bg text-text-muted'
  return <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${style}`}>{type}</span>
}

/** Fixed-list select that still shows a legacy free-text value already stored on the record. */
function ChoiceSelect({ value, options, onPick, className, label, autoFocus, onKeyDown, onBlur }: {
  value: string; options: readonly string[]; onPick: (value: string) => void; className: string; label: string
  autoFocus?: boolean; onKeyDown?: React.KeyboardEventHandler<HTMLSelectElement>; onBlur?: () => void
}) {
  return (
    <select autoFocus={autoFocus} aria-label={label} value={value} onChange={(event) => onPick(event.target.value)} onKeyDown={onKeyDown} onBlur={onBlur} className={className}>
      <option value="">—</option>
      {value && !options.includes(value) && <option value={value}>{value}</option>}
      {options.map((option) => <option key={option} value={option}>{option}</option>)}
    </select>
  )
}

export function AccountTypeSelect(props: { value: string; onPick: (value: string) => void; className: string }) {
  return <ChoiceSelect {...props} options={CRM_ACCOUNT_TYPES} label="Tag" />
}

export function SpecialtySelect(props: { value: string; onPick: (value: string) => void; className: string }) {
  return <ChoiceSelect {...props} options={CRM_SPECIALTIES} label="Specialty" />
}

export function BigBadge() {
  return <span className="inline-flex whitespace-nowrap rounded-full border border-red-300 bg-red-600 px-2.5 py-0.5 text-xs font-bold text-white">BIG</span>
}

/** Marks a BIG customer: the row turns light red. Kept apart from the Tag so Member / VIP terms stay. */
export function BigToggle({ checked, onChange }: { checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className={`flex h-11 cursor-pointer items-center gap-2 rounded-card border px-3 text-sm md:h-10 ${checked ? 'border-red-300 bg-red-50 font-semibold text-red-800' : 'border-border bg-surface text-text hover:bg-bg'}`}>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-red-600" />BIG
    </label>
  )
}

/** The Tag plus the BIG mark. */
export function TagBadges({ row }: { row: Pick<CrmRow, 'accountType' | 'isBig'> }) {
  if (!row.accountType && !row.isBig) return <span className="text-text-muted">—</span>
  return <span className="flex flex-wrap items-center gap-1">{row.isBig && <BigBadge />}{row.accountType && <AccountTypeBadge type={row.accountType} />}</span>
}

export function TagChips({ tags }: { tags: string[] }) {
  if (!tags.length) return <span className="text-text-muted">—</span>
  return <span className="flex flex-wrap gap-1">{tags.map((tag) => <span key={tag} className="rounded bg-bg px-1.5 py-0.5 text-[11px] font-medium text-text">{tag}</span>)}</span>
}

export function OrdersSummary({ row }: { row: CrmRow }) {
  if (!row.doctorAccountId) return <span className="text-xs text-text-muted" title="Orders appear once a doctor registers with this email">After registration</span>
  if (!row.stats) return <span className="text-xs text-text-muted">Not assigned to this rep</span>
  const stats: CrmStats = row.stats
  if (stats.totalOrders === 0) return <span className="text-xs text-text-muted">No orders yet</span>
  return (
    <div className="space-y-0.5 text-xs">
      <p className="whitespace-nowrap text-text"><span className="text-sm font-semibold">{stats.totalOrders}</span> {stats.totalOrders === 1 ? 'order' : 'orders'}{stats.activeCases > 0 && <span className="text-text-muted"> · {stats.activeCases} active</span>}</p>
      {stats.lastOrderDate && <p className="whitespace-nowrap text-text-muted">Last {formatCrmDate(stats.lastOrderDate)}</p>}
    </div>
  )
}

/** How many of the doctor's Finance records are unpaid, with the amount owed. */
export function PaymentSummary({ row }: { row: CrmRow }) {
  const payment = row.stats?.payment
  if (!row.stats || !payment || payment.state === 'none') return <span className="text-xs text-text-muted">—</span>
  if (payment.state === 'paid') return <span className="whitespace-nowrap text-xs font-medium text-green-700">All paid</span>
  if (payment.state === 'not_invoiced') return <span className="whitespace-nowrap text-xs text-text-muted">No invoice</span>
  return (
    <div className="space-y-0.5 text-xs">
      <p className="whitespace-nowrap font-semibold text-amber-700"><span className="text-sm">{payment.unpaidCount}</span> unpaid{payment.overdueCount > 0 && <span className="text-red-700"> · {payment.overdueCount} overdue</span>}</p>
      {row.stats.unpaid.map((total) => <p key={total.currency} className="whitespace-nowrap text-text-muted">{formatMoney(total)}</p>)}
    </div>
  )
}

export function AccountBadge({ row }: { row: Pick<CrmRow, 'doctorAccountId'> }) {
  return row.doctorAccountId
    ? <span className="inline-flex whitespace-nowrap rounded-full border border-green-200 bg-green-50 px-2 py-0.5 text-[11px] font-medium text-green-800">Registered</span>
    : <span className="inline-flex whitespace-nowrap rounded-full border border-border bg-bg px-2 py-0.5 text-[11px] font-medium text-text-muted" title="Links automatically when a doctor registers with this email">Unregistered</span>
}

export interface EmailCheck {
  inScope: { id: number; ownerName: string; fullName: string; sameOwner: boolean }[]
  otherCount: number
  registered: { name: string | null } | null
}

/** Debounced duplicate-email lookup for the CRM. */
export function useEmailCheck(email: string, salesId: number | null, excludeId: number | null, enabled = true) {
  const [result, setResult] = useState<EmailCheck | null>(null)
  const apiBase = useContext(CrmApiBase)
  useEffect(() => {
    const value = email.trim()
    if (!enabled || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) { setResult(null); return }
    const controller = new AbortController()
    const timer = setTimeout(() => {
      const params = new URLSearchParams({ email: value })
      if (salesId) params.set('salesId', String(salesId))
      if (excludeId) params.set('excludeId', String(excludeId))
      fetch(`${apiBase}/check-email?${params}`, { signal: controller.signal })
        .then((response) => response.ok ? response.json() : null)
        .then((payload) => setResult(payload))
        .catch(() => undefined)
    }, 350)
    return () => { clearTimeout(timer); controller.abort() }
  }, [apiBase, email, salesId, excludeId, enabled])
  return result
}

export function emailHints(check: EmailCheck | null): { tone: 'error' | 'warn' | 'info'; text: string }[] {
  if (!check) return []
  const hints: { tone: 'error' | 'warn' | 'info'; text: string }[] = []
  const same = check.inScope.find((match) => match.sameOwner)
  if (same) hints.push({ tone: 'error', text: `Already in this rep’s CRM as ${same.fullName}` })
  const others = check.inScope.filter((match) => !match.sameOwner)
  if (others.length) hints.push({ tone: 'warn', text: `Also tracked by ${[...new Set(others.map((match) => match.ownerName))].join(', ')}` })
  if (check.otherCount > 0) hints.push({ tone: 'warn', text: `Also tracked by ${check.otherCount} other sales ${check.otherCount === 1 ? 'rep' : 'reps'}` })
  if (check.registered) hints.push({ tone: 'info', text: `Registered doctor${check.registered.name ? ` (${check.registered.name})` : ''} — links to their account automatically` })
  return hints
}

export function EmailHints({ check }: { check: EmailCheck | null }) {
  const hints = emailHints(check)
  if (!hints.length) return null
  return <div className="space-y-0.5">{hints.map((hint) => <p key={hint.text} role={hint.tone === 'error' ? 'alert' : 'status'} className={`text-[11px] leading-snug ${hint.tone === 'error' ? 'text-red-700' : hint.tone === 'warn' ? 'text-amber-700' : 'text-text-muted'}`}>{hint.text}</p>)}</div>
}

function displayValue(def: CrmFieldDef, row: CrmRow, owners: CrmOwnerOption[]): ReactNode {
  const value = row[def.key as keyof CrmRow]
  switch (def.kind) {
    case 'status': return <StatusBadge status={row.status} />
    case 'tags': return row.tags.length ? <TagChips tags={row.tags} /> : null
    case 'accountType': return row.accountType ? <AccountTypeBadge type={row.accountType} /> : null
    case 'owner': return owners.find((owner) => owner.id === row.salesId)?.name ?? row.ownerName
    default: return typeof value === 'string' && value ? value : null
  }
}

function nameParts(row: CrmRow) {
  const fallback = row.lastName ? null : splitFullName(row.fullName)
  return { namePrefix: (fallback ?? row).namePrefix ?? DEFAULT_NAME_PREFIX, lastName: (fallback ?? row).lastName ?? '', firstName: (fallback ?? row).firstName ?? '' }
}

function toDraft(def: CrmFieldDef, row: CrmRow) {
  if (def.kind === 'name') return JSON.stringify(nameParts(row))
  if (def.kind === 'tags') return row.tags.join(', ')
  if (def.kind === 'owner') return String(row.salesId)
  const value = row[def.key as keyof CrmRow]
  return typeof value === 'string' ? value : ''
}

function fromDraft(def: CrmFieldDef, draft: string): CrmValue {
  if (def.kind === 'name') {
    const parts = JSON.parse(draft) as { namePrefix: string; lastName: string; firstName: string }
    return { namePrefix: parts.namePrefix || DEFAULT_NAME_PREFIX, lastName: parts.lastName.trim(), firstName: parts.firstName.trim() || null }
  }
  if (def.kind === 'tags') return [...new Set(draft.split(',').map((tag) => tag.trim()).filter(Boolean))]
  if (def.kind === 'owner') return Number(draft)
  if (def.key === 'fullName') return draft.trim()
  return draft.trim() || null
}

/**
 * Click-to-edit value. Saves on Enter/blur (selects save on change), Esc cancels.
 * The parent applies the change optimistically and rolls back if the API rejects it.
 */
export function EditableValue({ def, row, owners, lock, writeThrough, onSave }: {
  def: CrmFieldDef
  row: CrmRow
  owners: CrmOwnerOption[]
  lock: string | null
  writeThrough: boolean
  onSave: (value: CrmValue) => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const committed = useRef(false)
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (editing) container.current?.querySelector<HTMLElement>('input, select, textarea')?.focus()
  }, [editing])
  const emailCheck = useEmailCheck(draft, row.salesId, row.id, editing && def.kind === 'email' && draft.trim().toLowerCase() !== (row.email ?? '').toLowerCase())
  const inputClass = CRM_FIELD_INPUT_CLASS

  function start() {
    if (lock) return
    committed.current = false
    setDraft(toDraft(def, row))
    setEditing(true)
  }
  function commit(next = draft) {
    if (committed.current) return
    committed.current = true
    setEditing(false)
    if (next === toDraft(def, row)) return
    if (def.key === 'fullName' && !next.trim()) return
    const value = fromDraft(def, next)
    if (def.kind === 'name' && !(value as { lastName: string }).lastName) return
    onSave(value)
  }
  function cancel() {
    committed.current = true
    setEditing(false)
  }
  const keys = (event: React.KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape') { event.preventDefault(); cancel() }
    if (event.key === 'Enter' && !(def.kind === 'textarea' && event.shiftKey)) { event.preventDefault(); commit() }
  }

  if (editing) {
    const common = { autoFocus: true, 'aria-label': def.label, onKeyDown: keys }
    let input: ReactNode
    if (def.kind === 'name') {
      const parts = JSON.parse(draft) as { namePrefix: string; lastName: string; firstName: string }
      const set = (key: keyof typeof parts) => (value: string) => setDraft(JSON.stringify({ ...parts, [key]: value }))
      // One editor for the three parts; it saves when focus leaves the group (or on Enter).
      input = (
        <div className="grid min-w-[13rem] grid-cols-[4.5rem_1fr] gap-1" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) commit() }}>
          <select aria-label="Title" value={parts.namePrefix} onChange={(event) => set('namePrefix')(event.target.value)} onKeyDown={keys} className={inputClass}>
            {NAME_PREFIXES.map((prefix) => <option key={prefix} value={prefix}>{prefix}</option>)}
          </select>
          <input aria-label="Last name" placeholder="Last name" value={parts.lastName} onChange={(event) => set('lastName')(event.target.value)} onKeyDown={keys} maxLength={100} className={inputClass} />
          <input aria-label="First name" placeholder="First name" value={parts.firstName} onChange={(event) => set('firstName')(event.target.value)} onKeyDown={keys} maxLength={100} className={`${inputClass} col-span-2`} />
        </div>
      )
    } else if (def.kind === 'status') {
      input = <select {...common} value={draft} onChange={(event) => commit(event.target.value)} onBlur={() => commit()} className={inputClass}>{Object.entries(CRM_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
    } else if (def.kind === 'accountType' || def.kind === 'specialty') {
      input = <ChoiceSelect autoFocus value={draft} options={def.kind === 'accountType' ? CRM_ACCOUNT_TYPES : CRM_SPECIALTIES} label={def.label} onPick={(value) => commit(value)} onKeyDown={keys} onBlur={() => commit()} className={inputClass} />
    } else if (def.kind === 'owner') {
      input = <select {...common} value={draft} onChange={(event) => commit(event.target.value)} onBlur={() => commit()} className={inputClass}>{owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}</select>
    } else if (def.kind === 'country') {
      input = <span onKeyDown={keys} onBlur={() => commit()}><CountrySelect value={draft} onChange={(value) => commit(value)} className={inputClass} aria-label={def.label} /></span>
    } else if (def.kind === 'city') {
      input = <span onKeyDown={keys} onBlur={() => commit()}><CityInput value={draft} country={row.country ?? ''} onChange={setDraft} listId={`crm-city-${row.id}`} className={inputClass} aria-label={def.label} /></span>
    } else if (def.kind === 'textarea') {
      input = <textarea {...common} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => commit()} rows={3} placeholder={def.placeholder} className={`${inputClass} h-auto py-1.5`} />
    } else {
      const type = def.kind === 'email' ? 'email' : def.kind === 'tel' ? 'tel' : 'text'
      input = <input {...common} type={type} value={draft} onChange={(event) => setDraft(event.target.value)} onBlur={() => commit()} placeholder={def.placeholder} className={inputClass} />
    }
    return <div ref={container} className="space-y-1">{input}{def.kind === 'email' && <EmailHints check={emailCheck} />}</div>
  }

  const shown = displayValue(def, row, owners)
  return (
    <button
      type="button"
      onClick={start}
      title={lock ?? (writeThrough ? 'Also updates the doctor’s account' : `Edit ${def.label.toLowerCase()}`)}
      aria-label={lock ? `${def.label}: ${lock}` : `Edit ${def.label}`}
      className={`group flex w-full min-w-0 items-start gap-1 rounded-card min-h-11 border border-border bg-surface px-3 py-2.5 text-left text-sm md:min-h-10 ${lock ? 'cursor-default text-text' : 'text-text hover:bg-bg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text/10'}`}
    >
      <span className={`min-w-0 flex-1 ${def.kind === 'textarea' ? 'line-clamp-4 whitespace-pre-line break-words' : def.kind === 'tags' ? '' : 'truncate'}`}>{shown ?? <span className="text-text-muted/70 group-hover:text-text-muted">{lock ? '—' : 'Add'}</span>}</span>
      {lock && <span className="mt-0.5 shrink-0 text-text-muted"><MorphIcon icon={Lock} hoverIcon={LockKeyhole} className="h-3 w-3" /></span>}
      {!lock && writeThrough && <span className="mt-0.5 shrink-0 text-text-muted/60" aria-hidden><MorphIcon icon={RefreshCw} hoverIcon={RefreshCcw} className="h-3 w-3" /></span>}
    </button>
  )
}
