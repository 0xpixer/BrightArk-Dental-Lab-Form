'use client'

import { Fragment, useMemo, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { ArrowRight, ChevronDown, Search, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { FAQ, faqQueryTerms, foldText, searchFaq, type FaqCategory, type FaqItem } from '@/lib/faq/faq'
import { useT } from '@/lib/i18n/client'

/** FAQ with fuzzy search, category filter and accordion answers. Shared by /portal/faq and /admin/faq. */
export function FaqPage({ academyBasePath, categories = FAQ }: { academyBasePath: string; /** Localised questions; English by default. */ categories?: FaqCategory[] }) {
  const t = useT()
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [open, setOpen] = useState<Set<string>>(new Set())
  const searching = query.trim().length > 0
  const terms = useMemo(() => faqQueryTerms(query), [query])

  const groups = useMemo(() => {
    const scoped = category === 'all' ? categories : categories.filter((c) => c.id === category)
    if (!searching) return scoped.map((c) => ({ id: c.id, title: c.title, items: c.items }))
    const results = searchFaq(query, scoped)
    return results.length ? [{ id: 'results', title: '', items: results }] : []
  }, [categories, category, query, searching])
  const count = groups.reduce((sum, g) => sum + g.items.length, 0)

  const toggle = (key: string) => setOpen((prev) => { const next = new Set(prev); if (next.has(key)) next.delete(key); else next.add(key); return next })

  return <div className="mx-auto max-w-4xl space-y-6">
    <header>
      <h1 className="text-xl font-semibold text-text">{t('FAQ')}</h1>
      <div className="relative mt-4">
        <MorphIcon icon={Search} className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
        <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('Search questions, e.g. how to bond attachments, IPR, retainer…')} aria-label={t('Search FAQ')} className="h-11 w-full rounded-card border border-border bg-grey-input pl-9 pr-10 text-sm text-text outline-none transition-[border-color,box-shadow] focus:border-secondary focus:ring-2 focus:ring-secondary/20 [&::-webkit-search-cancel-button]:hidden" />
        {searching && <button type="button" onClick={() => setQuery('')} aria-label={t('Clear search')} className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-4 w-4" /></button>}
      </div>
      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={t('Filter by topic')}>
        {[{ id: 'all', title: t('All topics') }, ...categories].map((c) => <button key={c.id} type="button" onClick={() => setCategory(c.id)} aria-pressed={category === c.id} className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${category === c.id ? 'border-primary bg-primary text-white' : 'border-border text-text-muted hover:bg-bg hover:text-text'}`}>{c.title}</button>)}
      </div>
    </header>

    <p className="text-sm text-text-muted" aria-live="polite">{searching ? t('{count} {plural} for “{value}”', { count, plural: count === 1 ? 'result' : 'results', value: query.trim() }) : t('{count} questions', { count })}</p>

    {groups.map((group) => <section key={group.id} aria-labelledby={group.title ? `faq-${group.id}` : undefined}>
      {group.title && <div className="mb-3 flex items-center gap-2"><span className="h-4 w-1 shrink-0 rounded-full bg-primary" aria-hidden /><h2 id={`faq-${group.id}`} className="text-sm font-semibold text-text">{group.title}</h2></div>}
      <ul className="divide-y divide-border overflow-hidden rounded-card border border-border bg-surface">
        {group.items.map((item) => {
          const key = item.q
          const isOpen = open.has(key)
          const label = 'categoryTitle' in item ? (item as { categoryTitle: string }).categoryTitle : null
          return <li key={key}>
            <button type="button" onClick={() => toggle(key)} aria-expanded={isOpen} className="flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-bg sm:px-5">
              <span className="min-w-0 flex-1">
                {label && <span className="mb-0.5 block text-[11px] font-semibold uppercase tracking-wide text-primary">{label}</span>}
                <span className="block text-sm font-semibold text-text sm:text-[15px]">{highlight(item.q, searching ? terms : [])}</span>
              </span>
              <MorphIcon icon={ChevronDown} className={`mt-0.5 h-4 w-4 shrink-0 text-text-muted transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
            </button>
            <div className={`grid transition-[grid-template-rows] duration-200 ease-out ${isOpen ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'}`}>
              <div className="overflow-hidden" aria-hidden={!isOpen}>
                <Answer item={item} terms={searching ? terms : []} academyBasePath={academyBasePath} focusable={isOpen} />
              </div>
            </div>
          </li>
        })}
      </ul>
    </section>)}

    {searching && count === 0 && <div className="rounded-card border border-border bg-surface px-5 py-10 text-center text-sm text-text-muted">
      {t('No questions match “{value}”. Try fewer or different words, or', { value: query.trim() })}{' '}<button type="button" onClick={() => { setQuery(''); setCategory('all') }} className="font-medium text-primary underline underline-offset-2">{t('show all questions')}</button>.
    </div>}
  </div>
}

function Answer({ item, terms, academyBasePath, focusable }: { item: FaqItem; terms: string[]; academyBasePath: string; focusable: boolean }) {
  const t = useT()
  const blocks: ReactNode[] = []
  for (const [i, para] of item.a.split(/\n\s*\n/).entries()) {
    const lines = para.split('\n')
    const intro = lines.filter((l) => !l.startsWith('- '))
    const bullets = lines.filter((l) => l.startsWith('- '))
    if (intro.length) blocks.push(<p key={`p${i}`}>{highlight(intro.join(' '), terms)}</p>)
    if (bullets.length) blocks.push(<ul key={`u${i}`} className="list-disc space-y-1 pl-5">{bullets.map((b) => <li key={b}>{highlight(b.slice(2), terms)}</li>)}</ul>)
  }
  return <div className="space-y-2 px-4 pb-4 text-sm leading-6 text-text-muted sm:px-5">
    {blocks}
    {item.slug && <Link href={`${academyBasePath}/${item.slug}`} tabIndex={focusable ? undefined : -1} className="inline-flex items-center gap-1 pt-1 text-xs font-semibold text-primary hover:underline">{t('Read the full article')}<MorphIcon icon={ArrowRight} className="h-3.5 w-3.5" /></Link>}
  </div>
}

/** Wraps literal occurrences of the search terms in <mark>. */
function highlight(text: string, terms: string[]): ReactNode {
  const usable = terms.filter((t) => t.length >= 2)
  if (!usable.length) return text
  const pattern = new RegExp(`(${usable.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi')
  // Matched without accents, like the search, then cut from the original text. Composed letters fold one to one.
  const original = Array.from(text.normalize('NFC'))
  const folded = original.map((letter) => { const plain = foldText(letter); return plain.length === 1 ? plain : letter }).join('')
  let position = 0
  const parts = folded.split(pattern).map((part) => original.slice(position, position += Array.from(part).length).join(''))
  return parts.map((part, i) => i % 2 ? <mark key={i} className="rounded bg-primary/15 px-0.5 text-text">{part}</mark> : <Fragment key={i}>{part}</Fragment>)
}
