'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Check, ExternalLink, Eye, EyeOff, Pencil, Plus, Save, Trash2, X } from 'lucide'
import HScroll from '@/components/ui/HScroll'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ACADEMY_SECTIONS, formatAcademyDate, type AcademyStatus } from '@/lib/academy/academy'
import type { AcademyArticle, AcademyEvent } from '@/lib/db/schema'

const iconButton = 'grid h-8 w-8 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text disabled:opacity-30'

/** Admin list of every Academy article and training session, with publish / unpublish in place. */
export function AcademyManager({ articles, events }: { articles: AcademyArticle[]; events: AcademyEvent[] }) {
  const router = useRouter()
  const [pending, setPending] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const call = async (key: string, url: string, init: RequestInit) => {
    setPending(key)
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
      setPending(null)
    }
  }
  const setArticleStatus = (article: AcademyArticle, status: AcademyStatus) => call(`a${article.id}`, `/api/admin/academy/articles/${article.id}`, { method: 'PATCH', body: JSON.stringify({ status }) })

  return <div className="mx-auto max-w-6xl space-y-6">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="text-xl font-semibold text-text">Academy Articles</h1><p className="mt-1 text-sm text-text-muted">{articles.filter((article) => article.status === 'published').length} published · {articles.filter((article) => article.status !== 'published').length} draft. Published articles show on the Academy page for every role.</p></div>
      <div className="flex gap-2">
        <Link href="/admin/academy" className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={ExternalLink} className="h-4 w-4" />View Academy</Link>
        <Link href="/admin/academy/manage/new" className="inline-flex h-10 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-[#e06d15]"><MorphIcon icon={Plus} className="h-4 w-4" />New article</Link>
      </div>
    </header>

    {error && <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">{error}</p>}

    {ACADEMY_SECTIONS.map((section) => {
      const items = articles.filter((article) => article.section === section.id)
      return <section key={section.id} className="overflow-hidden rounded-card border border-border bg-surface">
        <h2 className="border-b border-border px-4 py-3 text-sm font-semibold text-text">{section.title} <span className="font-normal text-text-muted">({items.length})</span></h2>
        {items.length === 0 ? <p className="px-4 py-6 text-sm text-text-muted">No articles in this section yet.</p> : <HScroll>
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-bg text-left text-xs text-text-muted"><tr><th className="px-4 py-2 font-semibold">Article</th><th className="px-4 py-2 font-semibold">Tag</th><th className="px-4 py-2 font-semibold">Date</th><th className="px-4 py-2 font-semibold">Order</th><th className="px-4 py-2 font-semibold">Status</th><th className="px-4 py-2" /></tr></thead>
            <tbody className="divide-y divide-border">
              {items.map((article) => <tr key={article.id}>
                <td className="px-4 py-2.5"><div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {article.coverImageUrl ? <img src={article.coverImageUrl} alt="" className="h-10 w-14 shrink-0 rounded object-cover" /> : <span className="h-10 w-14 shrink-0 rounded bg-bg" />}
                  <Link href={`/admin/academy/manage/${article.id}`} className="font-medium text-text hover:underline">{article.title}</Link>
                </div></td>
                <td className="px-4 py-2.5 text-text-muted">{article.tag ?? '—'}</td>
                <td className="whitespace-nowrap px-4 py-2.5 text-text-muted">{formatAcademyDate(article.publishedOn) || '—'}</td>
                <td className="px-4 py-2.5 text-text-muted">{article.position}</td>
                <td className="px-4 py-2.5"><StatusPill status={article.status} /></td>
                <td className="px-4 py-2.5"><div className="flex justify-end gap-0.5">
                  {article.status === 'published'
                    ? <button type="button" className={iconButton} title="Unpublish" aria-label={`Unpublish ${article.title}`} disabled={pending !== null} onClick={() => void setArticleStatus(article, 'draft')}><MorphIcon icon={EyeOff} className="h-4 w-4" /></button>
                    : <button type="button" className={iconButton} title="Publish" aria-label={`Publish ${article.title}`} disabled={pending !== null} onClick={() => void setArticleStatus(article, 'published')}><MorphIcon icon={Eye} className="h-4 w-4" /></button>}
                  <Link href={`/admin/academy/manage/${article.id}`} className={iconButton} title="Edit" aria-label={`Edit ${article.title}`}><MorphIcon icon={Pencil} className="h-4 w-4" /></Link>
                  <Link href={`/admin/academy/${article.slug}`} target="_blank" className={iconButton} title="View" aria-label={`View ${article.title}`}><MorphIcon icon={ExternalLink} className="h-4 w-4" /></Link>
                </div></td>
              </tr>)}
            </tbody>
          </table>
        </HScroll>}
      </section>
    })}

    <EventsPanel events={events} pending={pending} call={call} />
  </div>
}

function StatusPill({ status }: { status: string }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${status === 'published' ? 'bg-green-100 text-green-700' : 'bg-neutral-200 text-text-muted'}`}>{status === 'published' ? 'Published' : 'Draft'}</span>
}

interface EventForm { title: string; description: string; eventDate: string; location: string; timeLabel: string; position: number; status: AcademyStatus }
const blankEvent = (): EventForm => ({ title: '', description: '', eventDate: new Date().toISOString().slice(0, 10), location: '', timeLabel: '', position: 0, status: 'draft' })
const field = 'h-9 w-full rounded-card border border-border bg-surface px-2.5 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10'

function EventsPanel({ events, pending, call }: { events: AcademyEvent[]; pending: string | null; call: (key: string, url: string, init: RequestInit) => Promise<boolean> }) {
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const [form, setForm] = useState<EventForm>(blankEvent)
  const start = (event: AcademyEvent | null) => {
    setEditing(event ? event.id : 'new')
    setForm(event ? { title: event.title, description: event.description ?? '', eventDate: event.eventDate, location: event.location ?? '', timeLabel: event.timeLabel ?? '', position: event.position, status: event.status as AcademyStatus } : blankEvent())
  }
  const save = async () => {
    const ok = editing === 'new'
      ? await call('event-new', '/api/admin/academy/events', { method: 'POST', body: JSON.stringify(form) })
      : await call(`e${editing}`, `/api/admin/academy/events/${editing}`, { method: 'PATCH', body: JSON.stringify(form) })
    if (ok) setEditing(null)
  }
  const set = <K extends keyof EventForm>(key: K, value: EventForm[K]) => setForm((current) => ({ ...current, [key]: value }))

  const editor = <div className="grid gap-3 bg-bg p-4 sm:grid-cols-2">
    <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-text-muted">Title</span><input className={field} value={form.title} onChange={(event) => set('title', event.target.value)} maxLength={200} /></label>
    <label className="sm:col-span-2"><span className="mb-1 block text-xs font-semibold text-text-muted">Description</span><textarea className={`${field} h-20 py-2`} value={form.description} onChange={(event) => set('description', event.target.value)} maxLength={1000} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Date</span><input type="date" className={field} value={form.eventDate} onChange={(event) => set('eventDate', event.target.value)} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Time</span><input className={field} value={form.timeLabel} onChange={(event) => set('timeLabel', event.target.value)} placeholder="2.00pm - 3.30 pm (GMT+8)" maxLength={100} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Location</span><input className={field} value={form.location} onChange={(event) => set('location', event.target.value)} maxLength={200} /></label>
    <label><span className="mb-1 block text-xs font-semibold text-text-muted">Status</span><select className={field} value={form.status} onChange={(event) => set('status', event.target.value as AcademyStatus)}><option value="draft">Draft</option><option value="published">Published</option></select></label>
    <div className="flex justify-end gap-2 sm:col-span-2">
      <button type="button" onClick={() => setEditing(null)} className="inline-flex h-9 items-center gap-1.5 rounded-card border border-border bg-surface px-3 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={X} className="h-4 w-4" />Cancel</button>
      <button type="button" disabled={pending !== null} onClick={() => void save()} className="inline-flex h-9 items-center gap-1.5 rounded-card bg-text px-3 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-40"><MorphIcon icon={Save} hoverIcon={Check} className="h-4 w-4" />Save session</button>
    </div>
  </div>

  return <section className="overflow-hidden rounded-card border border-border bg-surface">
    <div className="flex items-center justify-between border-b border-border px-4 py-2">
      <h2 className="text-sm font-semibold text-text">Training Sessions <span className="font-normal text-text-muted">({events.length})</span></h2>
      <button type="button" onClick={() => start(null)} disabled={editing !== null} className="inline-flex h-8 items-center gap-1.5 rounded-card px-2.5 text-sm font-semibold text-text-muted hover:bg-bg hover:text-text disabled:opacity-30"><MorphIcon icon={Plus} className="h-4 w-4" />Add session</button>
    </div>
    {editing === 'new' && editor}
    <ul className="divide-y divide-border">
      {events.map((event) => <li key={event.id}>
        {editing === event.id ? editor : <div className="flex items-center gap-3 px-4 py-2.5 text-sm">
          <span className="w-24 shrink-0 text-text-muted">{formatAcademyDate(event.eventDate)}</span>
          <span className="min-w-0 flex-1 truncate font-medium text-text">{event.title}</span>
          <StatusPill status={event.status} />
          <button type="button" className={iconButton} title={event.status === 'published' ? 'Unpublish' : 'Publish'} disabled={pending !== null} onClick={() => void call(`e${event.id}`, `/api/admin/academy/events/${event.id}`, { method: 'PATCH', body: JSON.stringify({ status: event.status === 'published' ? 'draft' : 'published' }) })}><MorphIcon icon={event.status === 'published' ? EyeOff : Eye} className="h-4 w-4" /></button>
          <button type="button" className={iconButton} title="Edit" disabled={editing !== null} onClick={() => start(event)}><MorphIcon icon={Pencil} className="h-4 w-4" /></button>
          <button type="button" className={`${iconButton} hover:bg-red-50 hover:text-red-600`} title="Delete" disabled={pending !== null} onClick={() => { if (window.confirm(`Delete “${event.title}”?`)) void call(`e${event.id}`, `/api/admin/academy/events/${event.id}`, { method: 'DELETE' }) }}><MorphIcon icon={Trash2} className="h-4 w-4" /></button>
        </div>}
      </li>)}
      {events.length === 0 && editing !== 'new' && <li className="px-4 py-6 text-sm text-text-muted">No training sessions yet.</li>}
    </ul>
  </section>
}
