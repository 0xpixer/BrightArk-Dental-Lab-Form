import Link from 'next/link'
import { ArrowLeft, Download, Pencil } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { salesAssetFileHref, type SalesAssetEntryView } from '@/lib/salesAssets/salesAssets'

/** One internal document. bodyHtml is sanitized by the loader before it reaches this component. */
export function SalesAssetDocumentView({ view, bodyHtml, updatedAt, canManage }: { view: SalesAssetEntryView; bodyHtml: string; updatedAt: Date; canManage: boolean }) {
  const secondaryHref = view.secondaryFile ? salesAssetFileHref(view.id, 'secondary', true) : view.secondaryUrl
  return <article className="mx-auto max-w-3xl">
    <div className="flex items-center justify-between gap-3">
      <Link href="/admin/sales-assets" className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"><MorphIcon icon={ArrowLeft} className="h-4 w-4" />Sales Assets</Link>
      {canManage && <Link href={`/admin/sales-assets/entries/${view.id}`} className="inline-flex h-9 items-center gap-2 rounded-card border border-border bg-surface px-3 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={Pencil} className="h-4 w-4" />Edit</Link>}
    </div>
    <div className="mt-4 rounded-card border border-border bg-surface p-5 sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        <span className="text-text-muted">Internal — BrightArk staff only</span>
        {view.status !== 'published' && <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-text-muted">Draft — only admins can see this</span>}
        {view.expired && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-text-muted">Expired</span>}
        {view.country && <span className="rounded-full bg-neutral-100 px-2 py-0.5 text-text-muted">{view.country}</span>}
      </div>
      <h1 className="mt-2 text-2xl font-semibold leading-tight text-text sm:text-3xl">{view.title}</h1>
      <p className="mt-2 text-sm text-text-muted">Updated {updatedAt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}{view.note ? ` · ${view.note}` : ''}</p>
      {view.secondaryLabel && secondaryHref && <a href={secondaryHref} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1d4ed8] hover:underline"><MorphIcon icon={Download} className="h-4 w-4" />{view.secondaryLabel}</a>}
      <div className="academy-prose mt-6" dangerouslySetInnerHTML={{ __html: bodyHtml }} />
    </div>
  </article>
}
