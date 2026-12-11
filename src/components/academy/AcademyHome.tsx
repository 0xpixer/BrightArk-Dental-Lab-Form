import Link from 'next/link'
import { ArrowRight, Clock, MapPin, Settings2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ACADEMY_COURSES, ACADEMY_SECTIONS } from '@/lib/academy/academy'
import type { AcademyArticle, AcademyEvent } from '@/lib/db/schema'

const MONTH = new Intl.DateTimeFormat('en-US', { month: 'short', timeZone: 'UTC' })

/** The Academy listing: header, one card grid per section, then Training Sessions. Shared by /portal and /admin. */
export function AcademyHome({ basePath, articles, events, manageHref }: { basePath: string; articles: AcademyArticle[]; events: AcademyEvent[]; manageHref?: string }) {
  return <div className="mx-auto max-w-6xl space-y-8">
    <header className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold text-text">Academy</h1>
      {manageHref && <Link href={manageHref} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-card border border-border px-4 text-sm font-semibold text-text hover:bg-bg"><MorphIcon icon={Settings2} className="h-4 w-4" />Manage Academy</Link>}
    </header>

    {[...ACADEMY_COURSES, { id: null, title: null }].map((course) => {
      const sections = ACADEMY_SECTIONS.filter((section) => section.course === course.id)
      const filled = sections.map((section, index) => ({ section, number: index + 1, items: articles.filter((article) => article.section === section.id) })).filter((group) => group.items.length)
      if (!filled.length) return null
      return <div key={course.id ?? 'other'} className="space-y-8">
        {course.title && <h2 className="border-b border-border pb-2 text-base font-semibold text-text">{course.title}</h2>}
        {filled.map(({ section, number, items }) => <section key={section.id} id={section.id} className="scroll-mt-20" aria-labelledby={`academy-${section.id}`}>
          <div className="flex items-center gap-2"><span className="h-4 w-1 shrink-0 rounded-full bg-primary" aria-hidden /><h3 id={`academy-${section.id}`} className="text-sm font-semibold text-text">{course.id ? `${number}. ` : ''}{section.title}</h3></div>
          <p className="mt-1 text-xs text-text-muted">{section.subtitle}</p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((article) => <ArticleCard key={article.id} article={article} href={`${basePath}/${article.slug}`} />)}
          </div>
        </section>)}
      </div>
    })}

    {events.length > 0 && <section aria-labelledby="academy-training">
      <div className="flex items-center gap-2"><span className="h-4 w-1 shrink-0 rounded-full bg-primary" aria-hidden /><h2 id="academy-training" className="text-sm font-semibold text-text">Training Sessions</h2></div>
      <ul className="mt-4 divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {events.map((event) => {
          const date = new Date(`${event.eventDate}T00:00:00Z`)
          return <li key={event.id} className="flex gap-4 p-4 sm:gap-6 sm:p-5">
            <div className="grid h-16 w-16 shrink-0 place-content-center rounded-card bg-bg text-center"><span className="text-xl font-semibold leading-none text-text">{String(date.getUTCDate()).padStart(2, '0')}</span><span className="mt-1 text-xs font-medium uppercase text-text-muted">{MONTH.format(date)}</span></div>
            <div className="min-w-0">
              <h3 className="font-semibold text-text">{event.title}{event.status !== 'published' && <DraftBadge />}</h3>
              {event.description && <p className="mt-1 text-sm text-text-muted">{event.description}</p>}
              <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-text-muted">
                {event.location && <span className="inline-flex items-center gap-1.5"><MorphIcon icon={MapPin} className="h-3.5 w-3.5" />{event.location}</span>}
                {event.timeLabel && <span className="inline-flex items-center gap-1.5"><MorphIcon icon={Clock} className="h-3.5 w-3.5" />{event.timeLabel}</span>}
              </div>
            </div>
          </li>
        })}
      </ul>
    </section>}

    {!articles.length && !events.length && <p className="rounded-card border border-border bg-surface px-5 py-10 text-center text-sm text-text-muted">No Academy content has been published yet.</p>}
  </div>
}

function ArticleCard({ article, href }: { article: AcademyArticle; href: string }) {
  const title = article.cardTitle || article.title
  return <article className="group flex flex-col overflow-hidden rounded-card border border-border bg-surface transition-shadow hover:shadow-md">
    <Link href={href} className="block aspect-[3/2] overflow-hidden bg-bg" tabIndex={-1} aria-hidden="true">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {article.coverImageUrl && <img src={article.coverImageUrl} alt={article.coverAlt ?? ''} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]" />}
    </Link>
    <div className="flex flex-1 flex-col p-4">
      <div className="flex flex-wrap items-center gap-1.5">
        {article.tag && <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">{article.tag}</span>}
        {article.status !== 'published' && <DraftBadge />}
      </div>
      <h3 className="mt-2 font-semibold leading-snug text-text"><Link href={href} className="hover:underline">{title}</Link></h3>
      <Link href={href} className="mt-auto inline-flex items-center gap-1 pt-3 text-sm font-semibold text-primary hover:underline" aria-label={`Read more: ${title}`}>Read more<MorphIcon icon={ArrowRight} className="h-4 w-4" /></Link>
    </div>
  </article>
}

function DraftBadge() {
  return <span className="ml-1.5 rounded-full bg-neutral-200 px-2 py-0.5 align-middle text-[11px] font-semibold text-text-muted">Draft</span>
}
