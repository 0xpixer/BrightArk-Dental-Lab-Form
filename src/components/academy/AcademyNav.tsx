'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { BookOpen, ChevronDown, ChevronRight, ChevronUp, GraduationCap } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { ACADEMY_COURSES, ACADEMY_SECTIONS } from '@/lib/academy/academy'

interface NavArticle { slug: string; section: string; title: string }

// One request per page load, shared by every mount of the tree.
let navRequest: Promise<NavArticle[]> | null = null
function loadNavArticles(): Promise<NavArticle[]> {
  navRequest ??= fetch('/api/academy/nav').then((res) => (res.ok ? res.json() : { articles: [] })).then((data) => data.articles as NavArticle[]).catch(() => { navRequest = null; return [] })
  return navRequest
}

type Section = (typeof ACADEMY_SECTIONS)[number]

/** Inside a topic, "Plan Review: Staging" reads as just "Staging". */
export function navTitle(title: string): string {
  const match = /^([^:]{2,24}):\s+(.+)$/.exec(title)
  return match ? match[2] : title
}

/**
 * The sidebar's Academy entry as a wiki-style tree: Basic and Advanced Courses, their numbered topics
 * (the Academy sections), and each topic's articles. On the collapsed rail it is a single icon link.
 */
export function AcademyNav({ basePath, pathname, collapsed }: { basePath: string; pathname: string; collapsed: boolean }) {
  const inAcademy = pathname === basePath || (pathname.startsWith(`${basePath}/`) && !pathname.startsWith(`${basePath}/manage`))
  const currentSlug = inAcademy && pathname !== basePath ? pathname.slice(basePath.length + 1).split('/')[0] : null
  const [open, setOpen] = useState(inAcademy)
  const [articles, setArticles] = useState<NavArticle[] | null>(null)
  const [openTopics, setOpenTopics] = useState<Set<string>>(new Set())

  useEffect(() => { if (inAcademy) setOpen(true) }, [inAcademy])
  useEffect(() => { if (open && !articles) void loadNavArticles().then(setArticles) }, [open, articles])
  // Open the topic holding the article being read.
  const currentSection = currentSlug ? articles?.find((a) => a.slug === currentSlug)?.section : undefined
  useEffect(() => { if (currentSection) setOpenTopics((prev) => (prev.has(currentSection) ? prev : new Set(prev).add(currentSection))) }, [currentSection])

  const treeRef = useRef<HTMLDivElement>(null)
  useEffect(() => { if (currentSection) requestAnimationFrame(() => treeRef.current?.querySelector('[data-current]')?.scrollIntoView({ block: 'nearest' })) }, [currentSection, currentSlug])

  const toggleTopic = (id: string) => setOpenTopics((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next })
  const bySection = (id: string) => articles?.filter((a) => a.section === id) ?? []

  const topic = (section: Section, number: number | null) => {
    const items = bySection(section.id)
    const empty = articles !== null && items.length === 0
    const expanded = openTopics.has(section.id)
    const holdsCurrent = currentSection === section.id
    if (empty) return <li key={section.id} className="flex h-8 items-center gap-2 px-2 text-xs text-text-muted/60" title={`${section.title} — coming soon`}>
      {number !== null && <span className="w-4 shrink-0 text-right tabular-nums">{number}</span>}
      <span className="min-w-0 flex-1 truncate">{section.navLabel}</span>
      <span className="shrink-0 rounded-full bg-bg px-1.5 py-px text-[10px] font-medium">Soon</span>
    </li>
    return <li key={section.id}>
      <div className={`group flex min-h-8 items-center rounded-card pr-1 transition-colors ${holdsCurrent ? 'text-text' : 'text-text-muted hover:bg-bg hover:text-text'}`}>
        <Link href={`${basePath}#${section.id}`} title={section.title} className="flex min-w-0 flex-1 items-start gap-2 px-2 py-1.5 text-xs font-medium leading-4">
          {number !== null && <span className={`w-4 shrink-0 text-right tabular-nums ${holdsCurrent ? 'text-primary' : ''}`}>{number}</span>}
          <span>{section.navLabel}</span>
        </Link>
        <button type="button" onClick={() => toggleTopic(section.id)} aria-expanded={expanded} aria-label={`${expanded ? 'Hide' : 'Show'} ${section.navLabel} articles`} className="grid h-6 w-6 shrink-0 place-items-center rounded text-text-muted hover:bg-border/60 hover:text-text">
          <MorphIcon icon={ChevronRight} className={`h-3.5 w-3.5 transition-transform duration-150 ${expanded ? 'rotate-90' : ''}`} />
        </button>
      </div>
      {expanded && <ul className="mb-1 ml-[22px] space-y-px border-l border-border pl-2">
        {articles === null ? <li className="px-2 py-1 text-[11px] text-text-muted">Loading…</li> : items.map((a) => {
          const active = a.slug === currentSlug
          return <li key={a.slug}><Link href={`${basePath}/${a.slug}`} title={a.title} aria-current={active ? 'page' : undefined} data-current={active || undefined} className={`line-clamp-2 rounded-card px-2 py-1.5 text-[11px] leading-4 transition-colors ${active ? 'bg-[#fff7ed] font-semibold text-primary' : 'text-text-muted hover:bg-bg hover:text-text'}`}>{navTitle(a.title)}</Link></li>
        })}
      </ul>}
    </li>
  }

  const buttonClass = inAcademy ? 'bg-primary text-white' : open ? 'bg-bg text-text' : 'text-text-muted hover:bg-bg hover:text-text'

  return <div>
    {/* Collapsed desktop rail: a plain icon link to the Academy home. */}
    <Link href={basePath} title="Academy" className={`hidden h-10 items-center justify-center rounded-card px-2 transition-colors ${collapsed ? 'md:flex' : ''} ${inAcademy ? 'bg-primary text-white' : 'text-text-muted hover:bg-bg hover:text-text'}`}>
      <MorphIcon icon={GraduationCap} hoverIcon={BookOpen} className="h-[18px] w-[18px]" />
    </Link>
    <div className={collapsed ? 'md:hidden' : ''}>
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className={`flex h-10 w-full items-center gap-3 rounded-card px-3 text-sm font-semibold transition-colors max-md:h-11 ${buttonClass}`}>
        <MorphIcon icon={GraduationCap} hoverIcon={BookOpen} className="h-[18px] w-[18px]" />
        <span className="min-w-0 flex-1 truncate text-left">Academy</span>
        <span className="-ml-2.5 -mr-1.5 inline-flex"><MorphIcon icon={open ? ChevronUp : ChevronDown} className="h-4 w-4" /></span>
      </button>
      {open && <div ref={treeRef} className="ml-5 mt-1 border-l border-border pl-2">
        <Link href={basePath} aria-current={pathname === basePath ? 'page' : undefined} className={`flex h-8 items-center rounded-card px-2 text-xs font-medium transition-colors ${pathname === basePath ? 'bg-[#f0f0f0] text-text' : 'text-text-muted hover:bg-bg hover:text-text'}`}>All topics</Link>
        {ACADEMY_COURSES.map((course) => <div key={course.id} className="mt-2">
          <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-text-muted">{course.title}</p>
          <ul className="space-y-px">{ACADEMY_SECTIONS.filter((s) => s.course === course.id).map((s, i) => topic(s, i + 1))}</ul>
        </div>)}
        <ul className="mt-2 space-y-px">{ACADEMY_SECTIONS.filter((s) => s.course === null).map((s) => topic(s, null))}</ul>
      </div>}
    </div>
  </div>
}
