'use client'

import { useMemo, useState } from 'react'
import dynamic from 'next/dynamic'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { upload } from '@vercel/blob/client'
import { ArrowLeft, ImagePlus, MapPinned, Plus, Trash2, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import type { ClinicClosure, ClinicHoursRange, ClinicListing } from '@/lib/db/schema'
import {
  CLINIC_COUNTRIES, CLINIC_LANGUAGES, CLINIC_PARTNER_LEVELS, CLINIC_TREATMENTS, DEFAULT_TIMEZONE, formatAddress, publishBlockers, TREATMENT_LABEL,
  type ListingFlag,
} from '@/lib/clinicLocator/locator'
import { buttonClass, callApi, FlagPill, formatDate, inputClass, labelClass, primaryButtonClass, StatusPill, useLocatorApi } from './shared'

const ClinicMap = dynamic(() => import('./ClinicMap').then((module) => module.ClinicMap), { ssr: false, loading: () => <div className="h-64 animate-pulse rounded-card bg-bg" /> })

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_ORDER = [1, 2, 3, 4, 5, 6, 0]
const LANGUAGE_LABEL: Record<string, string> = { en: 'English', zh: 'Chinese', ms: 'Malay', ta: 'Tamil', id: 'Indonesian', th: 'Thai', vi: 'Vietnamese', ja: 'Japanese', ko: 'Korean', hi: 'Hindi', tl: 'Filipino', es: 'Spanish', fr: 'French', de: 'German' }

export interface EditorDoctor { doctorId: number; accountName: string; clinicName: string | null; address: string | null; showPublicly: boolean; publicName: string | null; publicTitle: string | null; photoUrl: string | null }

export interface EditorData {
  listing: Omit<ClinicListing, 'consentAt' | 'lastVerifiedAt' | 'reviewRequestedAt' | 'publishedAt' | 'createdAt' | 'updatedAt'> & { consentAt: string | null; lastVerifiedAt: string | null; reviewRequestedAt: string | null; publishedAt: string | null; createdAt: string; updatedAt: string }
  flags: ListingFlag[]
  orders12: number
  lastOrderAt: string | null
  suggestedLevel: string
  ownerSalesName: string | null
  doctors: EditorDoctor[]
  events: { action: string; detail: string | null; createdAt: string; actor: string | null }[]
  consentByName: string | null
}

type Form = {
  name: string; slug: string; addressLine1: string; addressLine2: string; city: string; state: string; postcode: string; country: string; countryCode: string
  lat: number | null; lng: number | null; phone: string; whatsapp: string; email: string; website: string; bookingUrl: string
  hours: ClinicHoursRange[]; closures: ClinicClosure[]; timezone: string; treatments: string[]; hasScanner: boolean; languages: string[]
  partnerLevel: string; featured: boolean; description: string; logoUrl: string; photos: string[]; salesId: number | null; internalNotes: string
  doctors: EditorDoctor[]
}

function toForm(data: EditorData): Form {
  const l = data.listing
  return {
    name: l.name, slug: l.slug, addressLine1: l.addressLine1 ?? '', addressLine2: l.addressLine2 ?? '', city: l.city ?? '', state: l.state ?? '', postcode: l.postcode ?? '',
    country: l.country ?? '', countryCode: l.countryCode ?? '', lat: l.lat, lng: l.lng, phone: l.phone ?? '', whatsapp: l.whatsapp ?? '', email: l.email ?? '',
    website: l.website ?? '', bookingUrl: l.bookingUrl ?? '', hours: l.hours, closures: l.closures, timezone: l.timezone ?? '', treatments: l.treatments,
    hasScanner: l.hasScanner, languages: l.languages, partnerLevel: l.partnerLevel ?? '', featured: l.featured, description: l.description ?? '', logoUrl: l.logoUrl ?? '',
    photos: l.photos, salesId: l.salesId, internalNotes: l.internalNotes ?? '', doctors: data.doctors,
  }
}

async function uploadImage(file: File) {
  if (!file.type.startsWith('image/')) throw new Error('Choose a JPG, PNG or WebP image.')
  if (file.size > 8 * 1024 * 1024) throw new Error('Images must be under 8 MB.')
  const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, '_') || 'photo.jpg'
  const blob = await upload(`clinic-listings/${safe}`, file, { access: 'public', handleUploadUrl: '/api/upload', contentType: file.type })
  return blob.url
}

export function ListingEditor({ data, canPublish, linkable, salesPeople, geocodingReady, basePath = '/admin/clinic-locator' }: {
  data: EditorData
  canPublish: boolean
  linkable: { id: number; name: string; clinicName: string | null; city: string | null }[]
  salesPeople: { id: number; name: string; role: string }[]
  geocodingReady: boolean
  basePath?: string
}) {
  const api = useLocatorApi()
  const router = useRouter()
  const [form, setForm] = useState<Form>(() => toForm(data))
  const [pinMoved, setPinMoved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'error' | 'ok'; text: string } | null>(null)
  const [consent, setConsent] = useState({ consentAt: new Date().toISOString().slice(0, 10), consentMethod: 'Email', consentNote: '' })
  const [addDoctor, setAddDoctor] = useState('')
  const listing = data.listing

  const set = <K extends keyof Form>(key: K, value: Form[K]) => { setForm((current) => ({ ...current, [key]: value })); setDirty(true) }
  const toggle = (key: 'treatments' | 'languages', value: string) => set(key, form[key].includes(value) ? form[key].filter((item) => item !== value) : [...form[key], value])
  const blockers = useMemo(() => publishBlockers({ name: form.name, addressLine1: form.addressLine1, city: form.city, countryCode: form.countryCode || null, lat: form.lat, lng: form.lng, consentAt: listing.consentAt ? new Date(listing.consentAt) : null }), [form, listing.consentAt])

  const run = async (work: () => Promise<unknown>, ok?: string) => {
    setSaving(true)
    setNotice(null)
    try {
      await work()
      if (ok) setNotice({ tone: 'ok', text: ok })
      router.refresh()
      return true
    } catch (error) {
      setNotice({ tone: 'error', text: (error as Error).message })
      return false
    } finally {
      setSaving(false)
    }
  }

  const payload = (markVerified = false) => {
    const text = (value: string) => value.trim() || null
    return {
      name: form.name, slug: form.slug, addressLine1: text(form.addressLine1), addressLine2: text(form.addressLine2), city: text(form.city), state: text(form.state),
      postcode: text(form.postcode), country: text(form.country), countryCode: form.countryCode || null, lat: form.lat, lng: form.lng, pinMoved,
      phone: text(form.phone), whatsapp: text(form.whatsapp), email: text(form.email), website: text(form.website), bookingUrl: text(form.bookingUrl),
      hours: form.hours, closures: form.closures, timezone: text(form.timezone), treatments: form.treatments, hasScanner: form.hasScanner, languages: form.languages,
      description: text(form.description), logoUrl: text(form.logoUrl), photos: form.photos, internalNotes: text(form.internalNotes),
      doctors: form.doctors.map((doctor) => ({ doctorId: doctor.doctorId, showPublicly: doctor.showPublicly, publicName: doctor.publicName, publicTitle: doctor.publicTitle, photoUrl: doctor.photoUrl })),
      ...(canPublish ? { partnerLevel: form.partnerLevel || null, featured: form.featured, salesId: form.salesId } : {}),
      ...(markVerified ? { markVerified: true } : {}),
    }
  }

  const save = (markVerified = false) => run(async () => {
    await callApi(`${api}/listings/${listing.id}`, { method: 'PATCH', body: JSON.stringify(payload(markVerified)) })
    setDirty(false)
    setPinMoved(false)
  }, markVerified ? 'Saved and marked as checked today.' : 'Saved.')

  const action = (name: 'publish' | 'hide' | 'draft' | 'request_review' | 'clear_consent', ok: string) => run(async () => {
    if (dirty) await callApi(`${api}/listings/${listing.id}`, { method: 'PATCH', body: JSON.stringify(payload()) })
    setDirty(false)
    await callApi(`${api}/listings/${listing.id}`, { method: 'POST', body: JSON.stringify({ action: name }) })
  }, ok)

  const locate = () => run(async () => {
    const result = await callApi<{ lat: number; lng: number; accuracy: string }>(`${api}/geocode`, { method: 'POST', body: JSON.stringify({ address: formatAddress({ ...form, countryCode: form.countryCode || null }), countryCode: form.countryCode || null }) })
    setForm((current) => ({ ...current, lat: Number(result.lat.toFixed(6)), lng: Number(result.lng.toFixed(6)) }))
    setPinMoved(true)
    setDirty(true)
  }, 'Found. Check the pin and drag it if needed, then save.')

  const addImages = async (files: FileList | null, target: 'photos' | 'logo') => {
    if (!files?.length) return
    await run(async () => {
      const urls: string[] = []
      for (const file of Array.from(files).slice(0, target === 'logo' ? 1 : 12 - form.photos.length)) urls.push(await uploadImage(file))
      if (target === 'logo') set('logoUrl', urls[0])
      else set('photos', [...form.photos, ...urls])
    })
  }

  const setHours = (day: number, index: number, key: 'open' | 'close', value: string) => {
    const ranges = form.hours.filter((range) => range.day === day)
    const others = form.hours.filter((range) => range.day !== day)
    set('hours', [...others, ...ranges.map((range, at) => (at === index ? { ...range, [key]: value } : range))])
  }
  const copyWeekdays = () => {
    const monday = form.hours.filter((range) => range.day === 1)
    set('hours', [...form.hours.filter((range) => range.day === 0 || range.day === 6 || range.day === 1), ...[2, 3, 4, 5].flatMap((day) => monday.map((range) => ({ ...range, day })))])
  }

  const preview = (
    <div className="w-full max-w-sm rounded-card border border-border bg-surface p-3 shadow-sm">
      <div className="flex gap-3">
        <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-bg">{(form.photos[0] || form.logoUrl) && /* eslint-disable-next-line @next/next/no-img-element */ <img src={form.photos[0] || form.logoUrl} alt="" className="h-full w-full object-cover" />}</div>
        <div className="min-w-0">
          <p className="truncate font-semibold text-text">{form.name || 'Clinic name'}</p>
          {form.partnerLevel && <span className="mt-0.5 inline-block rounded-full bg-orange-50 px-2 py-0.5 text-xs font-medium capitalize text-orange-800">{form.partnerLevel} partner</span>}
          <p className="mt-1 text-xs text-text-muted">{[form.addressLine1, form.city].filter(Boolean).join(', ') || 'Address'}</p>
        </div>
      </div>
      <p className="mt-2 text-xs text-text-muted">{form.treatments.map((code) => TREATMENT_LABEL[code as keyof typeof TREATMENT_LABEL]).join(' · ') || 'No treatments chosen'}{form.hasScanner ? ' · iScan on site' : ''}</p>
      <div className="mt-2 flex flex-wrap gap-1 text-xs">{form.phone && <span className="rounded border border-border px-2 py-0.5">Call</span>}{form.whatsapp && <span className="rounded border border-border px-2 py-0.5">WhatsApp</span>}<span className="rounded border border-border px-2 py-0.5">Directions</span><span className="rounded bg-primary px-2 py-0.5 text-white">{form.bookingUrl ? 'Book' : 'Contact clinic'}</span></div>
      {form.doctors.some((doctor) => doctor.showPublicly) && <p className="mt-2 text-xs text-text-muted">{form.doctors.filter((doctor) => doctor.showPublicly).map((doctor) => doctor.publicName || doctor.accountName).join(', ')}</p>}
    </div>
  )

  const section = 'space-y-3 rounded-card border border-border bg-surface p-4'
  const field = (key: keyof Form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block"><span className={labelClass}>{label}</span><input value={String(form[key] ?? '')} onChange={(event) => set(key, event.target.value as never)} className={inputClass} {...props} /></label>
  )

  return (
    <section className="space-y-4 pb-24">
      <header className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div>
          <Link href={basePath} className="inline-flex items-center gap-1 text-sm text-text-muted hover:text-text"><MorphIcon icon={ArrowLeft} className="h-4 w-4" />Listings</Link>
          <h1 className="mt-1 flex flex-wrap items-center gap-2 text-xl font-semibold text-text">{form.name || 'Untitled clinic'} <StatusPill status={listing.status} /></h1>
          <div className="mt-1 flex flex-wrap gap-1">{data.flags.map((flag) => <FlagPill key={flag} flag={flag} />)}</div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className={buttonClass} disabled={saving} onClick={() => void save(true)} title="Hours and phone numbers were checked with the clinic today">Save and mark checked</button>
          <button type="button" className={buttonClass} disabled={saving} onClick={() => void save()}>Save</button>
          {canPublish
            ? listing.status === 'published'
              ? <button type="button" className={buttonClass} disabled={saving} onClick={() => void action('hide', 'Hidden from the website.')}>Hide from website</button>
              : <button type="button" className={primaryButtonClass} disabled={saving || blockers.length > 0} title={blockers.join(' ')} onClick={() => void action('publish', 'Published. The website updates within 15 minutes.')}>Publish</button>
            : listing.status !== 'published' && <button type="button" className={primaryButtonClass} disabled={saving || Boolean(listing.reviewRequestedAt)} onClick={() => void action('request_review', 'An admin has been asked to publish this listing.')}>{listing.reviewRequestedAt ? 'Publish requested' : 'Request publishing'}</button>}
        </div>
      </header>

      {notice && <div role="status" className={`rounded-card border px-3 py-2 text-sm ${notice.tone === 'error' ? 'border-red-200 bg-red-50 text-red-800' : 'border-green-200 bg-green-50 text-green-800'}`}>{notice.text}</div>}
      {listing.status !== 'published' && blockers.length > 0 && <div className="rounded-card border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"><p className="font-medium">Before publishing:</p><ul className="list-disc pl-5">{blockers.map((blocker) => <li key={blocker}>{blocker}</li>)}</ul></div>}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <section className={section}>
            <h2 className="text-sm font-semibold">Clinic</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {field('name', 'Name (one physical branch)', { maxLength: 160 })}
              <label className="block"><span className={labelClass}>URL slug</span><input value={form.slug} onChange={(event) => set('slug', event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'))} className={inputClass} /><span className="mt-1 block text-xs text-text-muted">thebrightark.com/find-a-clinic/…/{form.slug}{listing.status === 'published' && form.slug !== listing.slug ? ' · changing it breaks old links' : ''}</span></label>
            </div>
            <label className="block"><span className={labelClass}>Short description (public)</span><textarea value={form.description} onChange={(event) => set('description', event.target.value)} maxLength={1200} rows={3} className={`${inputClass} h-auto py-2`} /></label>
          </section>

          <section className={section}>
            <div className="flex items-center justify-between gap-2"><h2 className="text-sm font-semibold">Public address</h2><span className="text-xs text-text-muted">Shown on the website; not the lab delivery address</span></div>
            <div className="grid gap-3 sm:grid-cols-2">
              {field('addressLine1', 'Address line 1')}
              {field('addressLine2', 'Address line 2 (unit, floor)')}
              {field('city', 'City')}
              {field('state', 'State / province')}
              {field('postcode', 'Postcode')}
              <label className="block"><span className={labelClass}>Country</span>
                <select value={form.countryCode} onChange={(event) => { const code = event.target.value; setForm((current) => ({ ...current, countryCode: code, country: CLINIC_COUNTRIES[code] ?? current.country, timezone: current.timezone || DEFAULT_TIMEZONE[code] || '' })); setDirty(true) }} className={inputClass}>
                  <option value="">Choose…</option>
                  {Object.entries(CLINIC_COUNTRIES).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
                  {form.countryCode && !CLINIC_COUNTRIES[form.countryCode] && <option value={form.countryCode}>{form.country || form.countryCode}</option>}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className={buttonClass} disabled={saving || !geocodingReady} title={geocodingReady ? undefined : 'Address lookup is not configured yet'} onClick={() => void locate()}><MorphIcon icon={MapPinned} className="h-4 w-4" />Find on map</button>
              <span className="text-xs text-text-muted">{form.lat !== null && form.lng !== null ? `${form.lat.toFixed(5)}, ${form.lng.toFixed(5)} · ${pinMoved ? 'pin moved (saved with the listing)' : listing.geocodeStatus === 'manual' ? 'placed by staff' : listing.geocodeAccuracy ? `found by address (${listing.geocodeAccuracy.toLowerCase().replace('_', ' ')})` : 'set'}` : geocodingReady ? 'No pin yet: Find on map, or click the map to place it.' : 'Click the map to place the pin.'}</span>
            </div>
            <ClinicMap pin={form.lat !== null && form.lng !== null ? { lat: form.lat, lng: form.lng } : null} onPinMove={(position) => { setForm((current) => ({ ...current, ...position })); setPinMoved(true); setDirty(true) }} className="h-72" />
            <p className="text-xs text-text-muted">Saving a changed address looks it up again unless you moved the pin.</p>
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Contact (public)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {field('phone', 'Phone, with country code', { type: 'tel', placeholder: '+65 6123 4567' })}
              {field('whatsapp', 'WhatsApp', { type: 'tel', placeholder: '+65 9123 4567' })}
              {field('email', 'Enquiry email (gets website enquiries)', { type: 'email' })}
              {field('website', 'Website', { type: 'url', placeholder: 'https://' })}
              {field('bookingUrl', 'Booking link (optional: replaces the form)', { type: 'url', placeholder: 'https://' })}
              {field('timezone', 'Time zone', { placeholder: 'Asia/Singapore' })}
            </div>
          </section>

          <section className={section}>
            <div className="flex items-center justify-between"><h2 className="text-sm font-semibold">Opening hours</h2><button type="button" className="text-xs text-text-muted underline hover:text-text" onClick={copyWeekdays}>Copy Monday to Tue–Fri</button></div>
            <div className="divide-y divide-border">
              {DAY_ORDER.map((day) => {
                const ranges = form.hours.filter((range) => range.day === day)
                return (
                  <div key={day} className="flex flex-wrap items-center gap-2 py-2">
                    <span className="w-24 text-sm">{DAYS[day]}</span>
                    {ranges.length === 0 && <span className="text-sm text-text-muted">Closed</span>}
                    {ranges.map((range, index) => (
                      <span key={index} className="inline-flex items-center gap-1">
                        <input type="time" aria-label={`${DAYS[day]} opens`} value={range.open} onChange={(event) => setHours(day, index, 'open', event.target.value)} className={`${inputClass} w-28`} />
                        <span className="text-text-muted">–</span>
                        <input type="time" aria-label={`${DAYS[day]} closes`} value={range.close} onChange={(event) => setHours(day, index, 'close', event.target.value)} className={`${inputClass} w-28`} />
                        <button type="button" aria-label={`Remove ${DAYS[day]} time range`} className="grid h-8 w-8 place-items-center rounded-card text-text-muted hover:bg-bg" onClick={() => set('hours', form.hours.filter((item) => item !== range))}><MorphIcon icon={X} className="h-4 w-4" /></button>
                      </span>
                    ))}
                    <button type="button" className="text-xs text-text-muted underline hover:text-text" onClick={() => set('hours', [...form.hours, { day, open: ranges.length ? '14:00' : '09:00', close: ranges.length ? '18:00' : '13:00' }])}>{ranges.length ? 'Add range' : 'Add hours'}</button>
                  </div>
                )
              })}
            </div>
            <div>
              <span className={labelClass}>Special closures (public holidays)</span>
              <div className="space-y-2">
                {form.closures.map((closure, index) => (
                  <div key={index} className="flex gap-2">
                    <input type="date" aria-label="Closure date" value={closure.date} onChange={(event) => set('closures', form.closures.map((item, at) => (at === index ? { ...item, date: event.target.value } : item)))} className={`${inputClass} w-44`} />
                    <input aria-label="Closure note" value={closure.note ?? ''} placeholder="e.g. New Year's Day" onChange={(event) => set('closures', form.closures.map((item, at) => (at === index ? { ...item, note: event.target.value } : item)))} className={inputClass} />
                    <button type="button" aria-label="Remove closure" className="grid h-9 w-9 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg" onClick={() => set('closures', form.closures.filter((_, at) => at !== index))}><MorphIcon icon={X} className="h-4 w-4" /></button>
                  </div>
                ))}
                <button type="button" className={buttonClass} onClick={() => set('closures', [...form.closures, { date: new Date().toISOString().slice(0, 10), note: null }])}><MorphIcon icon={Plus} className="h-4 w-4" />Add closure</button>
              </div>
            </div>
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Treatments and languages</h2>
            <div className="flex flex-wrap gap-2">
              {CLINIC_TREATMENTS.map((code) => <button key={code} type="button" aria-pressed={form.treatments.includes(code)} onClick={() => toggle('treatments', code)} className={`h-9 rounded-full border px-3 text-sm ${form.treatments.includes(code) ? 'border-text bg-text text-white' : 'border-border hover:bg-bg'}`}>{TREATMENT_LABEL[code]}</button>)}
              <label className="inline-flex h-9 items-center gap-2 rounded-full border border-border px-3 text-sm"><input type="checkbox" checked={form.hasScanner} onChange={(event) => set('hasScanner', event.target.checked)} />BrightArk iScan on site</label>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {CLINIC_LANGUAGES.map((code) => <button key={code} type="button" aria-pressed={form.languages.includes(code)} onClick={() => toggle('languages', code)} className={`h-8 rounded-full border px-3 text-xs ${form.languages.includes(code) ? 'border-text bg-text text-white' : 'border-border hover:bg-bg'}`}>{LANGUAGE_LABEL[code]}</button>)}
            </div>
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Photos and logo (public)</h2>
            <div className="flex flex-wrap gap-2">
              {form.photos.map((url, index) => (
                <div key={url} className="group relative h-20 w-28 overflow-hidden rounded-md border border-border bg-bg">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`Photo ${index + 1}`} className="h-full w-full object-cover" />
                  <div className="absolute inset-x-0 bottom-0 flex justify-between bg-black/50 px-1 text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
                    <button type="button" aria-label="Move earlier" disabled={index === 0} onClick={() => { const next = [...form.photos]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; set('photos', next) }} className="px-1 text-xs disabled:opacity-30">◀</button>
                    <button type="button" aria-label="Remove photo" onClick={() => set('photos', form.photos.filter((item) => item !== url))}><MorphIcon icon={Trash2} className="h-3.5 w-3.5" /></button>
                    <button type="button" aria-label="Move later" disabled={index === form.photos.length - 1} onClick={() => { const next = [...form.photos]; [next[index + 1], next[index]] = [next[index], next[index + 1]]; set('photos', next) }} className="px-1 text-xs disabled:opacity-30">▶</button>
                  </div>
                </div>
              ))}
              {form.photos.length < 12 && <label className="grid h-20 w-28 cursor-pointer place-items-center rounded-md border border-dashed border-border text-text-muted hover:bg-bg"><MorphIcon icon={ImagePlus} className="h-5 w-5" /><span className="sr-only">Add photos</span><input type="file" accept="image/jpeg,image/png,image/webp" multiple className="hidden" onChange={(event) => void addImages(event.target.files, 'photos')} /></label>}
            </div>
            <div className="flex items-center gap-3">
              <div className="grid h-14 w-14 place-items-center overflow-hidden rounded-md border border-border bg-bg">{/* eslint-disable-next-line @next/next/no-img-element */}{form.logoUrl ? <img src={form.logoUrl} alt="Logo" className="h-full w-full object-contain" /> : <span className="text-xs text-text-muted">Logo</span>}</div>
              <label className={`${buttonClass} cursor-pointer`}>Upload logo<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={(event) => void addImages(event.target.files, 'logo')} /></label>
              {form.logoUrl && <button type="button" className="text-xs underline" onClick={() => set('logoUrl', '')}>Remove</button>}
            </div>
            <p className="text-xs text-text-muted">Use photos the clinic has agreed to show. First photo is the card image.</p>
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Doctors at this clinic</h2>
            <p className="text-xs text-text-muted">Linked accounts give order activity and the sales assignment. A doctor is named on the website only if you tick “Show”, with their agreement.</p>
            <ul className="divide-y divide-border">
              {form.doctors.map((doctor, index) => (
                <li key={doctor.doctorId} className="grid gap-2 py-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-medium">{doctor.accountName}</p>
                    <p className="truncate text-xs text-text-muted">{[doctor.clinicName, doctor.address].filter(Boolean).join(' · ')}</p>
                    {doctor.showPublicly && <div className="mt-1 grid gap-2 sm:grid-cols-2">
                      <input aria-label="Public name" placeholder={doctor.accountName} value={doctor.publicName ?? ''} onChange={(event) => set('doctors', form.doctors.map((item, at) => (at === index ? { ...item, publicName: event.target.value || null } : item)))} className={inputClass} />
                      <input aria-label="Public title" placeholder="Title, e.g. Orthodontist" value={doctor.publicTitle ?? ''} onChange={(event) => set('doctors', form.doctors.map((item, at) => (at === index ? { ...item, publicTitle: event.target.value || null } : item)))} className={inputClass} />
                    </div>}
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-sm"><input type="checkbox" checked={doctor.showPublicly} onChange={(event) => set('doctors', form.doctors.map((item, at) => (at === index ? { ...item, showPublicly: event.target.checked } : item)))} />Show</label>
                    <button type="button" aria-label={`Unlink ${doctor.accountName}`} className="grid h-8 w-8 place-items-center rounded-card text-text-muted hover:bg-bg" onClick={() => set('doctors', form.doctors.filter((item) => item.doctorId !== doctor.doctorId))}><MorphIcon icon={X} className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <select aria-label="Link a doctor account" value={addDoctor} onChange={(event) => setAddDoctor(event.target.value)} className={inputClass}>
                <option value="">Link a doctor account…</option>
                {linkable.filter((doctor) => !form.doctors.some((item) => item.doctorId === doctor.id)).map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}{doctor.clinicName ? ` · ${doctor.clinicName}` : ''}{doctor.city ? ` · ${doctor.city}` : ''}</option>)}
              </select>
              <button type="button" className={buttonClass} disabled={!addDoctor} onClick={() => { const doctor = linkable.find((item) => item.id === Number(addDoctor)); if (doctor) set('doctors', [...form.doctors, { doctorId: doctor.id, accountName: doctor.name, clinicName: doctor.clinicName, address: null, showPublicly: false, publicName: null, publicTitle: null, photoUrl: null }]); setAddDoctor('') }}>Link</button>
            </div>
          </section>
        </div>

        <aside className="space-y-4">
          <section className={section}>
            <h2 className="text-sm font-semibold">Card preview</h2>
            {preview}
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Internal (never shown on the website)</h2>
            <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 text-sm">
              <dt className="text-text-muted">Orders, 12 months</dt><dd>{data.orders12} · last {formatDate(data.lastOrderAt)}</dd>
              <dt className="text-text-muted">Last checked</dt><dd>{formatDate(listing.lastVerifiedAt)}</dd>
              <dt className="text-text-muted">Published</dt><dd>{formatDate(listing.publishedAt)}</dd>
            </dl>
            <label className="block"><span className={labelClass}>Sales person</span>
              <select value={form.salesId ?? ''} disabled={!canPublish} onChange={(event) => set('salesId', event.target.value ? Number(event.target.value) : null)} className={inputClass}>
                <option value="">From doctor assignment{data.ownerSalesName && !form.salesId ? ` (${data.ownerSalesName})` : ''}</option>
                {salesPeople.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
              </select>
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block"><span className={labelClass}>Partner level</span>
                <select value={form.partnerLevel} disabled={!canPublish} onChange={(event) => set('partnerLevel', event.target.value)} className={`${inputClass} capitalize`}>
                  <option value="">None</option>
                  {CLINIC_PARTNER_LEVELS.map((level) => <option key={level} value={level}>{level}</option>)}
                </select>
                <span className="mt-1 block text-xs text-text-muted">Suggested: <button type="button" disabled={!canPublish} className="capitalize underline disabled:no-underline" onClick={() => set('partnerLevel', data.suggestedLevel)}>{data.suggestedLevel}</button></span>
              </label>
              <label className="mt-6 inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={form.featured} disabled={!canPublish} onChange={(event) => set('featured', event.target.checked)} />Featured</label>
            </div>
            <label className="block"><span className={labelClass}>Internal notes</span><textarea value={form.internalNotes} onChange={(event) => set('internalNotes', event.target.value)} rows={3} className={`${inputClass} h-auto py-2`} /></label>
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">Consent to be listed</h2>
            {listing.consentAt
              ? <div className="text-sm"><p>Agreed {formatDate(listing.consentAt)} · {listing.consentMethod}</p><p className="text-text-muted">Recorded by {data.consentByName ?? 'unknown'}{listing.consentNote ? ` · ${listing.consentNote}` : ''}</p>
                {canPublish && <button type="button" className="mt-2 text-xs text-red-700 underline" disabled={saving} onClick={() => { if (window.confirm('Withdraw consent? A published listing is hidden from the website at once.')) void action('clear_consent', 'Consent withdrawn.') }}>Record withdrawal</button>}</div>
              : canPublish
                ? <div className="space-y-2">
                    <p className="text-sm text-text-muted">Record when and how the clinic agreed. You are recorded as the person who confirmed it.</p>
                    <div className="grid grid-cols-2 gap-2">
                      <label><span className={labelClass}>Date agreed</span><input type="date" value={consent.consentAt} max={new Date().toISOString().slice(0, 10)} onChange={(event) => setConsent({ ...consent, consentAt: event.target.value })} className={inputClass} /></label>
                      <label><span className={labelClass}>How</span><select value={consent.consentMethod} onChange={(event) => setConsent({ ...consent, consentMethod: event.target.value })} className={inputClass}>{['Email', 'WhatsApp', 'Signed form', 'In person', 'Phone'].map((method) => <option key={method}>{method}</option>)}</select></label>
                    </div>
                    <input aria-label="Consent note" placeholder="Note, e.g. email from Dr Tan on 3 Jan" value={consent.consentNote} onChange={(event) => setConsent({ ...consent, consentNote: event.target.value })} className={inputClass} />
                    <button type="button" className={buttonClass} disabled={saving} onClick={() => void run(() => callApi(`${api}/listings/${listing.id}/consent`, { method: 'POST', body: JSON.stringify(consent) }), 'Consent recorded.')}>Record consent</button>
                  </div>
                : <p className="text-sm text-text-muted">Not recorded. Get the clinic’s agreement in writing and ask an admin to record it.</p>}
          </section>

          <section className={section}>
            <h2 className="text-sm font-semibold">History</h2>
            <ul className="space-y-1 text-xs text-text-muted">
              {data.events.length === 0 && <li>No changes yet.</li>}
              {data.events.map((event, index) => <li key={index}><span className="text-text">{event.action.replace(/_/g, ' ')}</span>{event.detail ? ` · ${event.detail}` : ''} · {event.actor ?? 'system'} · {formatDate(event.createdAt)}</li>)}
            </ul>
            {canPublish && <div className="flex flex-wrap gap-2 border-t border-border pt-3">
              {listing.status === 'hidden' && <button type="button" className={buttonClass} disabled={saving} onClick={() => void action('draft', 'Moved back to draft.')}>Back to draft</button>}
              <button type="button" className={`${buttonClass} text-red-700`} disabled={saving} onClick={() => { if (window.confirm(`Delete “${listing.name}” permanently? This cannot be undone. Enquiries already received are kept without a clinic.`)) void run(async () => { await callApi(`${api}/listings/${listing.id}`, { method: 'DELETE' }); router.push(basePath) }) }}><MorphIcon icon={Trash2} className="h-4 w-4" />Delete listing</button>
            </div>}
          </section>
        </aside>
      </div>
      {dirty && <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur md:left-auto md:right-6 md:bottom-6 md:rounded-card md:border md:shadow-lg"><span className="mr-3 text-sm text-text-muted">Unsaved changes</span><button type="button" className={primaryButtonClass} disabled={saving} onClick={() => void save()}>Save</button></div>}
    </section>
  )
}
