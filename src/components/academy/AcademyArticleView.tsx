import Link from 'next/link'
import { ArrowLeft, Pencil } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ACADEMY_SECTIONS, formatAcademyDate } from '@/lib/academy/academy'
import type { AcademyArticle } from '@/lib/db/schema'

/** One Academy article. bodyHtml is sanitized by the loader before it reaches this component. */
export function AcademyArticleView({ article, backHref, editHref }: { article: AcademyArticle; backHref: string; editHref?: string }) {
  const section = ACADEMY_SECTIONS.find((item) => item.id === article.section)
  return <article className="mx-auto max-w-3xl">
    <div className="flex items-center justify-between gap-3">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted hover:text-text"><MorphIcon icon={ArrowLeft} className="h-4 w-4" />Academy</Link>
      {editHref && <Link href={editHref} className="inline-flex h-9 items-center gap-2 rounded-card border border-border bg-surface px-3 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={Pencil} className="h-4 w-4" />Edit</Link>}
    </div>
    <div className="mt-4 rounded-card border border-border bg-surface p-5 sm:p-8">
      <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
        {section && <span className="text-text-muted">{section.title}</span>}
        {article.tag && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-primary">{article.tag}</span>}
        {article.status !== 'published' && <span className="rounded-full bg-neutral-200 px-2 py-0.5 text-text-muted">Draft — only admins can see this</span>}
      </div>
      <h1 className="mt-2 text-2xl font-semibold leading-tight text-text sm:text-3xl">{article.title}</h1>
      {(article.author || article.publishedOn) && <p className="mt-2 text-sm text-text-muted">{[article.author, formatAcademyDate(article.publishedOn)].filter(Boolean).join(' · ')}</p>}
      <div className="academy-prose mt-6" dangerouslySetInnerHTML={{ __html: article.bodyHtml }} />
    </div>
  </article>
}
