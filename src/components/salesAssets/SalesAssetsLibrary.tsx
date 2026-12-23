'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, BookOpenText, Download, Eye, EyeOff, FileText, FolderPlus, Link2, Pencil, Plus, Search, Settings2, Trash2, X, type IconNode } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { formatFileSize, salesAssetFileHref, type SalesAssetEntryView } from '@/lib/salesAssets/salesAssets'
import type { SalesAssetsLibrary as Library } from '@/lib/salesAssets/server'

type Section = Library['sections'][number]
type Group = Library['groups'][number]

const iconButton = 'grid h-7 w-7 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text disabled:opacity-30'
const input = 'h-9 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'
const KIND_ICON: Record<SalesAssetEntryView['kind'], IconNode> = { file: FileText, link: Link2, doc: BookOpenText }
const KIND_LABEL: Record<SalesAssetEntryView['kind'], string> = { file: 'File', link: 'Link', doc: 'Document' }

/** The Sales Assets page: sections, grouped boxes and entries, read by sales and edited in place by admins. */
export function SalesAssetsLibrary({ library, canManage }: { library: Library; canManage: boolean }) {
  const router = useRouter()
  const [query, setQuery] = useState('')
  const [country, setCountry] = useState('')
  const [showExpired, setShowExpired] = useState(false)
  const [editing, setEditing] = useState(false)
  const [previewAsSales, setPreviewAsSales] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState<{ kind: 'section'; section?: Section } | { kind: 'group'; sectionId: number; group?: Group } | null>(null)

  const editMode = canManage && editing && !previewAsSales
  const countries = useMemo(() => [...new Set(library.entries.map((entry) => entry.country).filter((value): value is string => Boolean(value)))].sort(), [library.entries])
  const needle = query.trim().toLowerCase()

  const visible = (entry: SalesAssetEntryView) => {
    if (editMode) return true
    if (previewAsSales && entry.status !== 'published') return false
    if (entry.expired && !showExpired && !needle) return false
    if (country && entry.country && entry.country !== country) return false
    if (needle && !`${entry.title} ${entry.note ?? ''} ${entry.secondaryLabel ?? ''}`.toLowerCase().includes(needle)) return false
    return true
  }
  const byPosition = (a: SalesAssetEntryView, b: SalesAssetEntryView) => Number(a.expired) - Number(b.expired) || a.position - b.position
  const entriesIn = (sectionId: number, groupId: number | null) => library.entries.filter((entry) => entry.sectionId === sectionId && entry.groupId === groupId).sort(byPosition)
  const expiredCount = library.entries.filter((entry) => entry.expired && (!previewAsSales || entry.status === 'published')).length

  const call = async (url: string, init: RequestInit) => {
    setPending(true)
    setError(null)
    try {
      const response = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? 'Something went wrong.')
      router.refresh()
      return true
    } catch (callError) {
      setError(callError instanceof Error ? callError.message : 'Something went wrong.')
      return false
    } finally {
      setPending(false)
    }
  }
  const reorder = (type: 'section' | 'group' | 'entry', ids: number[], sectionId?: number) => call('/api/admin/sales-assets/reorder', { method: 'POST', body: JSON.stringify({ type, ids, sectionId }) })
  const move = <T extends { id: number }>(items: T[], index: number, delta: number) => {
    const next = [...items]
    const [item] = next.splice(index, 1)
    next.splice(index + delta, 0, item)
    return next.map((value) => value.id)
  }
  const moveEntry = (entry: SalesAssetEntryView, delta: number) => {
    const siblings = entriesIn(entry.sectionId, entry.groupId)
    const index = siblings.findIndex((item) => item.id === entry.id)
    const reordered = move(siblings, index, delta)
    // Positions are per section: keep the other containers' order and splice this one in.
    const all = library.entries.filter((item) => item.sectionId === entry.sectionId).sort((a, b) => a.position - b.position)
    const others = all.filter((item) => item.groupId !== entry.groupId).map((item) => item.id)
    return reorder('entry', [...reordered, ...others], entry.sectionId)
  }
  const remove = (label: string, url: string, detail: string) => {
    if (window.confirm(`Delete ${label}? ${detail}This cannot be undone.`)) void call(url, { method: 'DELETE' })
  }

  const sections = library.sections
  const anyVisible = sections.some((section) => library.entries.some((entry) => entry.sectionId === section.id && visible(entry)))

  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold text-text">Sales Assets</h1>
        <p className="mt-1 text-sm text-text-muted">Internal decks, rate cards, guides and trackers. For BrightArk staff only — do not forward links to clinics.</p>
      </div>
      {canManage && <div className="flex flex-wrap gap-2">
        {editing && <button type="button" onClick={() => setPreviewAsSales((value) => !value)} aria-pressed={previewAsSales} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={previewAsSales ? EyeOff : Eye} className="h-4 w-4" />{previewAsSales ? 'Back to editing' : 'Preview as sales'}</button>}
        <button type="button" onClick={() => { setEditing((value) => !value); setPreviewAsSales(false) }} aria-pressed={editing} className={`inline-flex h-10 items-center gap-2 rounded-card px-4 text-sm font-semibold ${editing ? 'bg-text text-white hover:bg-accent' : 'bg-primary text-white hover:bg-[#e06d15]'}`}><MorphIcon icon={editing ? X : Settings2} className="h-4 w-4" />{editing ? 'Done editing' : 'Edit page'}</button>
      </div>}
    </header>

    {!editMode && <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="relative flex-1"><span className="sr-only">Search assets</span><MorphIcon icon={Search} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" /><input className={`${input} h-10 pl-9`} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search assets" /></label>
      {countries.length > 0 && <label><span className="sr-only">Country</span><select className={`${input} h-10 sm:w-48`} value={country} onChange={(event) => setCountry(event.target.value)}><option value="">All countries</option>{countries.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>}
      {expiredCount > 0 && <button type="button" onClick={() => setShowExpired((value) => !value)} aria-pressed={showExpired} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-3 text-sm font-medium text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={Archive} className="h-4 w-4" />{showExpired ? 'Hide expired' : `Show expired (${expiredCount})`}</button>}
    </div>}

    {!editMode && sections.length > 1 && <nav aria-label="Sections" className="flex flex-wrap gap-1.5">
      {sections.filter((section) => library.entries.some((entry) => entry.sectionId === section.id && visible(entry))).map((section) => <a key={section.id} href={`#section-${section.id}`} className="rounded-full border border-border bg-surface px-3 py-1 text-xs font-semibold text-text-muted hover:border-text hover:text-text">{section.title}</a>)}
    </nav>}

    {error && <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

    {editMode && form?.kind === 'section' && <SectionForm key={form.section?.id ?? 'new'} section={form.section} pending={pending} onCancel={() => setForm(null)} onSave={async (title) => {
      if (await call(form.section ? `/api/admin/sales-assets/sections/${form.section.id}` : '/api/admin/sales-assets/sections', { method: form.section ? 'PATCH' : 'POST', body: JSON.stringify({ title }) })) setForm(null)
    }} />}

    {sections.length === 0 && <div className="rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center text-sm text-text-muted">{canManage ? 'No sections yet. Click “Edit page”, then “Add section” to start.' : 'Nothing has been published yet.'}</div>}
    {sections.length > 0 && !editMode && !anyVisible && <div className="rounded-card border border-dashed border-border bg-surface px-6 py-12 text-center text-sm text-text-muted">{needle || country ? 'No assets match.' : 'Nothing has been published yet.'}</div>}

    {sections.map((section, sectionIndex) => {
      const groups = library.groups.filter((group) => group.sectionId === section.id)
      const loose = entriesIn(section.id, null).filter(visible)
      const shownGroups = groups.map((group) => ({ group, entries: entriesIn(section.id, group.id).filter(visible) })).filter(({ entries }) => editMode || entries.length > 0)
      if (!editMode && loose.length === 0 && shownGroups.length === 0) return null
      return <section key={section.id} id={`section-${section.id}`} className="scroll-mt-4 space-y-3 border-t border-border pt-5 first:border-t-0 first:pt-0" aria-labelledby={`section-title-${section.id}`}>
        <div className="flex items-center gap-2">
          <h2 id={`section-title-${section.id}`} className="text-lg font-semibold text-text">{section.title}</h2>
          {editMode && <div className="ml-auto flex items-center gap-0.5">
            <button type="button" className={iconButton} disabled={pending || sectionIndex === 0} onClick={() => void reorder('section', move(sections, sectionIndex, -1))} aria-label={`Move ${section.title} up`} title="Move up"><MorphIcon icon={ArrowUp} className="h-4 w-4" /></button>
            <button type="button" className={iconButton} disabled={pending || sectionIndex === sections.length - 1} onClick={() => void reorder('section', move(sections, sectionIndex, 1))} aria-label={`Move ${section.title} down`} title="Move down"><MorphIcon icon={ArrowDown} className="h-4 w-4" /></button>
            <button type="button" className={iconButton} disabled={pending} onClick={() => setForm({ kind: 'section', section })} aria-label={`Rename ${section.title}`} title="Rename"><MorphIcon icon={Pencil} className="h-4 w-4" /></button>
            <button type="button" className={`${iconButton} hover:text-red-600`} disabled={pending} onClick={() => remove(`the section “${section.title}”`, `/api/admin/sales-assets/sections/${section.id}`, 'Its groups, entries and uploaded files are deleted too. ')} aria-label={`Delete ${section.title}`} title="Delete section"><MorphIcon icon={Trash2} className="h-4 w-4" /></button>
          </div>}
        </div>

        {editMode && form?.kind === 'group' && form.sectionId === section.id && !form.group && <GroupForm pending={pending} onCancel={() => setForm(null)} onSave={async (values) => {
          if (await call('/api/admin/sales-assets/groups', { method: 'POST', body: JSON.stringify({ ...values, sectionId: section.id }) })) setForm(null)
        }} />}

        {shownGroups.map(({ group, entries }) => {
          const groupIndex = groups.findIndex((item) => item.id === group.id)
          const editingThis = editMode && form?.kind === 'group' && form.group?.id === group.id
          return <div key={group.id} className={`rounded-card border px-4 py-3 ${group.tone === 'highlight' ? 'border-orange-200 bg-orange-50/70' : 'border-border bg-surface'}`}>
            {editingThis ? <GroupForm group={group} pending={pending} onCancel={() => setForm(null)} onSave={async (values) => {
              if (await call(`/api/admin/sales-assets/groups/${group.id}`, { method: 'PATCH', body: JSON.stringify(values) })) setForm(null)
            }} /> : <div className="flex items-center gap-2">
              {(group.icon || group.title) && <h3 className="flex items-center gap-2 text-sm font-semibold text-text">{group.icon && <span aria-hidden="true" className="text-base leading-none">{group.icon}</span>}{group.title}</h3>}
              {editMode && <div className="ml-auto flex items-center gap-0.5">
                <button type="button" className={iconButton} disabled={pending || groupIndex === 0} onClick={() => void reorder('group', move(groups, groupIndex, -1), section.id)} aria-label={`Move ${group.title || 'group'} up`} title="Move up"><MorphIcon icon={ArrowUp} className="h-4 w-4" /></button>
                <button type="button" className={iconButton} disabled={pending || groupIndex === groups.length - 1} onClick={() => void reorder('group', move(groups, groupIndex, 1), section.id)} aria-label={`Move ${group.title || 'group'} down`} title="Move down"><MorphIcon icon={ArrowDown} className="h-4 w-4" /></button>
                <button type="button" className={iconButton} disabled={pending} onClick={() => setForm({ kind: 'group', sectionId: section.id, group })} aria-label={`Edit ${group.title || 'group'}`} title="Edit group"><MorphIcon icon={Pencil} className="h-4 w-4" /></button>
                <button type="button" className={`${iconButton} hover:text-red-600`} disabled={pending} onClick={() => remove(group.title ? `the group “${group.title}”` : 'this group', `/api/admin/sales-assets/groups/${group.id}`, 'Its entries and uploaded files are deleted too. ')} aria-label={`Delete ${group.title || 'group'}`} title="Delete group"><MorphIcon icon={Trash2} className="h-4 w-4" /></button>
              </div>}
            </div>}
            <EntryList entries={entries} editMode={editMode} pending={pending} onMove={moveEntry} call={call} remove={remove} />
            {editMode && <AddEntryLink sectionId={section.id} groupId={group.id} />}
          </div>
        })}

        {(loose.length > 0 || editMode) && <div className={editMode ? 'rounded-card border border-dashed border-border px-4 py-3' : 'px-1'}>
          {editMode && <p className="text-xs font-semibold text-text-muted">Entries outside a group</p>}
          <EntryList entries={loose} editMode={editMode} pending={pending} onMove={moveEntry} call={call} remove={remove} />
          {editMode && <AddEntryLink sectionId={section.id} groupId={null} />}
        </div>}

        {editMode && !(form?.kind === 'group' && form.sectionId === section.id && !form.group) && <button type="button" onClick={() => setForm({ kind: 'group', sectionId: section.id })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-text-muted hover:text-text"><MorphIcon icon={FolderPlus} className="h-4 w-4" />Add group</button>}
      </section>
    })}

    {editMode && form?.kind !== 'section' && <button type="button" onClick={() => setForm({ kind: 'section' })} className="flex w-full items-center justify-center gap-2 rounded-card border border-dashed border-border bg-surface py-3 text-sm font-semibold text-text-muted hover:border-text hover:text-text"><MorphIcon icon={Plus} className="h-4 w-4" />Add section</button>}
  </div>
}

function EntryList({ entries, editMode, pending, onMove, call, remove }: {
  entries: SalesAssetEntryView[]; editMode: boolean; pending: boolean
  onMove: (entry: SalesAssetEntryView, delta: number) => Promise<boolean>
  call: (url: string, init: RequestInit) => Promise<boolean>
  remove: (label: string, url: string, detail: string) => void
}) {
  if (entries.length === 0) return editMode ? <p className="py-2 text-sm text-text-muted">No entries yet.</p> : null
  return <ul className="mt-1 divide-y divide-border/70">
    {entries.map((entry, index) => <li key={entry.id} className="flex items-center gap-2 py-2 text-sm">
      <EntryLine entry={entry} />
      {editMode && <div className="ml-auto flex shrink-0 items-center gap-0.5">
        <button type="button" className={iconButton} disabled={pending || index === 0} onClick={() => void onMove(entry, -1)} aria-label={`Move ${entry.title} up`} title="Move up"><MorphIcon icon={ArrowUp} className="h-4 w-4" /></button>
        <button type="button" className={iconButton} disabled={pending || index === entries.length - 1} onClick={() => void onMove(entry, 1)} aria-label={`Move ${entry.title} down`} title="Move down"><MorphIcon icon={ArrowDown} className="h-4 w-4" /></button>
        {entry.status === 'published'
          ? <button type="button" className={iconButton} disabled={pending} onClick={() => void call(`/api/admin/sales-assets/entries/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'draft' }) })} aria-label={`Unpublish ${entry.title}`} title="Unpublish"><MorphIcon icon={EyeOff} className="h-4 w-4" /></button>
          : <button type="button" className={iconButton} disabled={pending} onClick={() => void call(`/api/admin/sales-assets/entries/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'published' }) })} aria-label={`Publish ${entry.title}`} title="Publish"><MorphIcon icon={Eye} className="h-4 w-4" /></button>}
        <button type="button" className={iconButton} disabled={pending} onClick={() => void call(`/api/admin/sales-assets/entries/${entry.id}`, { method: 'PATCH', body: JSON.stringify({ expired: !entry.expired }) })} aria-label={entry.expired ? `Mark ${entry.title} current` : `Mark ${entry.title} expired`} title={entry.expired ? 'Mark current' : 'Mark expired'}><MorphIcon icon={entry.expired ? ArchiveRestore : Archive} className="h-4 w-4" /></button>
        <Link href={`/admin/sales-assets/entries/${entry.id}`} className={iconButton} aria-label={`Edit ${entry.title}`} title="Edit"><MorphIcon icon={Pencil} className="h-4 w-4" /></Link>
        <button type="button" className={`${iconButton} hover:text-red-600`} disabled={pending} onClick={() => remove(`“${entry.title}”`, `/api/admin/sales-assets/entries/${entry.id}`, entry.file || entry.secondaryFile ? 'Its uploaded file is deleted too. ' : '')} aria-label={`Delete ${entry.title}`} title="Delete"><MorphIcon icon={Trash2} className="h-4 w-4" /></button>
      </div>}
    </li>)}
  </ul>
}

/** Title link, remark, second link and badges for one entry. */
function EntryLine({ entry }: { entry: SalesAssetEntryView }) {
  const href = entry.kind === 'file' ? (entry.file ? salesAssetFileHref(entry.id) : null) : entry.kind === 'link' ? entry.linkUrl : `/admin/sales-assets/${entry.id}`
  const external = entry.kind !== 'doc'
  const titleClass = `font-medium ${entry.expired ? 'text-text-muted line-through' : entry.important ? 'bg-yellow-100 px-1 font-semibold text-[#1d4ed8] rounded' : 'text-[#1d4ed8]'} hover:underline`
  const secondaryHref = entry.secondaryFile ? salesAssetFileHref(entry.id, 'secondary') : entry.secondaryUrl
  return <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
    <MorphIcon icon={KIND_ICON[entry.kind]} className="h-4 w-4 shrink-0 text-text-muted" label={KIND_LABEL[entry.kind]} />
    {href ? <a href={href} target={external ? '_blank' : undefined} rel={external ? 'noopener noreferrer' : undefined} className={titleClass}>{entry.title}</a> : <span className={entry.expired ? 'text-text-muted line-through' : 'font-medium text-text'}>{entry.title}</span>}
    {entry.secondaryLabel && secondaryHref && <span className="text-text-muted">(<a href={secondaryHref} target="_blank" rel="noopener noreferrer" className={`${entry.expired ? 'line-through' : 'text-[#1d4ed8]'} hover:underline`}>{entry.secondaryLabel}</a>)</span>}
    {entry.note && <span className="text-text-muted">{entry.note}</span>}
    {entry.isNew && !entry.expired && <Badge className="bg-primary/10 text-primary">New</Badge>}
    {entry.important && !entry.expired && <span className="sr-only">Important</span>}
    {entry.expired && <Badge className="bg-neutral-100 text-text-muted">Expired</Badge>}
    {entry.status !== 'published' && <Badge className="bg-sky-100 text-sky-800">Draft</Badge>}
    {entry.country && <Badge className="bg-neutral-100 text-text-muted">{entry.country}</Badge>}
    {entry.kind === 'file' && entry.file && <a href={salesAssetFileHref(entry.id, 'primary', true)} className="inline-flex items-center gap-1 text-xs text-text-muted hover:text-text" aria-label={`Download ${entry.title}`} title={`Download ${entry.file.name}`}><MorphIcon icon={Download} className="h-3.5 w-3.5" />{formatFileSize(entry.file.size)}</a>}
  </div>
}

function Badge({ className, children }: { className: string; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${className}`}>{children}</span>
}

function AddEntryLink({ sectionId, groupId }: { sectionId: number; groupId: number | null }) {
  const query = new URLSearchParams({ section: String(sectionId), ...(groupId ? { group: String(groupId) } : {}) })
  return <Link href={`/admin/sales-assets/entries/new?${query}`} className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"><MorphIcon icon={Plus} className="h-3.5 w-3.5" />Add entry</Link>
}

function SectionForm({ section, pending, onSave, onCancel }: { section?: Section; pending: boolean; onSave: (title: string) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(section?.title ?? '')
  return <form onSubmit={(event) => { event.preventDefault(); onSave(title) }} className="flex flex-col gap-2 rounded-card border border-border bg-surface p-3 sm:flex-row sm:items-end">
    <label className="flex-1"><span className="mb-1 block text-xs font-semibold text-text-muted">{section ? 'Section title' : 'New section'}</span><input autoFocus className={input} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Promotions" maxLength={120} required /></label>
    <FormButtons pending={pending} onCancel={onCancel} />
  </form>
}

function GroupForm({ group, pending, onSave, onCancel }: { group?: Group; pending: boolean; onSave: (values: { title: string; icon: string; tone: string }) => void; onCancel: () => void }) {
  const [title, setTitle] = useState(group?.title ?? '')
  const [icon, setIcon] = useState(group?.icon ?? '')
  const [tone, setTone] = useState(group?.tone ?? 'neutral')
  return <form onSubmit={(event) => { event.preventDefault(); onSave({ title, icon, tone }) }} className="grid gap-2 rounded-card border border-border bg-surface p-3 sm:grid-cols-[72px_minmax(0,1fr)_140px_auto] sm:items-end">
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Emoji</span><input className={`${input} text-center`} value={icon} onChange={(event) => setIcon(event.target.value)} placeholder="🖨" maxLength={16} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">{group ? 'Group title' : 'New group'}</span><input autoFocus className={input} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Printables" maxLength={160} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Box colour</span><select className={input} value={tone} onChange={(event) => setTone(event.target.value)}><option value="neutral">Grey</option><option value="highlight">Orange</option></select></label>
    <FormButtons pending={pending} onCancel={onCancel} />
  </form>
}

function FormButtons({ pending, onCancel }: { pending: boolean; onCancel: () => void }) {
  return <div className="flex gap-2">
    <button type="button" onClick={onCancel} className="h-9 rounded-card border border-border px-3 text-sm font-semibold text-text hover:bg-bg">Cancel</button>
    <button type="submit" disabled={pending} className="h-9 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-[#e06d15] disabled:opacity-40">{pending ? 'Saving…' : 'Save'}</button>
  </div>
}
