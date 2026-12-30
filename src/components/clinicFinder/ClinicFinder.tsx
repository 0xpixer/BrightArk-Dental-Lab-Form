'use client'

import { useMemo, useState } from 'react'
import { List, LocateFixed, Map as MapIcon, Search, X } from 'lucide'
import { Icon } from './Icon'
import { countrySlug, distanceKm, groupClinics, matchesQuery, sortClinics, treatmentLabel } from '@/lib/clinicLocator/finder'
import type { PublicClinic } from '@/lib/clinicLocator/locator'
import { ClinicCard } from './ClinicCard'
import { EnquiryForm } from './EnquiryForm'
import { FinderMap } from './FinderMap'

const chip = (active: boolean) => `inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-sm transition-colors duration-brand ${active ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-border bg-surface text-text hover:border-neutral-400'}`

/**
 * Search, filters, "near me" and the list with its map. The visitor's position stays in this browser:
 * distances are worked out here and never sent to the server or to analytics.
 */
export function ClinicFinder({ clinics, initialCountry = '', initialQuery = '', lockCountry = false, humanCheck = true, enquiryEndpoint }: {
  clinics: PublicClinic[]
  initialCountry?: string
  initialQuery?: string
  /** On a country or city page the country is fixed. */
  lockCountry?: boolean
  humanCheck?: boolean
  enquiryEndpoint?: string
}) {
  const countries = useMemo(() => groupClinics(clinics), [clinics])
  const treatments = useMemo(() => [...new Set(clinics.flatMap((clinic) => clinic.treatments))], [clinics])
  const [query, setQuery] = useState(initialQuery)
  const [country, setCountry] = useState(initialCountry)
  const [treatment, setTreatment] = useState('')
  const [scanner, setScanner] = useState(false)
  const [visitor, setVisitor] = useState<{ lat: number; lng: number } | null>(null)
  const [locating, setLocating] = useState(false)
  const [locateError, setLocateError] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [view, setView] = useState<'list' | 'map'>('list')
  const [showForm, setShowForm] = useState(false)

  const results = useMemo(() => {
    const filtered = clinics.filter((clinic) =>
      (!country || countrySlug(clinic) === country)
      && (!treatment || clinic.treatments.includes(treatment))
      && (!scanner || clinic.hasScanner)
      && matchesQuery(clinic, query))
    const withDistance = filtered.map((clinic) => ({ clinic, km: visitor ? distanceKm(visitor, clinic) : null }))
    if (visitor) return withDistance.sort((a, b) => a.km! - b.km!)
    const order = sortClinics(filtered)
    return order.map((clinic) => withDistance.find((item) => item.clinic.id === clinic.id)!)
  }, [clinics, country, treatment, scanner, query, visitor])

  // With no match, still offer the three nearest clinics when we know where the visitor is.
  const nearest = useMemo(() => (results.length || !visitor) ? [] : clinics
    .map((clinic) => ({ clinic, km: distanceKm(visitor, clinic) }))
    .sort((a, b) => a.km - b.km).slice(0, 3), [results.length, visitor, clinics])

  const locate = () => {
    setLocateError('')
    if (!navigator.geolocation) {
      setLocateError('Your browser cannot share your location. Search by city or postcode instead.')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false)
        setVisitor({ lat: position.coords.latitude, lng: position.coords.longitude })
        if (!lockCountry) setCountry('')
      },
      () => {
        setLocating(false)
        setLocateError('We could not get your location. Search by city or postcode instead.')
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    )
  }

  const filtersActive = Boolean(query || (!lockCountry && country) || treatment || scanner)
  const reset = () => {
    setQuery('')
    if (!lockCountry) setCountry('')
    setTreatment('')
    setScanner(false)
  }
  const area = query.trim() || countries.find((item) => item.slug === country)?.name || ''
  const shown = results.length ? results : nearest
  const points = shown.map(({ clinic }) => ({ id: clinic.id, lat: clinic.lat, lng: clinic.lng, label: clinic.name }))

  return (
    <div>
      <div className="rounded-card border border-border bg-surface p-3 shadow-sm sm:p-4">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="relative flex-1">
            <span className="sr-only">Search by clinic, city, area or postcode</span>
            <Icon node={Search} className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="City, area, postcode or clinic name"
              className="h-12 w-full rounded-full border border-border bg-bg pl-10 pr-10 text-[15px] text-text outline-none transition-colors duration-brand focus:border-neutral-900 focus:bg-surface" />
            {query && <button type="button" onClick={() => setQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full p-1 text-text-muted hover:text-text" aria-label="Clear search"><Icon node={X} className="h-4 w-4" /></button>}
          </label>
          <button type="button" onClick={visitor ? () => setVisitor(null) : locate} disabled={locating}
            className={`inline-flex h-12 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition-colors duration-brand disabled:opacity-60 ${visitor ? 'border border-neutral-900 bg-surface text-text' : 'bg-primary text-white hover:bg-orange-600'}`}>
            <Icon node={LocateFixed} className="h-4 w-4" />{locating ? 'Finding you…' : visitor ? 'Sorted by distance · clear' : 'Near me'}
          </button>
        </div>
        <div className="-mx-3 mt-3 flex gap-2 overflow-x-auto px-3 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0 [scrollbar-width:none] [&>*]:shrink-0">
          {!lockCountry && countries.length > 1 && <>
            <button type="button" className={chip(!country)} onClick={() => setCountry('')}>All countries</button>
            {countries.map((item) => <button key={item.slug} type="button" className={chip(country === item.slug)} onClick={() => setCountry(country === item.slug ? '' : item.slug)}>{item.name}</button>)}
            <span className="mx-1 hidden w-px self-stretch bg-border sm:block" aria-hidden />
          </>}
          {treatments.map((code) => <button key={code} type="button" className={chip(treatment === code)} onClick={() => setTreatment(treatment === code ? '' : code)}>{treatmentLabel(code)}</button>)}
          {clinics.some((clinic) => clinic.hasScanner) && <button type="button" className={chip(scanner)} onClick={() => setScanner(!scanner)}>3D scan on site</button>}
        </div>
        {locateError && <p className="mt-2 text-sm text-red-600" role="alert">{locateError}</p>}
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <p className="text-sm text-text-muted" aria-live="polite">
          {results.length ? `${results.length} ${results.length === 1 ? 'clinic' : 'clinics'}${visitor ? ', nearest first' : ''}` : 'No clinic matches your search'}
          {filtersActive && <> · <button type="button" onClick={reset} className="font-medium text-text underline">Clear filters</button></>}
        </p>
        <div className="flex rounded-full border border-border bg-surface p-0.5 lg:hidden">
          <button type="button" onClick={() => setView('list')} className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm ${view === 'list' ? 'bg-neutral-900 text-white' : 'text-text'}`}><Icon node={List} className="h-4 w-4" />List</button>
          <button type="button" onClick={() => setView('map')} className={`inline-flex h-8 items-center gap-1 rounded-full px-3 text-sm ${view === 'map' ? 'bg-neutral-900 text-white' : 'text-text'}`}><Icon node={MapIcon} className="h-4 w-4" />Map</button>
        </div>
      </div>

      <div className="mt-3 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className={`space-y-3 ${view === 'map' ? 'hidden lg:block' : ''}`}>
          {!results.length && (
            <div className="rounded-card border border-dashed border-neutral-300 bg-surface p-5">
              <p className="font-semibold text-text">{nearest.length ? 'No clinic matches, but these are the closest to you' : `We don't have a partner clinic ${area ? `for “${area}”` : 'here'} yet`}</p>
              <p className="mt-1 text-sm text-text-muted">Leave your details and the BrightArk team will help you find a dentist who offers our treatments.</p>
              {!showForm && <button type="button" onClick={() => setShowForm(true)} className="mt-3 inline-flex h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-white hover:bg-orange-600">Ask BrightArk for help</button>}
              {showForm && <div className="mt-4"><EnquiryForm clinicId={null} searchArea={area || null} humanCheck={humanCheck} endpoint={enquiryEndpoint} /></div>}
            </div>
          )}
          {shown.map(({ clinic, km }) => <ClinicCard key={clinic.id} clinic={clinic} distanceKm={km} selected={selected === clinic.id} onSelect={() => setSelected(clinic.id)} />)}
        </div>
        <div className={`${view === 'list' ? 'hidden lg:block' : ''}`}>
          <div className="lg:sticky lg:top-4">
            <FinderMap points={points} selectedId={selected} visitor={visitor} className="h-[60vh] lg:h-[calc(100vh-2rem)] lg:max-h-[720px]"
              onSelect={(id) => {
                setSelected(id)
                document.getElementById(`clinic-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
              }} />
            {/* On phones the list is hidden in map view, so show the clinic whose pin was tapped. */}
            {view === 'map' && shown.filter(({ clinic }) => clinic.id === selected).map(({ clinic, km }) => (
              <div key={clinic.id} className="mt-3 lg:hidden"><ClinicCard clinic={clinic} distanceKm={km} anchor={false} /></div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
