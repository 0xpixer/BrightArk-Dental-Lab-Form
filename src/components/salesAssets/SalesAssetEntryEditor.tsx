'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, BookOpenText, EyeOff, FileText, Link2, Paperclip, Save, Send, Trash2, Upload, X, type IconNode } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { RichTextEditor } from '@/components/academy/RichTextEditor'
import { OTHER_COUNTRIES, PRIORITY_COUNTRIES } from '@/lib/accountLocations'
import type { SalesAssetFile } from '@/lib/db/schema'
import { formatFileSize, type EntryInput, type SalesAssetKind, type SalesAssetStatus } from '@/lib/salesAssets/salesAssets'
import type { SalesAssetsLibrary } from '@/lib/salesAssets/server'
import { uploadSalesAsset } from './uploadSalesAsset'

interface Form {
  sectionId: number; groupId: number | null; kind: SalesAssetKind; title: string; note: string; linkUrl: string
  file: SalesAssetFile | null; bodyHtml: string; secondaryLabel: string; secondaryMode: 'none' | 'link' | 'file'
  secondaryUrl: string; secondaryFile: SalesAssetFile | null; country: string; important: boolean; expired: boolean; markNew: boolean
}

const input = 'h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'
const label = 'mb-1 block text-xs font-semibold text-text-muted'
const KINDS: Array<{ id: SalesAssetKind; label: string; hint: string; icon: IconNode }> = [
  { id: 'file', label: 'File', hint: 'PDF, deck, brochure, logo…', icon: FileText },
  { id: 'link', label: 'Link', hint: 'Google Sheet, video, form…', icon: Link2 },
  { id: 'doc', label: 'Document', hint: 'Write it here', icon: BookOpenText },
]

function toForm(entry: (EntryInput & { id: number }) | null, sectionId: number, groupId: number | null): Form {
  return {
    sectionId: entry?.sectionId ?? sectionId, groupId: entry ? entry.groupId : groupId, kind: entry?.kind ?? 'file',
    title: entry?.title ?? '', note: entry?.note ?? '', linkUrl: entry?.linkUrl ?? '', file: entry?.file ?? null, bodyHtml: entry?.bodyHtml ?? '',
    secondaryLabel: entry?.secondaryLabel ?? '', secondaryMode: entry?.secondaryFile ? 'file' : entry?.secondaryUrl ? 'link' : 'none',
    secondaryUrl: entry?.secondaryUrl ?? '', secondaryFile: entry?.secondaryFile ?? null, country: entry?.country ?? '',
    important: entry?.important ?? false, expired: entry?.expired ?? false, markNew: entry?.markNew ?? false,
  }
}

/** Create or edit one Sales Assets entry: a file, an external link or a rich-text document. */
export function SalesAssetEntryEditor({ entry, library, defaultSectionId, defaultGroupId, uploadAccess }: {
  entry: (EntryInput & { id: number }) | null
  library: Pick<SalesAssetsLibrary, 'sections' | 'groups'>
  defaultSectionId: number
  defaultGroupId: number | null
  uploadAccess: SalesAssetFile['access']
}) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(() => toForm(entry, defaultSectionId, defaultGroupId))
  const [status, setStatus] = useState<SalesAssetStatus>(entry?.status ?? 'draft')
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  // The long country list comes from Intl.DisplayNames, whose names differ between Node and browsers: client only.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const fileInput = useRef<HTMLInputElement>(null)
  const secondaryInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const update = <K extends keyof Form>(key: K, value: Form[K]) => {
    setDirty(true)
    setForm((current) => ({ ...current, [key]: value }))
  }
  const groups = library.groups.filter((group) => group.sectionId === form.sectionId)

  const upload = async (file: File | undefined, slot: 'file' | 'secondaryFile') => {
    if (!file) return
    setSaving(slot)
    setProgress(0)
    setMessage(null)
    try {
      const stored = await uploadSalesAsset(file, uploadAccess, setProgress)
      setDirty(true)
      setForm((current) => ({ ...current, [slot]: stored, ...(slot === 'file' && !current.title ? { title: file.name.replace(/\.[^.]+$/, '') } : {}) }))
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Upload failed.' })
    } finally {
      setSaving(null)
      setProgress(null)
    }
  }

  const save = async (nextStatus: SalesAssetStatus, action: string) => {
    setSaving(action)
    setMessage(null)
    const { secondaryMode, ...rest } = form
    const payload = {
      ...rest,
      country: form.country || null,
      secondaryUrl: secondaryMode === 'link' ? form.secondaryUrl : null,
      secondaryFile: secondaryMode === 'file' ? form.secondaryFile : null,
      secondaryLabel: secondaryMode === 'none' ? null : form.secondaryLabel,
      status: nextStatus,
    }
    try {
      const response = await fetch(entry ? `/api/admin/sales-assets/entries/${entry.id}` : '/api/admin/sales-assets/entries', {
        method: entry ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? 'Could not save the entry.')
      setDirty(false)
      setStatus(nextStatus)
      setMessage({ tone: 'success', text: nextStatus === 'published' ? (status === 'published' ? 'Saved. Sales see the change now.' : 'Published. Sales can see it now.') : status === 'published' ? 'Unpublished. Sales no longer see it.' : 'Draft saved. Only admins can see it.' })
      if (!entry) router.replace(`/admin/sales-assets/entries/${data.entry.id}`)
      else router.refresh()
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Could not save the entry.' })
    } finally {
      setSaving(null)
    }
  }

  const remove = async () => {
    if (!entry || !window.confirm(`Delete “${entry.title}”?${entry.file || entry.secondaryFile ? ' Its uploaded file is deleted too.' : ''} This cannot be undone.`)) return
    setSaving('delete')
    const response = await fetch(`/api/admin/sales-assets/entries/${entry.id}`, { method: 'DELETE' })
    if (!response.ok) {
      setSaving(null)
      return setMessage({ tone: 'error', text: 'Could not delete the entry.' })
    }
    setDirty(false)
    router.replace('/admin/sales-assets')
    router.refresh()
  }

  const busy = saving !== null
  const published = status === 'published'
  return <div className="mx-auto max-w-4xl space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Link href="/admin/sales-assets" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"><MorphIcon icon={ArrowLeft} className="h-4 w-4" />Sales Assets</Link>
        <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold text-text">{entry ? 'Edit entry' : 'New entry'}<span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${published ? 'bg-green-100 text-green-700' : 'bg-neutral-200 text-text-muted'}`}>{published ? 'Published' : 'Draft'}</span>{dirty && <span className="text-xs font-normal text-text-muted">Unsaved changes</span>}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {published
          ? <button type="button" disabled={busy} onClick={() => void save('draft', 'unpublish')} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40"><MorphIcon icon={EyeOff} className="h-4 w-4" />{saving === 'unpublish' ? 'Unpublishing…' : 'Unpublish'}</button>
          : <button type="button" disabled={busy} onClick={() => void save('draft', 'draft')} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40"><MorphIcon icon={Save} className="h-4 w-4" />{saving === 'draft' ? 'Saving…' : 'Save draft'}</button>}
        <button type="button" disabled={busy} onClick={() => void save('published', 'publish')} className="inline-flex h-10 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-[#e06d15] disabled:opacity-40"><MorphIcon icon={published ? Save : Send} className="h-4 w-4" />{saving === 'publish' ? 'Saving…' : published ? 'Save changes' : 'Publish'}</button>
      </div>
    </div>

    {message && <p role={message.tone === 'error' ? 'alert' : 'status'} className={`rounded-card border px-4 py-2.5 text-sm ${message.tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'}`}>{message.text}</p>}

    <section className="space-y-4 rounded-card border border-border bg-surface p-5">
      <fieldset>
        <legend className={label}>Type</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {KINDS.map((kind) => <label key={kind.id} className={`flex cursor-pointer items-start gap-3 rounded-card border p-3 ${form.kind === kind.id ? 'border-text ring-2 ring-text/10' : 'border-border hover:border-text/40'}`}>
            <input type="radio" name="kind" value={kind.id} checked={form.kind === kind.id} onChange={() => update('kind', kind.id)} className="sr-only" />
            <MorphIcon icon={kind.icon} className="mt-0.5 h-4 w-4 text-text-muted" />
            <span><span className="block text-sm font-semibold text-text">{kind.label}</span><span className="block text-xs text-text-muted">{kind.hint}</span></span>
          </label>)}
        </div>
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={label}>Title</span><input className={input} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="Rate card 2027" maxLength={200} /></label>
        {form.kind === 'file' && <div className="sm:col-span-2">
          <span className={label}>File</span>
          <FileField file={form.file} busy={busy} uploading={saving === 'file'} progress={progress} onPick={() => fileInput.current?.click()} onClear={() => update('file', null)} />
          <input ref={fileInput} type="file" className="hidden" onChange={(event) => { void upload(event.target.files?.[0], 'file'); event.target.value = '' }} />
        </div>}
        {form.kind === 'link' && <label className="sm:col-span-2"><span className={label}>Link</span><input className={input} type="url" value={form.linkUrl} onChange={(event) => update('linkUrl', event.target.value)} placeholder="https://docs.google.com/spreadsheets/…" maxLength={2000} /></label>}
        <label className="sm:col-span-2"><span className={label}>Remark (optional, shown after the title)</span><input className={input} value={form.note} onChange={(event) => update('note', event.target.value)} placeholder="Suggest sales to present with" maxLength={200} /></label>
        <label><span className={label}>Section</span><select className={input} value={form.sectionId} onChange={(event) => { setDirty(true); setForm((current) => ({ ...current, sectionId: Number(event.target.value), groupId: null })) }}>{library.sections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}</select></label>
        <label><span className={label}>Group</span><select className={input} value={form.groupId ?? ''} onChange={(event) => update('groupId', event.target.value ? Number(event.target.value) : null)}><option value="">No group</option>{groups.map((group) => <option key={group.id} value={group.id}>{[group.icon, group.title].filter(Boolean).join(' ')}</option>)}</select></label>
        <label><span className={label}>Country</span><select className={input} value={form.country} onChange={(event) => update('country', event.target.value)}><option value="">All countries</option>{[...PRIORITY_COUNTRIES, ...(mounted ? OTHER_COUNTRIES : form.country && !(PRIORITY_COUNTRIES as readonly string[]).includes(form.country) ? [form.country] : [])].map((country) => <option key={country} value={country}>{country}</option>)}</select></label>
      </div>

      <fieldset className="flex flex-wrap gap-x-6 gap-y-2">
        <legend className={label}>Labels</legend>
        <Check label="Important (highlighted)" checked={form.important} onChange={(value) => update('important', value)} />
        <Check label="Expired (struck through, hidden by default)" checked={form.expired} onChange={(value) => update('expired', value)} />
        <Check label={published ? 'Show “New” badge (14 days)' : 'Show “New” badge — added automatically for 14 days on publish'} checked={form.markNew || !published} disabled={!published} onChange={(value) => update('markNew', value)} />
      </fieldset>
    </section>

    <section className="space-y-3 rounded-card border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm font-semibold text-text">Second link (optional)</span>
        <span className="text-xs text-text-muted">e.g. One-pager (No price version)</span>
        <select aria-label="Second link type" className={`${input} ml-auto h-9 w-40`} value={form.secondaryMode} onChange={(event) => update('secondaryMode', event.target.value as Form['secondaryMode'])}><option value="none">None</option><option value="link">Link</option><option value="file">File</option></select>
      </div>
      {form.secondaryMode !== 'none' && <div className="grid gap-4 sm:grid-cols-[200px_minmax(0,1fr)]">
        <label><span className={label}>Label</span><input className={input} value={form.secondaryLabel} onChange={(event) => update('secondaryLabel', event.target.value)} placeholder="No price version" maxLength={80} /></label>
        {form.secondaryMode === 'link'
          ? <label><span className={label}>Link</span><input className={input} type="url" value={form.secondaryUrl} onChange={(event) => update('secondaryUrl', event.target.value)} placeholder="https://" maxLength={2000} /></label>
          : <div><span className={label}>File</span><FileField file={form.secondaryFile} busy={busy} uploading={saving === 'secondaryFile'} progress={progress} onPick={() => secondaryInput.current?.click()} onClear={() => update('secondaryFile', null)} /></div>}
        <input ref={secondaryInput} type="file" className="hidden" onChange={(event) => { void upload(event.target.files?.[0], 'secondaryFile'); event.target.value = '' }} />
      </div>}
    </section>

    {form.kind === 'doc' && <section>
      <span className={label}>Document</span>
      <RichTextEditor initialHtml={form.bodyHtml} onChange={(html) => update('bodyHtml', html)} onError={(text) => setMessage({ tone: 'error', text })} />
    </section>}

    {entry && <div className="flex justify-end border-t border-border pt-4"><button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex h-9 items-center gap-2 rounded-card px-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"><MorphIcon icon={Trash2} className="h-4 w-4" />{saving === 'delete' ? 'Deleting…' : 'Delete entry'}</button></div>}
  </div>
}

function FileField({ file, busy, uploading, progress, onPick, onClear }: { file: SalesAssetFile | null; busy: boolean; uploading: boolean; progress: number | null; onPick: () => void; onClear: () => void }) {
  if (uploading) return <div className="flex h-10 items-center gap-3 rounded-card border border-border bg-bg px-3 text-sm text-text-muted"><span>Uploading… {progress ?? 0}%</span><span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border"><span className="block h-full bg-primary transition-all" style={{ width: `${progress ?? 0}%` }} /></span></div>
  if (file) return <div className="flex h-10 items-center gap-2 rounded-card border border-border bg-bg px-3 text-sm">
    <MorphIcon icon={Paperclip} className="h-4 w-4 shrink-0 text-text-muted" />
    <span className="truncate font-medium text-text">{file.name}</span><span className="shrink-0 text-xs text-text-muted">{formatFileSize(file.size)}</span>
    <button type="button" disabled={busy} onClick={onPick} className="ml-auto shrink-0 text-xs font-semibold text-text-muted hover:text-text">Replace</button>
    <button type="button" disabled={busy} onClick={onClear} className="grid h-6 w-6 shrink-0 place-items-center rounded text-text-muted hover:text-red-600" aria-label="Remove file"><MorphIcon icon={X} className="h-3.5 w-3.5" /></button>
  </div>
  return <button type="button" disabled={busy} onClick={onPick} className="flex h-10 w-full items-center justify-center gap-2 rounded-card border border-dashed border-border bg-bg text-sm font-semibold text-text-muted hover:border-text hover:text-text disabled:opacity-50"><MorphIcon icon={Upload} className="h-4 w-4" />Upload a file (up to 500 MB)</button>
}

function Check({ label: text, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) {
  return <label className={`inline-flex items-center gap-2 text-sm ${disabled ? 'text-text-muted' : 'text-text'}`}><input type="checkbox" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} className="h-4 w-4 accent-primary" />{text}</label>
}
