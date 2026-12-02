'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ArrowLeft, ExternalLink, EyeOff, ImagePlus, Save, Send, Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ACADEMY_SECTIONS, slugify, type AcademySectionId, type AcademyStatus } from '@/lib/academy/academy'
import type { AcademyArticle } from '@/lib/db/schema'
import { RichTextEditor } from './RichTextEditor'
import { uploadAcademyMedia } from './uploadAcademyMedia'

interface Form {
  title: string; cardTitle: string; slug: string; section: AcademySectionId; tag: string; author: string
  publishedOn: string; position: number; coverImageUrl: string; coverAlt: string; bodyHtml: string
}

const input = 'h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'
const label = 'mb-1 block text-xs font-semibold text-text-muted'

function toForm(article: AcademyArticle | null): Form {
  return {
    title: article?.title ?? '', cardTitle: article?.cardTitle ?? '', slug: article?.slug ?? '',
    section: (article?.section as AcademySectionId) ?? 'knowledge-base', tag: article?.tag ?? '', author: article?.author ?? 'Bright Ark',
    publishedOn: article?.publishedOn ?? new Date().toISOString().slice(0, 10), position: article?.position ?? 0,
    coverImageUrl: article?.coverImageUrl ?? '', coverAlt: article?.coverAlt ?? '', bodyHtml: article?.bodyHtml ?? '',
  }
}

export function ArticleEditor({ article }: { article: AcademyArticle | null }) {
  const router = useRouter()
  const [form, setForm] = useState<Form>(() => toForm(article))
  const [status, setStatus] = useState<AcademyStatus>((article?.status as AcademyStatus) ?? 'draft')
  const [slugEdited, setSlugEdited] = useState(Boolean(article))
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState<string | null>(null)
  const [message, setMessage] = useState<{ tone: 'error' | 'success'; text: string } | null>(null)
  const coverInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault() }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const update = <K extends keyof Form>(key: K, value: Form[K]) => {
    setDirty(true)
    setForm((current) => ({ ...current, [key]: value, ...(key === 'title' && !slugEdited ? { slug: slugify(String(value)) } : {}) }))
  }

  const save = async (nextStatus: AcademyStatus, action: string) => {
    setSaving(action)
    setMessage(null)
    try {
      const response = await fetch(article ? `/api/admin/academy/articles/${article.id}` : '/api/admin/academy/articles', {
        method: article ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, status: nextStatus }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error ?? 'Could not save the article.')
      setDirty(false)
      setStatus(nextStatus)
      setForm(toForm(data.article))
      setMessage({ tone: 'success', text: nextStatus === 'published' ? (status === 'published' ? 'Saved. The change is live on the Academy page.' : 'Published. It now shows on the Academy page.') : status === 'published' ? 'Unpublished. It is hidden from the Academy page.' : 'Draft saved.' })
      if (!article) router.replace(`/admin/academy/manage/${data.article.id}`)
      else router.refresh()
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Could not save the article.' })
    } finally {
      setSaving(null)
    }
  }

  const remove = async () => {
    if (!article || !window.confirm(`Delete “${article.title}”? This cannot be undone.`)) return
    setSaving('delete')
    const response = await fetch(`/api/admin/academy/articles/${article.id}`, { method: 'DELETE' })
    if (!response.ok) {
      setSaving(null)
      return setMessage({ tone: 'error', text: 'Could not delete the article.' })
    }
    setDirty(false)
    router.replace('/admin/academy/manage')
    router.refresh()
  }

  const uploadCover = async (file: File | undefined) => {
    if (!file) return
    setSaving('cover')
    try {
      const url = await uploadAcademyMedia(file, 'image')
      update('coverImageUrl', url)
      if (!form.coverAlt) update('coverAlt', form.title)
    } catch (error) {
      setMessage({ tone: 'error', text: error instanceof Error ? error.message : 'Upload failed.' })
    } finally {
      setSaving(null)
    }
  }

  const busy = saving !== null
  const published = status === 'published'
  return <div className="mx-auto max-w-5xl space-y-5">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <Link href="/admin/academy/manage" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"><MorphIcon icon={ArrowLeft} className="h-4 w-4" />Academy articles</Link>
        <h1 className="mt-1 flex items-center gap-2 text-xl font-semibold text-text">{article ? 'Edit article' : 'New article'}<span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${published ? 'bg-green-100 text-green-700' : 'bg-neutral-200 text-text-muted'}`}>{published ? 'Published' : 'Draft'}</span>{dirty && <span className="text-xs font-normal text-text-muted">Unsaved changes</span>}</h1>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {article && <Link href={`/admin/academy/${article.slug}`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-card px-3 text-sm font-semibold text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={ExternalLink} className="h-4 w-4" />View</Link>}
        {published
          ? <button type="button" disabled={busy} onClick={() => void save('draft', 'unpublish')} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40"><MorphIcon icon={EyeOff} className="h-4 w-4" />{saving === 'unpublish' ? 'Unpublishing…' : 'Unpublish'}</button>
          : <button type="button" disabled={busy} onClick={() => void save('draft', 'draft')} className="inline-flex h-10 items-center gap-2 rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40"><MorphIcon icon={Save} className="h-4 w-4" />{saving === 'draft' ? 'Saving…' : 'Save draft'}</button>}
        <button type="button" disabled={busy} onClick={() => void save('published', 'publish')} className="inline-flex h-10 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-[#e06d15] disabled:opacity-40"><MorphIcon icon={published ? Save : Send} className="h-4 w-4" />{saving === 'publish' ? 'Saving…' : published ? 'Save changes' : 'Publish'}</button>
      </div>
    </div>

    {message && <p role={message.tone === 'error' ? 'alert' : 'status'} className={`rounded-card border px-4 py-2.5 text-sm ${message.tone === 'error' ? 'border-red-200 bg-red-50 text-red-700' : 'border-green-200 bg-green-50 text-green-700'}`}>{message.text}</p>}

    <section className="grid gap-4 rounded-card border border-border bg-surface p-5 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="sm:col-span-2"><span className={label}>Title</span><input className={input} value={form.title} onChange={(event) => update('title', event.target.value)} placeholder="How to Edit a Treatment Plan in iDesign" maxLength={200} /></label>
        <label className="sm:col-span-2"><span className={label}>Listing title (optional — shown on the Academy card)</span><input className={input} value={form.cardTitle} onChange={(event) => update('cardTitle', event.target.value)} maxLength={200} /></label>
        <label><span className={label}>Section</span><select className={input} value={form.section} onChange={(event) => update('section', event.target.value as AcademySectionId)}>{ACADEMY_SECTIONS.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}</select></label>
        <label><span className={label}>Tag (optional)</span><input className={input} value={form.tag} onChange={(event) => update('tag', event.target.value)} placeholder="iDesign" maxLength={40} /></label>
        <label><span className={label}>URL slug</span><input className={input} value={form.slug} onChange={(event) => { setSlugEdited(true); update('slug', event.target.value) }} onBlur={() => update('slug', slugify(form.slug))} maxLength={80} /></label>
        <label><span className={label}>Author</span><input className={input} value={form.author} onChange={(event) => update('author', event.target.value)} maxLength={80} /></label>
        <label><span className={label}>Date</span><input type="date" className={input} value={form.publishedOn} onChange={(event) => update('publishedOn', event.target.value)} /></label>
        <label><span className={label}>Order in section (0 = first)</span><input type="number" min={0} max={9999} className={input} value={form.position} onChange={(event) => update('position', Number(event.target.value) || 0)} /></label>
      </div>
      <div>
        <span className={label}>Cover image</span>
        <button type="button" onClick={() => coverInput.current?.click()} disabled={busy} className="group relative grid aspect-[3/2] w-full place-items-center overflow-hidden rounded-card border border-dashed border-border bg-bg text-sm text-text-muted hover:border-text disabled:opacity-60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {form.coverImageUrl ? <img src={form.coverImageUrl} alt="" className="h-full w-full object-cover" /> : <span className="flex flex-col items-center gap-1"><MorphIcon icon={ImagePlus} className="h-5 w-5" />Upload image</span>}
          {saving === 'cover' && <span className="absolute inset-0 grid place-items-center bg-white/80">Uploading…</span>}
        </button>
        {form.coverImageUrl && <button type="button" onClick={() => update('coverImageUrl', '')} className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-text-muted hover:text-red-600"><MorphIcon icon={Trash2} className="h-3.5 w-3.5" />Remove cover</button>}
        <label className="mt-3 block"><span className={label}>Cover alt text</span><input className={input} value={form.coverAlt} onChange={(event) => update('coverAlt', event.target.value)} maxLength={200} /></label>
        <input ref={coverInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void uploadCover(event.target.files?.[0]); event.target.value = '' }} />
      </div>
    </section>

    <section>
      <span className={label}>Body</span>
      <RichTextEditor initialHtml={form.bodyHtml} onChange={(html) => update('bodyHtml', html)} onError={(text) => setMessage({ tone: 'error', text })} />
    </section>

    {article && <div className="flex justify-end border-t border-border pt-4"><button type="button" disabled={busy} onClick={() => void remove()} className="inline-flex h-9 items-center gap-2 rounded-card px-3 text-sm font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"><MorphIcon icon={Trash2} className="h-4 w-4" />{saving === 'delete' ? 'Deleting…' : 'Delete article'}</button></div>}
  </div>
}
