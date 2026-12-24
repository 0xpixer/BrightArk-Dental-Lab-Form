'use client'

import { useCallback, useContext, useEffect, useState } from 'react'
import { Mail, MailOpen, MessageSquarePlus, Phone, PhoneCall, Send, Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { CRM_ACTIVITY_KINDS } from '@/lib/crm/crm'
import { AvatarPicker } from './DoctorAvatar'
import { ContractControl } from './ContractControl'
import { BigToggle, CrmApiBase, EditableValue } from './CrmCells'
import { CrmWeeklyUpdates } from './CrmWeekly'
import {
  CRM_FIELD_DEFS, CRM_FIELD_INPUT_CLASS, CRM_OWNER_FIELD, formatCrmDate, lockReason,
  type CrmOptions, type CrmRow, type CrmValue, type CrmViewer, type CrmWeekly,
} from './crmTypes'

interface Activity { id: number; kind: string; body: string; createdAt: string; authorName: string | null }

const ACTIVITY_LABELS: Record<string, string> = { note: 'Note', call: 'Call', email: 'Email', meeting: 'Meeting', visit: 'Visit', change: 'Change' }
const CONTACT_CLASS = 'inline-flex h-11 items-center gap-2 rounded-card bg-text px-4 text-xs font-semibold text-white hover:bg-neutral-700 md:h-9'

/** The expanded part of a row: weekly updates and activity next to every field of the record. */
export function CrmDetails({ row, viewer, options, week, wide, onSave, onContract, onWeekly, onDelete, onError }: {
  row: CrmRow
  viewer: CrmViewer
  options: CrmOptions
  /** Week the weekly editor opens on. */
  week: string
  wide: boolean
  onSave: (field: string, value: CrmValue) => Promise<void>
  onContract: (contract: { url: string; fileName: string } | null) => Promise<void>
  onWeekly: (updates: CrmWeekly[]) => void
  onDelete: () => Promise<void>
  onError: (message: string) => void
}) {
  const apiBase = useContext(CrmApiBase)
  const [activities, setActivities] = useState<Activity[] | null>(null)
  const [kind, setKind] = useState<string>('call')
  const [body, setBody] = useState('')
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState('')
  const defs = viewer.canChooseOwner ? [...CRM_FIELD_DEFS, CRM_OWNER_FIELD] : CRM_FIELD_DEFS
  const canDelete = !(row.doctorAccountId && row.assigned)

  // Field edits are logged as activity, so the list refreshes whenever the record was saved.
  const loadActivities = useCallback(async () => {
    try {
      const response = await fetch(`${apiBase}/${row.id}/activities`)
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error)
      setActivities(payload.activities)
    } catch {
      setError('Could not load the activity')
    }
  }, [apiBase, row.id])
  useEffect(() => { void loadActivities() }, [loadActivities, row.updatedAt])

  async function addActivity(event: React.FormEvent) {
    event.preventDefault()
    if (!body.trim()) return
    setPosting(true)
    setError('')
    try {
      const response = await fetch(`${apiBase}/${row.id}/activities`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, body }) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not add the activity')
      setActivities(payload.activities)
      setBody('')
    } catch (postError) {
      setError(postError instanceof Error ? postError.message : 'Could not add the activity')
    } finally {
      setPosting(false)
    }
  }

  return (
    <div className={`grid grid-cols-1 gap-6 px-4 py-4 ${wide ? 'lg:grid-cols-2' : ''}`}>
      <div className="min-w-0 space-y-6">
        <CrmWeeklyUpdates key={week} recordId={row.id} initialWeek={week} onChanged={onWeekly} />
        <section className="space-y-3">
          <h3 className="text-sm font-semibold text-text">Activity</h3>
          <form onSubmit={addActivity} className="space-y-2 rounded-card border border-border bg-surface p-3">
            <div className="flex flex-wrap gap-1.5">
              {CRM_ACTIVITY_KINDS.map((value) => <button key={value} type="button" onClick={() => setKind(value)} aria-pressed={kind === value} className={`h-9 rounded-card border px-3 text-xs font-medium ${kind === value ? 'border-text bg-text text-white' : 'border-border text-text-muted hover:bg-bg'}`}>{ACTIVITY_LABELS[value]}</button>)}
            </div>
            <textarea value={body} onChange={(event) => setBody(event.target.value)} rows={2} maxLength={5000} placeholder="What happened?" aria-label="Activity details" className={`${CRM_FIELD_INPUT_CLASS} h-auto py-2 md:h-auto`} />
            <button type="submit" disabled={posting || !body.trim()} className="inline-flex h-11 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg disabled:cursor-not-allowed disabled:opacity-40 md:h-9"><MorphIcon icon={MessageSquarePlus} hoverIcon={Send} className="h-4 w-4" />{posting ? 'Saving…' : 'Log activity'}</button>
          </form>
          {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          {activities === null
            ? !error && <p className="text-sm text-text-muted">Loading activity…</p>
            : activities.length === 0
              ? <p className="text-sm text-text-muted">No activity yet</p>
              : <ol className="max-h-80 divide-y divide-border overflow-y-auto rounded-card border border-border bg-surface">{activities.map((activity) => (
                <li key={activity.id} className="px-3 py-2">
                  <p className="text-[11px] text-text-muted"><span className="font-semibold text-text">{ACTIVITY_LABELS[activity.kind] ?? activity.kind}</span> · {activity.authorName ?? 'Unknown'} · {new Date(activity.createdAt).toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</p>
                  <p className="mt-0.5 whitespace-pre-line break-words text-sm text-text">{activity.body}</p>
                </li>
              ))}</ol>}
        </section>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <AvatarPicker name={row.fullName} url={row.avatarUrl} onChange={(url) => onSave('avatarUrl', url)} onError={onError} />
          <div className="flex flex-wrap gap-2">
            {row.phone && <a href={`tel:${row.phone.replace(/[^\d+]/g, '')}`} className={CONTACT_CLASS}><MorphIcon icon={Phone} hoverIcon={PhoneCall} className="h-3.5 w-3.5" />Call</a>}
            {row.email && <a href={`mailto:${row.email}`} className={CONTACT_CLASS}><MorphIcon icon={Mail} hoverIcon={MailOpen} className="h-3.5 w-3.5" />Email</a>}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {defs.flatMap((def) => [
            <div key={def.key} className={`min-w-0 ${def.kind === 'textarea' || def.kind === 'name' ? 'sm:col-span-2' : ''}`}>
              <p className="mb-1 text-xs font-medium text-text-muted">{def.label}{def.key === 'accountType' && row.discount !== null && <span className={row.discount > 0 ? 'font-semibold text-green-700' : ''}> · {row.discount}% off</span>}</p>
              <EditableValue def={def} row={row} owners={options.owners} lock={lockReason(row, def.key, viewer)} writeThrough={row.fieldAccess.writeThrough.includes(def.key)} onSave={(value) => onSave(def.key, value)} />
            </div>,
            ...(def.key === 'accountType' ? [<div key="isBig" className="min-w-0"><p className="mb-1 text-xs font-medium text-text-muted">Customer</p><BigToggle checked={row.isBig} onChange={(checked) => void onSave('isBig', checked)} /></div>] : []),
          ])}
        </div>
        <ContractControl record={row} variant="block" onError={onError} onChange={async (contract) => {
          if (!contract && !window.confirm('Remove the contract from this record?')) return
          await onContract(contract)
        }} />
        {row.fieldAccess.locked.length > 0 && row.assigned && <p className="text-xs text-text-muted">Name, email, clinic and address come from the doctor’s account. Phone, country and city edits update the account too.</p>}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-text-muted">Added {formatCrmDate(row.createdAt)}{row.source === 'sales' ? ' by sales' : ''} · Updated {formatCrmDate(row.updatedAt)}</p>
          {canDelete && <button type="button" onClick={() => { if (window.confirm(`Delete ${row.fullName} from the CRM? Its weekly updates and activity are deleted too.`)) void onDelete() }} className="inline-flex h-11 items-center gap-2 rounded-card border border-red-200 bg-surface px-4 text-xs font-semibold text-red-700 hover:bg-red-50 md:h-9"><MorphIcon icon={Trash2} className="h-3.5 w-3.5" />Delete record</button>}
        </div>
      </div>
    </div>
  )
}
