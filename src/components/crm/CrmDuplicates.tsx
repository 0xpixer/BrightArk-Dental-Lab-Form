'use client'

import { useCallback, useEffect, useState } from 'react'
import { Check, CopyCheck, Trash2, TriangleAlert, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { AccountTypeBadge, StatusBadge } from './CrmCells'
import { DoctorAvatar } from './DoctorAvatar'
import { Sheet } from './CrmSheet'
import { formatCrmDate } from './crmTypes'

interface DuplicateRow {
  id: number
  fullName: string | null
  ownerName: string
  email: string | null
  clinicName: string | null
  city: string | null
  country: string | null
  avatarUrl: string | null
  doctorAccountId: number | null
  assigned: boolean
  source: string
  status: string
  accountType: string | null
  hasContract: boolean
  activityCount: number
  createdAt: string
  updatedAt: string
}

interface DuplicateGroup { key: string; rows: DuplicateRow[] }

/** Superadmin: banner + dialog listing CRM records that share a doctor name; delete the extra ones. */
export function CrmDuplicateReview({ apiBase, onChanged }: { apiBase: string; onChanged: () => void }) {
  const duplicatesApi = apiBase.replace(/\/doctors$/, '/duplicates')
  const [groups, setGroups] = useState<DuplicateGroup[]>([])
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    const response = await fetch(duplicatesApi)
    const payload = await response.json().catch(() => ({}))
    if (response.ok) setGroups(payload.groups ?? [])
  }, [duplicatesApi])
  useEffect(() => { void load() }, [load])

  async function remove(row: DuplicateRow) {
    const unassign = Boolean(row.doctorAccountId && row.assigned)
    const message = unassign
      ? `Delete this record of ${row.fullName} (${row.ownerName})?\n\nThis doctor is assigned to ${row.ownerName}, so ${row.ownerName} is also removed as their sales rep. Its ${row.activityCount} activity entries are deleted.`
      : `Delete this record of ${row.fullName} (${row.ownerName})? Its ${row.activityCount} activity entries are deleted. This cannot be undone.`
    if (!window.confirm(message)) return
    setBusy(`row-${row.id}`)
    setError('')
    try {
      const response = await fetch(`${apiBase}/${row.id}${unassign ? '?unassign=1' : ''}`, { method: 'DELETE' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not delete the record')
      await load()
      onChanged()
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Could not delete the record')
    } finally {
      setBusy(null)
    }
  }

  async function keepAll(group: DuplicateGroup) {
    setBusy(`group-${group.key}`)
    setError('')
    try {
      const response = await fetch(duplicatesApi, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: group.key, ids: group.rows.map((row) => row.id) }) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not save')
      await load()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Could not save')
    } finally {
      setBusy(null)
    }
  }

  if (!groups.length) return null
  const records = groups.reduce((sum, group) => sum + group.rows.length, 0)

  return <>
    <div role="status" className="flex flex-col gap-2 rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
      <p className="flex items-start gap-2"><MorphIcon icon={TriangleAlert} className="mt-0.5 h-4 w-4 shrink-0" /><span><span className="font-semibold">{groups.length} possible duplicate {groups.length === 1 ? 'doctor' : 'doctors'}</span> ({records} records share a name). Review them and delete the extra records.</span></p>
      <button type="button" onClick={() => setOpen(true)} className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-card bg-text px-4 text-xs font-semibold text-white hover:bg-neutral-700 md:h-9"><MorphIcon icon={CopyCheck} className="h-3.5 w-3.5" />Review duplicates</button>
    </div>

    {open && <Sheet title="Possible duplicates" onClose={() => setOpen(false)} variant="dialog">
      <header className="flex items-start justify-between gap-3 border-b border-border px-4 py-3">
        <div>
          <h2 className="text-base font-semibold text-text">Possible duplicates</h2>
          <p className="mt-0.5 text-xs text-text-muted">Records with the same doctor name (title, case and spacing ignored). Delete the ones you don’t need, or mark a group as different doctors.</p>
        </div>
        <button type="button" onClick={() => setOpen(false)} className="grid h-11 w-11 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg md:h-9 md:w-9" aria-label="Close"><MorphIcon icon={X} className="h-4 w-4" /></button>
      </header>
      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {error && <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {groups.map((group) => (
          <section key={group.key} className="rounded-card border border-border">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-bg px-3 py-2">
              <h3 className="text-sm font-semibold capitalize text-text">{group.key} <span className="font-normal text-text-muted">· {group.rows.length} records</span></h3>
              <button type="button" onClick={() => void keepAll(group)} disabled={busy !== null} className="inline-flex h-11 items-center gap-1.5 rounded-card border border-border bg-surface px-3 text-xs font-medium text-text hover:bg-bg disabled:opacity-40 md:h-8"><MorphIcon icon={Check} className="h-3.5 w-3.5" />Not duplicates</button>
            </div>
            <ul className="divide-y divide-border">
              {group.rows.map((row) => (
                <li key={row.id} className="flex flex-col gap-2 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <DoctorAvatar name={row.fullName ?? '?'} url={row.avatarUrl} />
                    <div className="min-w-0 space-y-1">
                      <p className="truncate text-sm font-semibold text-text">{row.fullName} <span className="font-normal text-text-muted">· {row.ownerName}</span></p>
                      <p className="truncate text-xs text-text-muted">{[row.email, row.clinicName, row.city, row.country].filter(Boolean).join(' · ') || 'No contact details'}</p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-text-muted">
                        <StatusBadge status={row.status} />
                        {row.accountType && <AccountTypeBadge type={row.accountType} />}
                        <span className="rounded-full border border-border px-2 py-0.5">{row.doctorAccountId ? (row.assigned ? 'Registered · assigned' : 'Registered · not assigned') : 'Added by sales'}</span>
                        <span>{row.activityCount} {row.activityCount === 1 ? 'activity' : 'activities'}</span>
                        {row.hasContract && <span>Contract on file</span>}
                        <span>Updated {formatCrmDate(row.updatedAt)}</span>
                      </div>
                    </div>
                  </div>
                  <button type="button" onClick={() => void remove(row)} disabled={busy !== null} className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-card border border-red-200 px-3 text-xs font-semibold text-red-700 hover:bg-red-50 disabled:opacity-40 md:h-8">
                    <MorphIcon icon={Trash2} className="h-3.5 w-3.5" />{busy === `row-${row.id}` ? 'Deleting…' : row.doctorAccountId && row.assigned ? 'Delete & unassign' : 'Delete'}
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>}
  </>
}
