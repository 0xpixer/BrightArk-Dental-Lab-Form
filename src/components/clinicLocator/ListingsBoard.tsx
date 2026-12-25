'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Download, FileDown, Plus, Search, Upload } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import type { ClinicCandidate } from '@/lib/clinicLocator/candidates'
import { CLINIC_COUNTRIES, FLAG_LABEL, type ListingFlag } from '@/lib/clinicLocator/locator'
import type { ImportReport } from '@/lib/clinicLocator/mutations'
import type { ListingSummary } from '@/lib/clinicLocator/server'
import { buttonClass, callApi, FlagPill, formatDate, inputClass, LocatorTabs, primaryButtonClass, StatusPill, useLocatorApi } from './shared'

const ClinicMap = dynamic(() => import('./ClinicMap').then((module) => module.ClinicMap), { ssr: false, loading: () => <div className="h-[420px] animate-pulse rounded-card bg-bg" /> })

type View = 'list' | 'candidates' | 'map'

/** Clinic Locator → Listings: every listing in the user's scope, clinic candidates from doctor data, and a map. */
export function ListingsBoard({ listings, canPublish, newEnquiries, basePath = '/admin/clinic-locator' }: { listings: ListingSummary[]; canPublish: boolean; newEnquiries: number; basePath?: string }) {
  const api = useLocatorApi()
  const router = useRouter()
  const [view, setView] = useState<View>('list')
  const [query, setQuery] = useState('')
  const [country, setCountry] = useState('')
  const [status, setStatus] = useState('')
  const [sales, setSales] = useState('')
  const [flag, setFlag] = useState('')
  const [candidates, setCandidates] = useState<ClinicCandidate[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const [report, setReport] = useState<ImportReport | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (view !== 'candidates' || candidates) return
    callApi<{ candidates: ClinicCandidate[] }>(`${api}/candidates`).then((data) => setCandidates(data.candidates)).catch((error) => setMessage({ tone: 'error', text: error.message }))
  }, [view, candidates, api])

  const countries = useMemo(() => [...new Set(listings.map((row) => row.countryCode).filter((value): value is string => Boolean(value)))].sort(), [listings])
  const salesPeople = useMemo(() => [...new Map(listings.filter((row) => row.ownerSalesId).map((row) => [row.ownerSalesId!, row.ownerSalesName ?? `#${row.ownerSalesId}`])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [listings])
  const needle = query.trim().toLowerCase()
  const visible = listings.filter((row) => {
    if (country && row.countryCode !== country) return false
    if (status && row.status !== status) return false
    if (sales && String(row.ownerSalesId) !== sales) return false
    if (flag && !row.flags.includes(flag as ListingFlag)) return false
    if (needle && !`${row.name} ${row.city ?? ''} ${row.doctors.map((doctor) => doctor.name).join(' ')}`.toLowerCase().includes(needle)) return false
    return true
  })
  const counts = { published: listings.filter((row) => row.status === 'published').length, draft: listings.filter((row) => row.status === 'draft').length, hidden: listings.filter((row) => row.status === 'hidden').length }

  const create = async (candidate: ClinicCandidate | null) => {
    const name = candidate?.name ?? window.prompt('Clinic or branch name')?.trim()
    if (!name) return
    setBusy(true)
    try {
      const { id } = await callApi<{ id: string }>(`${api}/listings`, { method: 'POST', body: JSON.stringify(candidate ? { name, doctorIds: candidate.doctors.map((doctor) => doctor.id), address: candidate.address, city: candidate.city, country: candidate.country, phone: candidate.phone } : { name, doctorIds: [] }) })
      router.push(`${basePath}/${id}`)
    } catch (error) {
      setMessage({ tone: 'error', text: (error as Error).message })
      setBusy(false)
    }
  }

  const addToExisting = async (candidate: ClinicCandidate, listingId: string) => {
    if (!listingId) return
    setBusy(true)
    try {
      await callApi(`${api}/listings/${listingId}/doctors`, { method: 'POST', body: JSON.stringify({ doctorIds: candidate.doctors.map((doctor) => doctor.id) }) })
      setCandidates((current) => current?.filter((item) => item.key !== candidate.key) ?? null)
      setMessage({ tone: 'ok', text: `Linked ${candidate.doctors.length} doctor account(s) to ${listings.find((row) => row.id === listingId)?.name}.` })
      router.refresh()
    } catch (error) {
      setMessage({ tone: 'error', text: (error as Error).message })
    } finally {
      setBusy(false)
    }
  }

  const importFile = async (file: File) => {
    setBusy(true)
    setReport(null)
    try {
      const result = await callApi<ImportReport>(`${api}/import`, { method: 'POST', body: await file.text(), headers: { 'Content-Type': 'text/csv' } })
      setReport(result)
      router.refresh()
    } catch (error) {
      setMessage({ tone: 'error', text: (error as Error).message })
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  const viewButton = (value: View, label: string, count?: number) => <button type="button" onClick={() => setView(value)} aria-pressed={view === value} className={`h-9 whitespace-nowrap rounded-md px-3 text-sm font-medium ${view === value ? 'bg-surface text-text shadow-sm' : 'text-text-muted hover:text-text'}`}>{label}{count !== undefined ? <span className="ml-1.5 text-xs text-text-muted">{count}</span> : null}</button>

  return (
    <section className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text">Clinic Locator</h1>
          <p className="mt-1 text-sm text-text-muted">Clinics shown on thebrightark.com/find-a-clinic · {counts.published} published, {counts.draft} draft, {counts.hidden} hidden</p>
        </div>
        <LocatorTabs active="listings" base={basePath} newEnquiries={newEnquiries} />
      </header>

      {message && <div role="status" className={`rounded-card border px-3 py-2 text-sm ${message.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>{message.text} <button type="button" className="ml-2 underline" onClick={() => setMessage(null)}>Dismiss</button></div>}
      {report && <div role="status" className="rounded-card border border-border bg-surface p-3 text-sm">
        <p className="font-medium">Import finished: {report.created} created as drafts, {report.updated} updated, {report.flagged.length} to review.</p>
        {report.flagged.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-text-muted">{report.flagged.map((item) => <li key={`${item.row}-${item.problem}`}>Row {item.row} · {item.name}: {item.problem}</li>)}</ul>}
        <button type="button" className="mt-2 text-xs underline" onClick={() => setReport(null)}>Close</button>
      </div>}

      <section className="space-y-3 rounded-card border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="View" className="inline-flex rounded-card border border-border bg-bg p-1">
            {viewButton('list', 'Listings', listings.length)}
            {viewButton('candidates', 'Candidates', candidates?.length)}
            {viewButton('map', 'Map')}
          </div>
          <span className="flex-1" />
          <a className={buttonClass} href={`${api}/export`}><MorphIcon icon={Download} className="h-4 w-4" />Export CSV</a>
          {canPublish && <>
            <a className={buttonClass} href={`${api}/export?template=1`}><MorphIcon icon={FileDown} className="h-4 w-4" />Template</a>
            <button type="button" className={buttonClass} disabled={busy} onClick={() => fileInput.current?.click()}><MorphIcon icon={Upload} className="h-4 w-4" />Import CSV</button>
            <input ref={fileInput} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file) }} />
          </>}
          <button type="button" className={primaryButtonClass} disabled={busy} onClick={() => void create(null)}><MorphIcon icon={Plus} className="h-4 w-4" />New listing</button>
        </div>
        {view !== 'candidates' && <div className="grid grid-cols-2 gap-2 lg:grid-cols-5">
          <label className="relative col-span-2 lg:col-span-1">
            <span className="sr-only">Search listings</span>
            <span className="pointer-events-none absolute left-3 top-3 md:top-2.5"><MorphIcon icon={Search} className="h-4 w-4 text-text-muted" /></span>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search clinic, city or doctor" className={`${inputClass} pl-9`} />
          </label>
          <select aria-label="Country" value={country} onChange={(event) => setCountry(event.target.value)} className={inputClass}><option value="">All countries</option>{countries.map((code) => <option key={code} value={code}>{CLINIC_COUNTRIES[code] ?? code}</option>)}</select>
          <select aria-label="Status" value={status} onChange={(event) => setStatus(event.target.value)} className={inputClass}><option value="">All statuses</option><option value="published">Published</option><option value="draft">Draft</option><option value="hidden">Hidden</option></select>
          <select aria-label="Sales person" value={sales} onChange={(event) => setSales(event.target.value)} className={inputClass}><option value="">All sales</option>{salesPeople.map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>
          <select aria-label="Needs attention" value={flag} onChange={(event) => setFlag(event.target.value)} className={inputClass}><option value="">Any flag</option>{(Object.keys(FLAG_LABEL) as ListingFlag[]).map((key) => <option key={key} value={key}>{FLAG_LABEL[key]}</option>)}</select>
        </div>}

        {view === 'list' && <ListingTable rows={visible} basePath={basePath} />}
        {view === 'map' && <div className="space-y-2">
          <ClinicMap points={visible.filter((row) => row.lat !== null && row.lng !== null).map((row) => ({ id: row.id, lat: row.lat!, lng: row.lng!, label: `${row.name} (${row.status})`, tone: row.status as 'published' | 'draft' | 'hidden' }))} onSelect={(id) => router.push(`${basePath}/${id}`)} className="h-[520px]" />
          <p className="text-xs text-text-muted"><span className="text-green-700">●</span> Published <span className="ml-2 text-neutral-500">●</span> Draft <span className="ml-2 text-red-600">●</span> Hidden · {visible.filter((row) => row.lat === null).length} listing(s) without a pin are not shown. Click a pin to open it.</p>
        </div>}
        {view === 'candidates' && <CandidateList candidates={candidates} listings={listings} busy={busy} onCreate={(candidate) => void create(candidate)} onAdd={(candidate, id) => void addToExisting(candidate, id)} />}
      </section>
    </section>
  )
}

function ListingTable({ rows, basePath }: { rows: ListingSummary[]; basePath: string }) {
  if (rows.length === 0) return <p className="py-10 text-center text-sm text-text-muted">No listings match. Create one from the Candidates view, or add a new listing.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px] text-sm">
        <thead><tr className="border-b border-border text-left text-xs text-text-muted">
          <th className="py-2 pr-3 font-medium">Clinic / branch</th><th className="py-2 pr-3 font-medium">City</th><th className="py-2 pr-3 font-medium">Status</th>
          <th className="py-2 pr-3 font-medium">Level</th><th className="py-2 pr-3 font-medium">Orders 12 mo</th><th className="py-2 pr-3 font-medium">Sales</th><th className="py-2 font-medium">Needs attention</th>
        </tr></thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className="border-b border-border last:border-0 hover:bg-bg">
              <td className="py-2.5 pr-3"><Link href={`${basePath}/${row.id}`} className="font-medium text-text hover:underline">{row.name}</Link><div className="text-xs text-text-muted">{row.doctors.length ? row.doctors.map((doctor) => doctor.name).join(', ') : 'No doctor linked'}</div></td>
              <td className="py-2.5 pr-3">{[row.city, row.countryCode].filter(Boolean).join(', ') || '—'}</td>
              <td className="py-2.5 pr-3"><StatusPill status={row.status} /></td>
              <td className="py-2.5 pr-3 capitalize">{row.partnerLevel ?? <span className="text-text-muted">—</span>}{row.partnerLevel && row.partnerLevel !== row.suggestedLevel && <div className="text-xs normal-case text-text-muted">suggested {row.suggestedLevel}</div>}</td>
              <td className="py-2.5 pr-3">{row.orders12}<div className="text-xs text-text-muted">last {formatDate(row.lastOrderAt)}</div></td>
              <td className="py-2.5 pr-3">{row.ownerSalesName ?? <span className="text-text-muted">Unassigned</span>}</td>
              <td className="py-2.5"><div className="flex flex-wrap gap-1">{row.flags.length ? row.flags.map((flag) => <FlagPill key={flag} flag={flag} />) : <span className="text-text-muted">—</span>}</div></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function CandidateList({ candidates, listings, busy, onCreate, onAdd }: { candidates: ClinicCandidate[] | null; listings: ListingSummary[]; busy: boolean; onCreate: (candidate: ClinicCandidate) => void; onAdd: (candidate: ClinicCandidate, listingId: string) => void }) {
  const [filter, setFilter] = useState('')
  if (!candidates) return <p className="py-10 text-center text-sm text-text-muted">Looking through doctor accounts…</p>
  const needle = filter.trim().toLowerCase()
  const shown = candidates.filter((candidate) => !needle || `${candidate.name} ${candidate.address ?? ''} ${candidate.city ?? ''} ${candidate.doctors.map((doctor) => doctor.name).join(' ')}`.toLowerCase().includes(needle))
  return (
    <div className="space-y-3">
      <p className="text-sm text-text-muted">Clinics found in doctor accounts that are not on a listing yet, grouped by similar name and address. Create one listing per physical branch, or add the doctors to an existing listing. The address is copied in as a starting point: delivery addresses are not always the public clinic address, so check it.</p>
      <input type="search" value={filter} onChange={(event) => setFilter(event.target.value)} placeholder="Filter candidates" className={`${inputClass} max-w-sm`} aria-label="Filter candidates" />
      {shown.length === 0 && <p className="py-8 text-center text-sm text-text-muted">No candidates. Every doctor with a clinic is linked to a listing.</p>}
      <ul className="divide-y divide-border">
        {shown.slice(0, 200).map((candidate) => (
          <li key={candidate.key} className="flex flex-col gap-2 py-3 lg:flex-row lg:items-center">
            <div className="min-w-0 flex-1">
              <p className="font-medium text-text">{candidate.name}</p>
              <p className="text-xs text-text-muted">{[candidate.address, candidate.city, candidate.country].filter(Boolean).join(' · ') || 'No address'}{candidate.sources.includes('delivery') && !candidate.sources.includes('account') ? ' · from a delivery address' : ''}</p>
              <p className="text-xs text-text-muted">{candidate.doctors.map((doctor) => doctor.name).join(', ')}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={buttonClass} disabled={busy} onClick={() => onCreate(candidate)}><MorphIcon icon={Plus} className="h-4 w-4" />Create listing</button>
              {listings.length > 0 && <select aria-label={`Add ${candidate.name} to an existing listing`} className={inputClass.replace("w-full", "w-56")} disabled={busy} value="" onChange={(event) => onAdd(candidate, event.target.value)}>
                <option value="">Add to existing listing…</option>
                {listings.map((listing) => <option key={listing.id} value={listing.id}>{listing.name}{listing.city ? ` · ${listing.city}` : ''}</option>)}
              </select>}
            </div>
          </li>
        ))}
      </ul>
      {shown.length > 200 && <p className="text-xs text-text-muted">Showing 200 of {shown.length}; filter to find more.</p>}
    </div>
  )
}
