'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ENQUIRY_STATUS_LABEL, ENQUIRY_STATUSES, TREATMENT_LABEL, type EnquiryStatus } from '@/lib/clinicLocator/locator'
import { buttonClass, callApi, formatDate, inputClass, labelClass, LocatorTabs, useLocatorApi } from './shared'

export interface EnquiryView {
  id: string; listingId: string | null; clinicName: string | null; name: string; phone: string | null; email: string | null; preferredContact: string
  treatment: string | null; message: string | null; consentText: string; consentAt: string; pageUrl: string | null; searchArea: string | null; locale: string | null
  status: string; assignedTo: number | null; assigneeName: string | null; createdAt: string; updatedAt: string
}
export interface NoteView { id: number; enquiryId: string; body: string; createdAt: string; author: string | null }

const STATUS_STYLE: Record<string, string> = {
  new: 'bg-blue-50 text-blue-800 ring-blue-200', contacted: 'bg-amber-50 text-amber-800 ring-amber-200', appointment_booked: 'bg-green-50 text-green-800 ring-green-200',
  converted: 'bg-green-100 text-green-900 ring-green-300', lost: 'bg-neutral-100 text-neutral-700 ring-neutral-200', spam: 'bg-red-50 text-red-800 ring-red-200',
}

function overdue(enquiry: EnquiryView) {
  if (enquiry.status !== 'new') return false
  const created = new Date(enquiry.createdAt)
  let days = 0
  const cursor = new Date(created)
  while (cursor < new Date()) {
    cursor.setUTCDate(cursor.getUTCDate() + 1)
    if (cursor <= new Date() && cursor.getUTCDay() !== 0 && cursor.getUTCDay() !== 6) days += 1
  }
  return days >= 2
}

/** Clinic Locator → Enquiries: patient enquiries from the website, with status, owner, notes and deletion. */
export function EnquiriesBoard({ enquiries, notes, assignees, canAdmin, settings, initialId, basePath = '/admin/clinic-locator' }: {
  enquiries: EnquiryView[]
  notes: NoteView[]
  assignees: { id: number; name: string }[]
  canAdmin: boolean
  settings: { fallbackOwnerId: number | null; retentionMonths: number } | null
  initialId?: string
  basePath?: string
}) {
  const api = useLocatorApi()
  const router = useRouter()
  const [status, setStatus] = useState('')
  const [selected, setSelected] = useState<string | null>(initialId ?? enquiries[0]?.id ?? null)
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [config, setConfig] = useState(settings)

  const shown = enquiries.filter((enquiry) => !status || enquiry.status === status)
  const current = enquiries.find((enquiry) => enquiry.id === selected) ?? null
  const newCount = enquiries.filter((enquiry) => enquiry.status === 'new').length

  const run = async (work: () => Promise<unknown>) => {
    setBusy(true)
    setError(null)
    try {
      await work()
      router.refresh()
    } catch (failure) {
      setError((failure as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const patch = (body: Record<string, unknown>) => run(() => callApi(`${api}/enquiries/${current!.id}`, { method: 'PATCH', body: JSON.stringify(body) }))

  return (
    <section className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text">Clinic Locator</h1>
          <p className="mt-1 text-sm text-text-muted">Patient enquiries from thebrightark.com · {newCount} new · kept {config?.retentionMonths ?? 24} months, then deleted</p>
        </div>
        <LocatorTabs active="enquiries" base={basePath} newEnquiries={newCount} />
      </header>
      {error && <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">{error}</div>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <section className="rounded-card border border-border bg-surface p-3">
          <div className="mb-2 flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
            {['', ...ENQUIRY_STATUSES].map((value) => <button key={value || 'all'} type="button" aria-pressed={status === value} onClick={() => setStatus(value)} className={`h-8 rounded-full border px-3 text-xs ${status === value ? 'border-text bg-text text-white' : 'border-border hover:bg-bg'}`}>{value ? ENQUIRY_STATUS_LABEL[value as EnquiryStatus] : 'All'} <span className="opacity-70">{value ? enquiries.filter((enquiry) => enquiry.status === value).length : enquiries.length}</span></button>)}
          </div>
          {shown.length === 0 && <p className="py-10 text-center text-sm text-text-muted">No enquiries{status ? ' with this status' : ' yet'}.</p>}
          <ul className="divide-y divide-border">
            {shown.map((enquiry) => (
              <li key={enquiry.id}>
                <button type="button" onClick={() => setSelected(enquiry.id)} aria-current={selected === enquiry.id} className={`grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-md px-2 py-2.5 text-left text-sm ${selected === enquiry.id ? 'bg-bg' : 'hover:bg-bg'}`}>
                  <span className="min-w-0">
                    <span className="block font-medium text-text">{enquiry.name} <span className="font-normal text-text-muted">· {enquiry.treatment ? TREATMENT_LABEL[enquiry.treatment as keyof typeof TREATMENT_LABEL] ?? enquiry.treatment : 'No treatment chosen'}</span></span>
                    <span className="block truncate text-xs text-text-muted">{enquiry.clinicName ?? `No clinic${enquiry.searchArea ? ` · ${enquiry.searchArea}` : ''}`} · {enquiry.assigneeName ?? 'Unassigned'}</span>
                  </span>
                  <span className="text-right">
                    <span className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${overdue(enquiry) ? 'bg-amber-50 text-amber-800 ring-amber-200' : STATUS_STYLE[enquiry.status]}`}>{ENQUIRY_STATUS_LABEL[enquiry.status as EnquiryStatus] ?? enquiry.status}{overdue(enquiry) ? ' · 2+ days' : ''}</span>
                    <span className="mt-0.5 block text-xs text-text-muted">{formatDate(enquiry.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <div className="space-y-4">
          {current && <section className="space-y-3 rounded-card border border-border bg-surface p-4">
            <div>
              <h2 className="text-base font-semibold">{current.name}</h2>
              <p className="text-xs text-text-muted">Received {new Date(current.createdAt).toLocaleString('en-GB')} · {current.clinicName ?? 'No clinic nearby'}</p>
            </div>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-text-muted">Phone</dt><dd>{current.phone ? <a className="underline" href={`tel:${current.phone}`}>{current.phone}</a> : '—'}</dd>
              <dt className="text-text-muted">Email</dt><dd className="break-all">{current.email ? <a className="underline" href={`mailto:${current.email}`}>{current.email}</a> : '—'}</dd>
              <dt className="text-text-muted">Prefers</dt><dd className="capitalize">{current.preferredContact}</dd>
              <dt className="text-text-muted">Treatment</dt><dd>{current.treatment ? TREATMENT_LABEL[current.treatment as keyof typeof TREATMENT_LABEL] ?? current.treatment : '—'}</dd>
              <dt className="text-text-muted">Area searched</dt><dd>{current.searchArea ?? '—'}</dd>
              <dt className="text-text-muted">Page</dt><dd className="truncate">{current.pageUrl ?? '—'}</dd>
              <dt className="text-text-muted">Language</dt><dd>{current.locale ?? '—'}</dd>
            </dl>
            {current.message && <p className="whitespace-pre-wrap rounded-md bg-bg p-3 text-sm">{current.message}</p>}
            <p className="text-xs text-text-muted">Consent given {new Date(current.consentAt).toLocaleString('en-GB')}: “{current.consentText}”</p>
            <div className="grid grid-cols-2 gap-2">
              <label><span className={labelClass}>Status</span><select value={current.status} disabled={busy} onChange={(event) => void patch({ status: event.target.value })} className={inputClass}>{ENQUIRY_STATUSES.map((value) => <option key={value} value={value}>{ENQUIRY_STATUS_LABEL[value]}</option>)}</select></label>
              <label><span className={labelClass}>Owner</span><select value={current.assignedTo ?? ''} disabled={busy} onChange={(event) => void patch({ assignedTo: event.target.value ? Number(event.target.value) : null })} className={inputClass}><option value="">Unassigned</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}{current.assignedTo && !assignees.some((person) => person.id === current.assignedTo) && <option value={current.assignedTo}>{current.assigneeName}</option>}</select></label>
            </div>
            <div>
              <span className={labelClass}>Notes</span>
              <ul className="space-y-1.5 text-sm">
                {notes.filter((item) => item.enquiryId === current.id).map((item) => <li key={item.id} className="rounded-md bg-bg px-3 py-2"><p className="whitespace-pre-wrap">{item.body}</p><p className="text-xs text-text-muted">{item.author ?? 'Someone'} · {new Date(item.createdAt).toLocaleString('en-GB')}</p></li>)}
              </ul>
              <form className="mt-2 flex gap-2" onSubmit={(event) => { event.preventDefault(); if (note.trim()) void run(async () => { await callApi(`${api}/enquiries/${current.id}/notes`, { method: 'POST', body: JSON.stringify({ body: note }) }); setNote('') }) }}>
                <input value={note} onChange={(event) => setNote(event.target.value)} placeholder="Add a note, e.g. called, booked for 12 Jan" className={inputClass} aria-label="New note" />
                <button type="submit" className={buttonClass} disabled={busy || !note.trim()}>Add</button>
              </form>
            </div>
            {canAdmin && <div className="border-t border-border pt-3">
              <button type="button" className={`${buttonClass} text-red-700`} disabled={busy} onClick={() => { if (window.confirm(`Delete ${current.name}'s enquiry and notes permanently? Use this for a deletion request. This cannot be undone.`)) void run(async () => { await callApi(`${api}/enquiries/${current.id}`, { method: 'DELETE' }); setSelected(null) }) }}><MorphIcon icon={Trash2} className="h-4 w-4" />Delete personal data</button>
            </div>}
          </section>}

          {canAdmin && config && <section className="space-y-3 rounded-card border border-border bg-surface p-4">
            <h2 className="text-sm font-semibold">Settings</h2>
            <label className="block"><span className={labelClass}>Owner of enquiries with no clinic (and of clinics with no sales person)</span>
              <select value={config.fallbackOwnerId ?? ''} disabled={busy} onChange={(event) => { const value = event.target.value ? Number(event.target.value) : null; setConfig({ ...config, fallbackOwnerId: value }); void run(() => callApi(`${api}/settings`, { method: 'PATCH', body: JSON.stringify({ fallbackOwnerId: value }) })) }} className={inputClass}>
                <option value="">Not set</option>{assignees.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <label className="block"><span className={labelClass}>Delete enquiries after (months)</span>
              <input type="number" min={1} max={120} value={config.retentionMonths} onChange={(event) => setConfig({ ...config, retentionMonths: Number(event.target.value) })} onBlur={() => void run(() => callApi(`${api}/settings`, { method: 'PATCH', body: JSON.stringify({ retentionMonths: config.retentionMonths }) }))} className={inputClass.replace("w-full", "w-28")} />
            </label>
            <p className="text-xs text-text-muted">The clinic and the owner are emailed for each enquiry. Owners get a daily reminder for enquiries still New after 2 working days.</p>
          </section>}
        </div>
      </div>
    </section>
  )
}
