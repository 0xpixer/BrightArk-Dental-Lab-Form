'use client'

import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronUp, CirclePlus, GripHorizontal, GripVertical, Plus, Search } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { Toast } from '@/components/admin/Toast'
import HScroll from '@/components/ui/HScroll'
import { CRM_STATUS_LABELS, type CrmStatus } from '@/lib/crm/crm'
import { crmWeekLabel, crmWeekRange, crmWeekStart } from '@/lib/crm/weeks'
import { composeFullName } from '@/lib/personName'
import { AccountBadge, CrmApiBase, OrdersSummary, PaymentSummary, TagBadges } from './CrmCells'
import { CrmCreateSheet } from './CrmSheet'
import { CrmDetails } from './CrmDetails'
import { CrmDuplicateReview } from './CrmDuplicates'
import { DoctorAvatar } from './DoctorAvatar'
import { useRowDrag, type RowDrop } from './useRowDrag'
import type { CrmOptions, CrmRow, CrmValue, CrmViewer, CrmWeekly, CrmWeekSummary } from './crmTypes'

type Period = 'all' | 'this' | 'last'
const PERIODS: { value: Period; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'this', label: 'This week' }, { value: 'last', label: 'Last week' }]

/** The table needs this much room; narrower than that, doctors show as cards. */
const TABLE_MIN_WIDTH = 860
const COLUMNS = 9

const SELECT_CLASS = 'h-11 w-full min-w-0 rounded-card border border-border bg-surface px-3 text-base text-text md:text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10'

export function CrmBoard({ apiBase = '/api/crm/doctors' }: { apiBase?: string }) {
  const [rows, setRows] = useState<CrmRow[]>([])
  const [options, setOptions] = useState<CrmOptions>({ statuses: [], countries: [], owners: [] })
  const [viewer, setViewer] = useState<CrmViewer | null>(null)
  const [truncated, setTruncated] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [country, setCountry] = useState('')
  const [salesId, setSalesId] = useState('')
  const [period, setPeriod] = useState<Period>('all')
  const [weekly, setWeekly] = useState('')
  const [weekSummary, setWeekSummary] = useState<CrmWeekSummary[]>([])
  const [wide, setWide] = useState(true)
  const listRef = useRef<HTMLElement>(null)
  const week = period === 'all' ? null : crmWeekStart(undefined, period === 'last' ? -1 : 0)
  const summaryWeek = week ?? crmWeekStart()
  const [openId, setOpenId] = useState<number | null>(null)
  const [creating, setCreating] = useState(false)
  const requestId = useRef(0)

  const load = useCallback(async () => {
    const current = ++requestId.current
    setLoading(true)
    try {
      const params = new URLSearchParams()
      if (search.trim()) params.set('search', search.trim())
      if (status) params.set('status', status)
      if (country) params.set('country', country)
      if (salesId) params.set('salesId', salesId)
      if (week) params.set('week', week)
      if (weekly) params.set('weekly', weekly)
      const response = await fetch(`${apiBase}?${params}`)
      const payload = await response.json().catch(() => ({}))
      if (current !== requestId.current) return
      if (!response.ok) throw new Error(payload.error ?? 'Could not load the CRM')
      setRows(payload.rows)
      setOptions(payload.options)
      setViewer(payload.viewer)
      setWeekSummary(payload.weekSummary ?? [])
      setTruncated(payload.truncated)
      setError('')
    } catch (loadError) {
      if (current === requestId.current) setError(loadError instanceof Error ? loadError.message : 'Could not load the CRM')
    } finally {
      if (current === requestId.current) setLoading(false)
    }
  }, [apiBase, search, status, country, salesId, week, weekly])

  useEffect(() => {
    const timer = setTimeout(() => { void load() }, search ? 300 : 0)
    return () => clearTimeout(timer)
  }, [load, search])

  useEffect(() => {
    const element = listRef.current
    if (!element) return
    const observer = new ResizeObserver(() => setWide(element.clientWidth >= TABLE_MIN_WIDTH))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  /** Takes the saved record but keeps the weekly update on show (it depends on the chosen week). */
  const applySaved = useCallback((saved: CrmRow) => setRows((current) => current.map((row) => row.id === saved.id ? { ...saved, weekly: row.weekly } : row)), [])

  /** Optimistic inline save: apply locally, PATCH, then take the server row or roll the field back. */
  const saveField = useCallback(async (id: number, field: string, value: CrmValue) => {
    const target = rows.find((row) => row.id === id)
    if (field === 'salesId' && target?.doctorAccountId && target.assigned) {
      const to = options.owners.find((owner) => owner.id === value)?.name ?? 'the new sales rep'
      if (!window.confirm(`Move ${target.fullName} to ${to}? The doctor's sales assignment and existing orders move too.`)) return
    }
    // The name editor saves its three parts (plus the recomposed display name) as one patch.
    const isName = field === 'fullName' && value !== null && typeof value === 'object' && !Array.isArray(value)
    const patch: Record<string, unknown> = isName ? { ...value } : { [field]: value }
    const changed = isName ? ['namePrefix', 'lastName', 'firstName', 'fullName'] : [field]
    let before: CrmRow | undefined
    setRows((current) => current.map((row) => {
      if (row.id !== id) return row
      before = row
      const next = { ...row, ...patch, ...(isName ? { fullName: composeFullName(patch) } : {}) } as CrmRow
      if (field === 'salesId') next.ownerName = options.owners.find((owner) => owner.id === value)?.name ?? row.ownerName
      return next
    }))
    try {
      const response = await fetch(`${apiBase}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Could not save the change')
      if (payload.row) applySaved(payload.row)
    } catch (saveError) {
      setRows((current) => current.map((row) => row.id === id && before
        ? { ...row, ...Object.fromEntries(changed.map((key) => [key, before![key as keyof CrmRow]])), ownerName: before.ownerName } as CrmRow
        : row))
      setToast(saveError instanceof Error ? saveError.message : 'Could not save the change')
    }
  }, [apiBase, applySaved, options.owners, rows])

  /** Contract changes wait for the server (the upload itself already showed progress). */
  const saveContract = useCallback(async (id: number, contract: { url: string; fileName: string } | null) => {
    const response = await fetch(`${apiBase}/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(contract ? { contractUrl: contract.url, contractFileName: contract.fileName } : { contractUrl: null }) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) { setToast(payload.error ?? 'Could not save the contract'); return }
    if (payload.row) applySaved(payload.row)
    setToast(contract ? 'Contract uploaded' : 'Contract removed')
  }, [apiBase, applySaved])

  async function createRecord(values: Record<string, unknown>) {
    const response = await fetch(apiBase, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) return payload.error ?? 'Could not add the doctor'
    setCreating(false)
    if (payload.row) {
      setRows((current) => [payload.row, ...current])
      setToast(payload.row.doctorAccountId ? `${payload.row.fullName} added and linked to their account` : `${payload.row.fullName} added`)
    }
    return null
  }

  async function deleteRecord(id: number) {
    const response = await fetch(`${apiBase}/${id}`, { method: 'DELETE' })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) { setToast(payload.error ?? 'Could not delete the record'); return }
    setOpenId(null)
    setRows((current) => current.filter((row) => row.id !== id))
    setToast('Record deleted')
  }

  function applyWeekly(id: number, updates: CrmWeekly[]) {
    const target = rows.find((row) => row.id === id)
    const shown = (week ? updates.find((update) => update.weekStart === week) : updates[0]) ?? null
    setRows((current) => current.map((row) => row.id === id ? { ...row, weekly: shown } : row))
    const change = Number(updates.some((update) => update.weekStart === summaryWeek)) - Number(target?.weekly?.weekStart === summaryWeek)
    if (target && target.status !== 'inactive' && change) setWeekSummary((current) => current.map((rep) => rep.salesId === target.salesId ? { ...rep, written: rep.written + change } : rep))
  }

  async function moveRow({ id, anchorId, place }: RowDrop) {
    setRows((current) => {
      const moving = current.find((row) => row.id === id)
      const rest = current.filter((row) => row.id !== id)
      const anchor = rest.findIndex((row) => row.id === anchorId)
      if (!moving || anchor < 0) return current
      return [...rest.slice(0, place === 'before' ? anchor : anchor + 1), moving, ...rest.slice(place === 'before' ? anchor : anchor + 1)]
    })
    const response = await fetch(`${apiBase}/reorder`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, anchorId, place }) }).catch(() => null)
    if (response?.ok) return
    const payload = await response?.json().catch(() => null)
    setToast(payload?.error ?? 'Could not save the new order')
    void load()
  }

  const drag = useRowDrag(listRef, (drop) => void moveRow(drop), () => setOpenId(null))
  const toggle = (id: number) => setOpenId((current) => current === id ? null : id)
  /** Clicking anywhere on the row opens it, except while selecting text to copy. */
  const onRowClick = (event: React.MouseEvent, id: number) => {
    if ((event.target as HTMLElement).closest('button, a') || window.getSelection()?.toString()) return
    toggle(id)
  }
  const rowTone = (row: CrmRow) => `${row.isBig ? 'bg-red-50 hover:bg-red-100/70' : 'bg-surface hover:bg-bg'} ${drag.dragging === row.id ? 'opacity-40' : ''}`
  /** A line where the dragged row will land. */
  const dropLine = (row: CrmRow) => drag.target?.anchorId !== row.id ? undefined : { boxShadow: `inset 0 ${drag.target.place === 'before' ? '2px' : '-2px'} 0 0 #F47B20` }
  const handle = (row: CrmRow) => (
    <button type="button" onPointerDown={(event) => drag.start(event, row.id)} onKeyDown={(event) => drag.keyMove(event, row.id)} title="Drag to sort" aria-label={`Move ${row.fullName}: drag, or use the arrow keys`} className={`grid h-11 w-8 shrink-0 touch-none place-items-center rounded-card text-text-muted hover:text-text ${drag.dragging ? 'cursor-grabbing' : 'cursor-grab'}`}><MorphIcon icon={GripVertical} hoverIcon={GripHorizontal} className="h-4 w-4" /></button>
  )
  const expander = (row: CrmRow) => (
    <button type="button" onClick={() => toggle(row.id)} aria-expanded={openId === row.id} aria-label={`${openId === row.id ? 'Hide' : 'Show'} details of ${row.fullName}`} className="grid h-11 w-8 shrink-0 place-items-center rounded-card text-text-muted hover:text-text"><MorphIcon icon={openId === row.id ? ChevronUp : ChevronDown} className="h-4 w-4" /></button>
  )
  const weeklyText = (row: CrmRow) => row.weekly
    ? <>{(!week || row.weekly.weekStart !== week) && <span className={`mr-1 font-semibold ${row.weekly.weekStart === summaryWeek ? 'text-green-700' : 'text-text-muted'}`}>{crmWeekLabel(row.weekly.weekStart)}:</span>}{row.weekly.body}</>
    : <span className="text-text-muted">No update{week ? '' : ' yet'}</span>
  const details = (row: CrmRow) => viewer && <CrmDetails row={row} viewer={viewer} options={options} week={summaryWeek} wide={wide} onSave={(field, value) => saveField(row.id, field, value)} onContract={(contract) => saveContract(row.id, contract)} onWeekly={(updates) => applyWeekly(row.id, updates)} onDelete={() => deleteRecord(row.id)} onError={setToast} />
  const emptyText = loading ? 'Loading doctors…' : search || status || country || salesId || weekly ? 'No matching doctors' : week ? `No doctors were updated ${period === 'last' ? 'last' : 'this'} week` : 'No doctors yet. Add your first doctor.'

  return (
    <CrmApiBase.Provider value={apiBase}>
    <section className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text">Sales CRM</h1>
          <p className="mt-1 text-sm text-text-muted">{loading && rows.length === 0 ? 'Loading doctors…' : `${rows.length}${truncated ? '+' : ''} ${rows.length === 1 ? 'doctor' : 'doctors'}${week ? ` updated ${crmWeekRange(week)}` : ''}`}</p>
        </div>
        <button type="button" onClick={() => setCreating(true)} disabled={!viewer} className="inline-flex h-11 items-center justify-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40 md:h-10"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />Add doctor</button>
      </header>

      <section className="space-y-3 rounded-card border border-border bg-surface p-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
          <div role="group" aria-label="Updated in" className="grid grid-cols-3 rounded-card border border-border bg-bg p-1 sm:inline-grid">
            {PERIODS.map((option) => <button key={option.value} type="button" onClick={() => setPeriod(option.value)} aria-pressed={period === option.value} className={`h-10 whitespace-nowrap rounded-md px-4 text-sm font-medium md:h-8 ${period === option.value ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text'}`}>{option.label}</button>)}
          </div>
          {weekSummary.length > 0 && <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1.5 text-xs text-text-muted">
            <span title="Doctors with a weekly update, out of all that are not Inactive">Weekly updates, {crmWeekRange(summaryWeek)}:</span>
            {weekSummary.map((rep) => {
              const text = <>{rep.name} <span className={`font-semibold ${rep.written >= rep.total ? 'text-green-700' : 'text-text'}`}>{rep.written}/{rep.total}</span></>
              return viewer?.canChooseOwner
                ? <button key={rep.salesId} type="button" aria-pressed={salesId === String(rep.salesId)} onClick={() => setSalesId((current) => current === String(rep.salesId) ? '' : String(rep.salesId))} className={`min-h-9 rounded-card border px-2.5 md:min-h-7 ${salesId === String(rep.salesId) ? 'border-text bg-bg text-text' : 'border-border hover:bg-bg'}`}>{text}</button>
                : <span key={rep.salesId}>{text}</span>
            })}
          </div>}
        </div>
        <div className={`grid grid-cols-2 gap-2 ${viewer?.canChooseOwner ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
          <label className="relative col-span-2 xl:col-span-1">
            <span className="sr-only">Search doctors</span>
            <span className="pointer-events-none absolute left-3 top-3.5 md:top-3"><MorphIcon icon={Search} className="h-4 w-4 text-text-muted" /></span>
            <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search doctors" className={`${SELECT_CLASS} pl-9`} />
          </label>
          <select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value)} className={SELECT_CLASS}>
            <option value="">Status</option>
            {options.statuses.map((value) => <option key={value} value={value}>{CRM_STATUS_LABELS[value as CrmStatus] ?? value}</option>)}
          </select>
          <select aria-label="Country" value={country} onChange={(event) => setCountry(event.target.value)} className={SELECT_CLASS}>
            <option value="">Country</option>
            {options.countries.map((value) => <option key={value} value={value}>{value}</option>)}
          </select>
          {viewer?.canChooseOwner && <select aria-label="Sales rep" value={salesId} onChange={(event) => setSalesId(event.target.value)} className={SELECT_CLASS}>
            <option value="">Sales rep</option>
            {options.owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
          </select>}
          <select aria-label="Weekly update" value={weekly} onChange={(event) => setWeekly(event.target.value)} className={`${SELECT_CLASS} ${viewer?.canChooseOwner ? '' : 'col-span-2 xl:col-span-1'}`}>
            <option value="">Weekly update</option>
            <option value="missing">Not written, {crmWeekLabel(summaryWeek).toLowerCase()}</option>
            <option value="written">Written, {crmWeekLabel(summaryWeek).toLowerCase()}</option>
          </select>
        </div>
      </section>

      {viewer?.role === 'superadmin' && <CrmDuplicateReview apiBase={apiBase} onChanged={() => void load()} />}
      {error && <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {truncated && <div role="status" className="rounded-card border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">Showing the first 500 doctors. Use search or filters to narrow the list.</div>}

      <section ref={listRef} className="overflow-hidden rounded-card border border-border bg-surface">
        {!wide
          ? <div className="divide-y divide-border">
            {rows.length === 0
              ? <p className="px-4 py-12 text-center text-sm text-text-muted">{emptyText}</p>
              : rows.map((row) => (
                <div key={row.id}>
                  <div data-crm-row={row.id} style={dropLine(row)} onClick={(event) => onRowClick(event, row.id)} className={`cursor-pointer py-2 ${rowTone(row)}`}>
                    <div className="flex items-center gap-1 px-1">
                      {handle(row)}
                      <DoctorAvatar name={row.fullName} url={row.avatarUrl} />
                      <div className="ml-2 min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-text">{row.fullName}</p>
                        <p className="truncate text-xs text-text-muted">{row.ownerName}</p>
                      </div>
                      <TagBadges row={row} />
                      {expander(row)}
                    </div>
                    <div className="mt-1.5 grid grid-cols-3 gap-2 px-4">
                      <OrdersSummary row={row} /><PaymentSummary row={row} /><div className="text-right"><AccountBadge row={row} /></div>
                    </div>
                    <p className="mt-1.5 line-clamp-2 whitespace-pre-line break-words px-4 text-xs text-text">{weeklyText(row)}</p>
                  </div>
                  {openId === row.id && <div className="border-t border-border bg-bg/60">{details(row)}</div>}
                </div>
              ))}
          </div>
          : <HScroll className="relative">
            <table className="w-full table-fixed" style={{ minWidth: TABLE_MIN_WIDTH }}>
              <thead className="border-b border-border bg-bg text-left text-xs font-semibold uppercase text-text-muted">
                <tr>
                  <th className="w-10 py-3"><span className="sr-only">Sort</span></th>
                  <th className="w-[21%] px-2 py-3">Doctor</th>
                  <th className="w-[10%] px-2 py-3">Sales rep</th>
                  <th className="w-[13%] px-2 py-3">Orders</th>
                  <th className="w-[13%] px-2 py-3">Payment</th>
                  <th className="w-[10%] px-2 py-3">Tag</th>
                  <th className="w-[10%] px-2 py-3">Account</th>
                  <th className="px-2 py-3">Weekly update</th>
                  <th className="w-10 py-3"><span className="sr-only">Details</span></th>
                </tr>
              </thead>
              <tbody>
                {rows.length === 0
                  ? <tr><td colSpan={COLUMNS} className="px-4 py-12 text-center text-sm text-text-muted">{emptyText}</td></tr>
                  : rows.map((row) => (
                    <Fragment key={row.id}>
                      <tr data-crm-row={row.id} style={dropLine(row)} onClick={(event) => onRowClick(event, row.id)} className={`cursor-pointer border-b border-border ${rowTone(row)}`}>
                        <td className="py-1.5 pl-1">{handle(row)}</td>
                        <td className="px-2 py-1.5"><div className="flex items-center gap-2.5"><DoctorAvatar name={row.fullName} url={row.avatarUrl} /><span className="min-w-0 break-words text-sm font-semibold text-text">{row.fullName}</span></div></td>
                        <td className="break-words px-2 py-1.5 text-sm text-text">{row.ownerName}</td>
                        <td className="px-2 py-1.5"><OrdersSummary row={row} /></td>
                        <td className="px-2 py-1.5"><PaymentSummary row={row} /></td>
                        <td className="px-2 py-1.5"><TagBadges row={row} /></td>
                        <td className="px-2 py-1.5"><AccountBadge row={row} /></td>
                        <td className="px-2 py-1.5"><p className="line-clamp-2 whitespace-pre-line break-words text-xs text-text" title={row.weekly?.body}>{weeklyText(row)}</p></td>
                        <td className="py-1.5 pr-1">{expander(row)}</td>
                      </tr>
                      {openId === row.id && <tr className="border-b border-border"><td colSpan={COLUMNS} className="bg-bg/60 p-0">{details(row)}</td></tr>}
                    </Fragment>
                  ))}
              </tbody>
            </table>
          </HScroll>}
      </section>

      {creating && viewer && <CrmCreateSheet viewer={viewer} options={options} defaultSalesId={salesId ? Number(salesId) : null} onClose={() => setCreating(false)} onCreate={createRecord} />}
      {toast && <Toast message={toast} onClose={() => setToast('')} />}
    </section>
    </CrmApiBase.Provider>
  )
}
