'use client'

import { useCallback, useEffect, useState, type ReactNode } from 'react'
import Link from 'next/link'
import type { IconNode } from 'lucide'
import {
  ArrowDownRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarRange,
  ChartColumn,
  ChevronDown,
  ChevronRight,
  Hourglass,
  ReceiptText,
  CircleCheck,
  ClipboardCheck,
  Cpu,
  Factory,
  Globe,
  HandCoins,
  Inbox,
  Layers,
  MessageCircle,
  Package,
  PencilLine,
  RefreshCw,
  Send,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  Target,
  TriangleAlert,
  Truck,
  UserPlus,
  Users,
  X,
} from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { categoryLabel, IDESIGN_PROGRESS_COLORS, IDESIGN_PROGRESS_OPTIONS } from '@/lib/idesign/orders'
import { ORDER_STATUS_CHART_COLORS, ORDER_STATUS_OPTIONS, ORDER_TERMINAL_STATUSES } from '@/lib/orderStatus'
import type { CurrencyAmount, TrendPoint } from '@/lib/overview/partner'
import type { AdminLabQueueItem, AdminQueue, AdminQueueItem } from '@/lib/overview/admin'
import type { OverviewPeriod } from '@/lib/overview/period'
import { rememberOverviewReturn } from './BackToOverview'
import { caseListHref, financeListHref, labListHref, type ScopeFilters } from '@/lib/overview/links'
import {
  AttentionGroup,
  CountBadge,
  EmptyState,
  formatMoney,
  KpiCard,
  LabStatusPill,
  ListSkeleton,
  Panel,
  ProgressPill,
  relativeDate,
  RowLink,
  StackedDistribution,
  TrendBars,
  ViewAll,
} from './PartnerOverview'
import HScroll from '@/components/ui/HScroll'

type Tab = 'aligners' | 'lab' | 'devices'
type Viewer = 'admin' | 'sales' | 'designer'

const ALIGNER_LIST = '/admin/idesign/orders'
const LAB_LIST = '/admin/submissions'
const FINANCE = '/admin/finance'
const LAB_ACTIVE_STATUSES = ORDER_STATUS_OPTIONS.map((option) => option.value).filter((status) => !ORDER_TERMINAL_STATUSES.includes(status))

const TABS: Array<[Tab, string]> = [['aligners', 'Clear Aligners'], ['lab', 'Dental Lab'], ['devices', 'Devices & Services']]

// Follow-up queues scroll inside the panel so a long backlog does not push the rest of the page down.
const FOLLOW_UP_SCROLL = '-mr-2 max-h-[360px] space-y-5 overflow-y-auto overscroll-contain pr-2 sm:max-h-[400px]'

const CATEGORY_COLORS: Record<string, string> = { iAlign: '#171717', iScan: '#f97316', 'Dental Lab': '#06b6d4', Others: '#a3a3a3' }

const ALIGNER_QUEUE_LABELS: Record<string, { title: string; hint: string; tone: 'primary' | 'neutral' }> = {
  design: { title: 'In design for 3+ days', hint: 'Publish a plan', tone: 'primary' },
  approval: { title: 'Awaiting doctor approval 5+ days', hint: 'Sales follow-up', tone: 'primary' },
  production: { title: 'Approved, ready for production', hint: 'Start production', tone: 'neutral' },
  unassigned: { title: 'Missing doctor or sales', hint: 'Assign accounts', tone: 'neutral' },
  entering: { title: 'Case info incomplete 5+ days', hint: 'Chase the clinic', tone: 'neutral' },
}

const LAB_QUEUE_LABELS: Record<string, { title: string; tone: 'primary' | 'neutral' }> = {
  pending: { title: 'Pending 2+ days, not started', tone: 'primary' },
  overdue: { title: 'Overdue in current status', tone: 'primary' },
  redo: { title: 'Re-do orders', tone: 'neutral' },
}

interface FinancePayload {
  counts: { invoiced: number; paid: number; unpaid: number; overdue: number; notInvoiced: number }
  invoiced: CurrencyAmount[]
  paid: CurrencyAmount[]
  unpaid: CurrencyAmount[]
  overdue: CurrencyAmount[]
}

interface Leader { id: number | null; name: string; newThisMonth: number; active: number }

interface RegisteredDoctor { id: number; name: string; clinicName: string | null; country: string | null; salesName: string | null; createdAt: string }

interface BasePayload {
  tab: Tab
  viewer: Viewer
  canSeeLab: boolean
  canSeeFinance: boolean
  canManageTargets: boolean
  options: { countries: string[]; sales: Array<{ id: number; name: string }>; doctors: Array<{ id: number; name: string }>; categories: string[] }
  finance: FinancePayload | null
  period: OverviewPeriod
  periodOptions: OverviewPeriod[]
  generatedAt: string
}

interface AlignerPayload extends BasePayload {
  aligners: {
    totals: { all: number; active: number; newThisMonth: number; newLastMonth: number; submitted: number; submittedPrevious: number; submittedApproved: number; submittedPaid: number; approvedThisMonth: number; approvedLastMonth: number; awaitingApproval: number; inDesign: number }
    pipeline: Record<string, number>
    queues: AdminQueue[]
    categories: string[]
    trend: Array<TrendPoint & { byCategory: Record<string, number> }>
    volume: Record<VolumeView, Array<TrendPoint & { byCategory: Record<string, number> }>>
    targets: { totalTarget: number; actual: number; percent: number | null }
    salesLeaderboard: Array<Leader & { id: number; paid: number; target: number; percent: number | null }>
    doctorLeaderboard: Leader[]
  }
  registered: RegisteredDoctor[] | null
  allTargets: Array<{ id: number; name: string; country: string | null; target: number }>
}

interface LabPayload extends BasePayload {
  lab: {
    metrics: { totals: { all: number; active: number; completed: number; overdue: number }; statusCounts: Record<string, number>; trend: TrendPoint[] }
    productMix: Array<{ label: string; count: number }>
    inTransitCount: number
    queues: Array<{ key: string; count: number; items: AdminLabQueueItem[] }>
    newThisMonth: number
    newLastMonth: number
    doctorLeaderboard: Leader[]
    salesLeaderboard: Leader[]
    newMessages: Array<{ orderId: number; orderNo: string; patientName: string; latestMessageAt: string }>
  }
}

interface DevicesPayload extends BasePayload {
  devices: {
    byCategory: Array<{ category: string; invoicedCount: number; invoiced: CurrencyAmount[]; paidCount: number; paid: CurrencyAmount[] }>
    products: Array<{ label: string; count: number }>
  }
}

type Payload = AlignerPayload | LabPayload | DevicesPayload

interface Filters { period: string; country: string; salesId: string; doctorId: string; category: string }
const EMPTY_FILTERS: Filters = { period: '', country: '', salesId: '', doctorId: '', category: '' }
const URL_FILTER_KEYS = ['period', 'country', 'salesId', 'doctorId', 'category'] as const

/** What every tile link carries: the overview's scope filters and the selected period. */
interface LinkContext { scope: ScopeFilters; period: OverviewPeriod | null; viewer: Viewer }

function previousLabel(period: OverviewPeriod | null) {
  return period?.kind === 'week' ? 'last week' : period?.kind === 'ytd' ? 'same period last year' : period?.kind === 'range' ? 'previous period' : 'last month'
}

/** "this week", "YTD", "in range" or "this month", for tile labels. */
function periodWord(period: OverviewPeriod | null) {
  return period?.kind === 'week' ? 'this week' : period?.kind === 'ytd' ? 'YTD' : period?.kind === 'range' ? 'in range' : 'this month'
}

export function AdminOverview({ viewer: initialViewer = 'admin' }: { viewer?: Viewer }) {
  const designer = initialViewer === 'designer'
  const [tab, setTab] = useState<Tab>('aligners')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const [ready, setReady] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [data, setData] = useState<Payload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingTargets, setEditingTargets] = useState(false)

  // Tab, period and filters live in the URL so a refresh, the back button or a shared link opens the same view.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const requested = params.get('tab')
    if (!designer && (requested === 'lab' || params.get('view') === 'dental-lab')) setTab('lab')
    else if (!designer && requested === 'devices') setTab('devices')
    setFilters(Object.fromEntries(URL_FILTER_KEYS.map((key) => [key, params.get(key)?.trim() ?? ''])) as unknown as Filters)
    setReady(true)
  }, [designer])

  const syncUrl = (nextTab: Tab, nextFilters: Filters) => {
    const url = new URL(window.location.href)
    url.searchParams.delete('view')
    if (nextTab !== 'aligners') url.searchParams.set('tab', nextTab)
    else url.searchParams.delete('tab')
    for (const key of URL_FILTER_KEYS) {
      if (nextFilters[key]) url.searchParams.set(key, nextFilters[key])
      else url.searchParams.delete(key)
    }
    window.history.replaceState(null, '', url)
  }

  const selectTab = (next: Tab) => {
    // Doctor and category filters are tab specific; period, country and sales carry over.
    const nextFilters = { ...filters, doctorId: '', category: '' }
    setTab(next)
    setFilters(nextFilters)
    syncUrl(next, nextFilters)
  }

  const updateFilter = (key: keyof Filters, value: string) => {
    const next = { ...filters, [key]: value }
    if (key === 'country') { next.salesId = ''; next.doctorId = '' }
    if (key === 'salesId') next.doctorId = ''
    setFilters(next)
    syncUrl(tab, next)
  }

  const load = useCallback(async () => {
    if (!ready) return
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({ tab })
    for (const [key, value] of Object.entries(filters)) if (value && (key !== 'category' || tab !== 'lab')) params.set(key, value)
    try {
      const response = await fetch(`/api/admin/overview?${params}`, { cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? 'Unable to load the overview')
      setData(payload)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load the overview')
    } finally {
      setLoading(false)
    }
  }, [tab, filters, ready])

  useEffect(() => { void load() }, [load])

  const current = data?.tab === tab ? data : null
  const alignerData = current && 'aligners' in current ? current : null
  const labData = current && 'lab' in current ? current : null
  const devicesData = current && 'devices' in current ? current : null
  const viewer = data?.viewer ?? initialViewer
  const sales = viewer === 'sales'
  const options = data?.options
  const showSalesFilter = !sales || (options?.sales.length ?? 0) > 1
  const showCategory = tab !== 'lab'
  const activeFilters = (['country', 'salesId', 'doctorId', 'category'] as const).filter((key) => filters[key] && (showCategory || key !== 'category')).length
  const period = data?.period ?? null
  // "Custom range…" shows the From / To pickers; a range period keeps them open.
  const [customPeriod, setCustomPeriod] = useState(false)
  const showRange = customPeriod || period?.kind === 'range'
  const links: LinkContext = {
    scope: { country: filters.country, salesId: filters.salesId, doctorId: filters.doctorId, category: showCategory ? filters.category : '' },
    period,
    viewer,
  }
  const filterColumns = ['', '', '', 'md:grid-cols-3', 'md:grid-cols-4', 'md:grid-cols-5'][3 + (showSalesFilter ? 1 : 0) + (showCategory ? 1 : 0)]

  return (
    <div className="mx-auto w-full max-w-7xl space-y-5 pb-10" onClickCapture={rememberOverviewReturn}>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{sales ? 'Overview' : 'Operations'}</p>
          <h1 className="mt-1 text-2xl font-semibold leading-tight text-text sm:text-[28px]">{designer ? 'Design overview' : 'Overview'}{filters.country ? <span className="text-text-muted"> · {filters.country}</span> : ''}</h1>
          <p className="mt-1 text-sm text-text-muted">{designer ? 'Cases waiting on design and approval.' : sales ? 'What is happening across your doctors.' : 'What needs follow-up across BrightArk today.'}</p>
        </div>
        {!designer && (
          <nav className="grid grid-cols-3 rounded-card border border-border bg-surface p-1 sm:inline-grid" aria-label="Overview section">
            {TABS.map(([value, label]) => (
              <button key={value} type="button" onClick={() => selectTab(value)} aria-pressed={tab === value} className={`h-10 rounded px-2 text-[13px] font-semibold transition-colors sm:h-9 sm:px-5 sm:text-sm ${tab === value ? 'bg-text text-white shadow-sm' : 'text-text-muted hover:text-text'}`}>{label}</button>
            ))}
          </nav>
        )}
      </header>

      {/* Filters: always visible on desktop, collapsible on phones (the period stays visible). */}
      <section className="rounded-card border border-border bg-surface">
        <div className="grid gap-3 p-4 md:hidden">
          <PeriodSelect value={period?.value ?? filters.period} period={period} options={data?.periodOptions} custom={showRange} onChange={(value) => updateFilter('period', value)} onCustom={setCustomPeriod} />
          {showRange && <PeriodRange period={period} onChange={(value) => updateFilter('period', value)} />}
        </div>
        <button type="button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen} className="flex h-12 w-full items-center justify-between gap-3 border-t border-border px-4 text-sm font-semibold text-text md:hidden">
          <span className="flex items-center gap-2"><MorphIcon icon={SlidersHorizontal} className="h-4 w-4" />Filters{activeFilters ? <span className="rounded-full bg-text px-2 py-0.5 text-[11px] text-white">{activeFilters}</span> : null}</span>
          <span className="text-xs font-medium text-text-muted">{filters.country || 'All countries'}</span>
        </button>
        <div className={`${filtersOpen ? 'grid' : 'hidden'} gap-3 border-t border-border p-4 md:grid md:border-0`}>
          <div className={`grid gap-3 ${filterColumns}`}>
            <div className="hidden md:block"><PeriodSelect value={period?.value ?? filters.period} period={period} options={data?.periodOptions} custom={showRange} onChange={(value) => updateFilter('period', value)} onCustom={setCustomPeriod} /></div>
            <FilterSelect icon={Globe} label="Country" value={filters.country} onChange={(value) => updateFilter('country', value)} allLabel="All countries" options={(options?.countries ?? []).map((value) => ({ value, label: value }))} />
            {showSalesFilter && <FilterSelect icon={Users} label="Sales" value={filters.salesId} onChange={(value) => updateFilter('salesId', value)} allLabel={sales ? 'My team' : 'All sales'} options={(options?.sales ?? []).map((item) => ({ value: String(item.id), label: item.name }))} />}
            <FilterSelect icon={Stethoscope} label="Doctor" value={filters.doctorId} onChange={(value) => updateFilter('doctorId', value)} allLabel={sales ? 'All my doctors' : 'All doctors'} options={(options?.doctors ?? []).map((item) => ({ value: String(item.id), label: item.name }))} />
            {showCategory && <FilterSelect icon={Layers} label="Category" value={filters.category} onChange={(value) => updateFilter('category', value)} allLabel="All categories" options={(options?.categories ?? []).map((value) => ({ value, label: categoryLabel(value) }))} />}
          </div>
          {showRange && <PeriodRange period={period} onChange={(value) => updateFilter('period', value)} className="hidden max-w-md md:grid" />}
          {(activeFilters > 0 || filters.period) && <button type="button" onClick={() => { setCustomPeriod(false); setFilters(EMPTY_FILTERS); syncUrl(tab, EMPTY_FILTERS) }} className="h-10 rounded-card border border-border text-xs font-semibold text-text hover:bg-bg md:h-8 md:w-fit md:justify-self-end md:px-3">Reset filters</button>}
        </div>
      </section>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{error}</span>
          <button type="button" onClick={() => void load()} className="grid h-9 w-9 place-items-center rounded hover:bg-red-100" title="Retry"><MorphIcon icon={RefreshCw} className="h-4 w-4" /><span className="sr-only">Retry</span></button>
        </div>
      )}

      {tab === 'aligners' && <AlignerTab data={alignerData} loading={loading || !alignerData} links={links} onEditTargets={() => setEditingTargets(true)} />}
      {tab === 'lab' && <LabTab data={labData} loading={loading || !labData} links={links} />}
      {tab === 'devices' && <DevicesTab data={devicesData} loading={loading || !devicesData} links={links} />}

      {data && <p className="text-right text-[11px] text-text-muted">Updated {new Date(data.generatedAt).toLocaleTimeString('en-AU', { hour: 'numeric', minute: '2-digit' })}</p>}

      {editingTargets && alignerData && <TargetsDialog rows={alignerData.allTargets} onClose={() => setEditingTargets(false)} onSaved={async () => { setEditingTargets(false); await load() }} />}
    </div>
  )
}

const CUSTOM_PERIOD = 'custom'

/** Preset periods plus "Custom range…", which shows the PeriodRange pickers. */
function PeriodSelect({ value, period, options, custom, onChange, onCustom }: { value: string; period: OverviewPeriod | null; options?: BasePayload['periodOptions']; custom: boolean; onChange: (value: string) => void; onCustom: (open: boolean) => void }) {
  const isPreset = Boolean(options?.some((option) => option.value === value))
  const selected = custom ? CUSTOM_PERIOD : value
  return (
    <label className="block min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-muted"><MorphIcon icon={CalendarRange} className="h-3.5 w-3.5" />Period</span>
      <select value={selected} onChange={(event) => { if (event.target.value === CUSTOM_PERIOD) onCustom(true); else { onCustom(false); onChange(event.target.value) } }} className="h-11 w-full rounded-card border border-text bg-surface px-3 text-sm font-semibold text-text outline-none focus:ring-2 focus:ring-text/10 md:h-10">
        {!options && <option value={selected}>Loading…</option>}
        {options && <>
          {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          {/* A month or week opened from an older link stays selectable. */}
          {!isPreset && !custom && period && <option value={period.value}>{period.label}</option>}
          <option value={CUSTOM_PERIOD}>Custom range…</option>
        </>}
      </select>
    </label>
  )
}

/** From / To pickers for a custom range; applies as soon as both dates are valid. */
function PeriodRange({ period, onChange, className = 'grid' }: { period: OverviewPeriod | null; onChange: (value: string) => void; className?: string }) {
  const today = new Date().toISOString().slice(0, 10)
  const clamp = (value: string) => (value > today ? today : value)
  const [from, setFrom] = useState(period ? period.start : '')
  const [to, setTo] = useState(period ? clamp(period.end) : '')
  useEffect(() => {
    if (period?.kind === 'range') { setFrom(period.start); setTo(period.end) }
  }, [period?.kind, period?.start, period?.end])
  const apply = (nextFrom: string, nextTo: string) => {
    setFrom(nextFrom)
    setTo(nextTo)
    if (nextFrom && nextTo && nextFrom <= nextTo) onChange(`range:${nextFrom}_${nextTo}`)
  }
  const inputClass = 'h-11 w-full min-w-0 rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10'
  return (
    <div className={`grid-cols-2 gap-3 ${className}`}>
      <label className="min-w-0"><span className="mb-1 block text-[11px] font-medium text-text-muted">From</span><input type="date" value={from} max={to || today} onChange={(event) => apply(event.target.value, to)} className={inputClass} /></label>
      <label className="min-w-0"><span className="mb-1 block text-[11px] font-medium text-text-muted">To</span><input type="date" value={to} min={from || undefined} max={today} onChange={(event) => apply(from, event.target.value)} className={inputClass} /></label>
    </div>
  )
}

function Delta({ current, previous, period, noun = 'cases' }: { current: number; previous: number; period: OverviewPeriod | null; noun?: string }) {
  const label = previousLabel(period)
  if (!previous) return <>{current > 0 ? `First ${noun} vs ${label}` : `Same as ${label}`}</>
  const change = Math.round((current - previous) / previous * 100)
  if (change === 0) return <>Same as {label} ({previous})</>
  return <span className={`inline-flex items-center gap-0.5 ${change > 0 ? 'text-green-700' : 'text-red-600'}`}><MorphIcon icon={change > 0 ? ArrowUpRight : ArrowDownRight} className="h-3 w-3" />{Math.abs(change)}% vs {label} ({previous})</span>
}

/** Row heading. With onToggle the title becomes a button that opens and closes the row. */
function SectionHeading({ children, hint, open, onToggle }: { children: ReactNode; hint?: ReactNode; open?: boolean; onToggle?: () => void }) {
  const title = <><span className="h-3.5 w-1 shrink-0 rounded-full bg-primary" aria-hidden="true" />{children}</>
  return (
    <div className="flex min-h-6 items-center justify-between gap-3 px-0.5">
      <h2 className={`text-[11px] font-semibold uppercase tracking-[0.12em] text-text-muted ${onToggle ? 'shrink-0' : 'flex shrink-0 items-center gap-2'}`}>
        {onToggle
          ? <button type="button" onClick={onToggle} aria-expanded={open} className="flex items-center gap-2 whitespace-nowrap text-left uppercase hover:text-text">
              {title}
              <MorphIcon icon={ChevronDown} className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? '' : '-rotate-90'}`} />
            </button>
          : title}
      </h2>
      {hint && <div className="flex min-w-0 items-center gap-2 truncate text-[11px] text-text-muted">{hint}</div>}
    </div>
  )
}

/** Period tiles for one Finance tab. Invoiced and Unpaid go by invoice date, Paid by payment date, Overdue is right now. */
function FinanceSnapshot({ finance, loading, title, tab, links, categoryScope = true, open = true, onToggle }: { finance: FinancePayload | null; loading: boolean; title: string; tab: 'aligners' | 'dental' | 'devices'; links: LinkContext; categoryScope?: boolean; open?: boolean; onToggle?: () => void }) {
  if (!finance && !loading) return null
  const period = links.period
  const scope = { ...links.scope, category: categoryScope ? links.scope.category : '', tab }
  const invoiceRange = period ? { invoiceFrom: period.start, invoiceTo: period.end } : {}
  const amounts = (values: CurrencyAmount[] | undefined, basis: string) => `${values?.length ? values.map(formatMoney).join(' · ') : '—'} · ${basis}`
  const overdue = finance?.counts.overdue ?? 0
  return (
    <section className="space-y-2.5">
      <SectionHeading hint={<>
        <span className="truncate">{period?.label}{finance ? ` · ${finance.counts.notInvoiced} not yet invoiced` : ''}</span>
        <Link href={financeListHref(FINANCE, scope)} className="inline-flex shrink-0 items-center gap-0.5 font-semibold text-text hover:underline">Finance<MorphIcon icon={ChevronRight} className="h-3 w-3" /></Link>
      </>} open={open} onToggle={onToggle}>{title}</SectionHeading>
      {open && <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="Invoiced" value={finance?.counts.invoiced ?? 0} hint={amounts(finance?.invoiced, 'by invoice date')} icon={ReceiptText} href={financeListHref(FINANCE, { ...scope, invoiced: true, ...invoiceRange })} loading={loading} />
        <KpiCard label="Paid" value={finance?.counts.paid ?? 0} hint={amounts(finance?.paid, 'by payment date')} icon={HandCoins} href={financeListHref(FINANCE, { ...scope, status: 'Paid', ...(period ? { paidFrom: period.start, paidTo: period.end } : {}) })} loading={loading} />
        <KpiCard label="Unpaid" value={finance?.counts.unpaid ?? 0} hint={amounts(finance?.unpaid, 'invoiced in period')} icon={Hourglass} href={financeListHref(FINANCE, { ...scope, status: 'Unpaid', ...invoiceRange })} loading={loading} />
        <KpiCard label="Overdue" value={overdue} hint={amounts(finance?.overdue, 'right now')} icon={TriangleAlert} href={financeListHref(FINANCE, { ...scope, overdue: true })} accent={overdue > 0} loading={loading} />
      </div>}
    </section>
  )
}

// ---------- Clear Aligners ----------

function AlignerTab({ data, loading, links, onEditTargets }: { data: AlignerPayload | null; loading: boolean; links: LinkContext; onEditTargets: () => void }) {
  const [showRegistered, setShowRegistered] = useState(false)
  // The first row starts open; the others open and close from their headings.
  const [openRows, setOpenRows] = useState({ overview: true, payments: false, cases: false })
  const toggleRow = (row: keyof typeof openRows) => setOpenRows((current) => ({ ...current, [row]: !current[row] }))
  const aligners = data?.aligners
  const totals = aligners?.totals
  const queues = (aligners?.queues ?? []).filter((item) => item.count > 0)
  const attention = queues.reduce((sum, item) => sum + item.count, 0)
  const pipelineSegments = IDESIGN_PROGRESS_OPTIONS.map((status) => ({ key: status, label: status, count: aligners?.pipeline[status] ?? 0, color: IDESIGN_PROGRESS_COLORS[status] ?? '#a3a3a3' }))
  const targets = aligners?.targets
  // Decided from the viewer while loading, so the tile rows keep their shape.
  const showTargets = data ? Boolean(data.canSeeFinance) : links.viewer !== 'designer'
  const period = links.period
  const scope = links.scope
  const created = period ? { createdFrom: period.start, createdTo: period.end } : {}
  const approved = period ? { approvedFrom: period.start, approvedTo: period.end } : {}
  // Active and To approve count cases that existed by the end of the period.
  const existing = period ? { createdTo: period.end } : {}
  const weekly = period?.kind === 'week'
  const ytd = period?.kind === 'ytd'
  const ranged = period?.kind === 'range'
  // Overview row funnel: the cases submitted in the period, then those of them approved or paid (at any time).
  const submittedCohort = { ...scope, ...created, submitted: true }
  const share = (part: number, whole: number) => whole ? `${Math.round(part / whole * 100)}% of submitted` : 'Nothing submitted'
  const showRegister = data ? data.registered !== null : links.viewer !== 'designer'

  return (
    <div className="space-y-5">
      <section className="space-y-2.5">
        <SectionHeading hint={period?.label} open={openRows.overview} onToggle={() => toggleRow('overview')}>Funnel</SectionHeading>
        {openRows.overview && <div className={`grid grid-cols-2 gap-3 ${showRegister && showTargets ? 'lg:grid-cols-4' : 'lg:grid-cols-2'}`}>
          {showRegister && <KpiCard label="Register" value={data?.registered?.length ?? 0} hint="New doctor accounts" icon={UserPlus} onClick={() => setShowRegistered(true)} loading={loading} />}
          <KpiCard label="Submit" value={totals?.submitted ?? 0} hint={totals ? <Delta current={totals.submitted} previous={totals.submittedPrevious} period={period} noun="orders" /> : undefined} icon={Send} href={caseListHref(ALIGNER_LIST, submittedCohort)} loading={loading} />
          <KpiCard label="Approve" value={totals?.submittedApproved ?? 0} hint={totals ? share(totals.submittedApproved, totals.submitted) : undefined} icon={BadgeCheck} href={caseListHref(ALIGNER_LIST, { ...submittedCohort, approved: true })} loading={loading} />
          {showTargets && <KpiCard label="Pay" value={totals?.submittedPaid ?? 0} hint={totals ? share(totals.submittedPaid, totals.submitted) : undefined} icon={HandCoins} href={caseListHref(ALIGNER_LIST, { ...submittedCohort, paid: true })} loading={loading} />}
        </div>}
      </section>

      {data?.canSeeFinance !== false && <FinanceSnapshot finance={data?.finance ?? null} loading={loading} title="Aligner payments" tab="aligners" links={links} open={openRows.payments} onToggle={() => toggleRow('payments')} />}

      <section className="space-y-2.5">
        <SectionHeading open={openRows.cases} onToggle={() => toggleRow('cases')}>Clear Aligner Cases</SectionHeading>
        {openRows.cases && <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <KpiCard label="Active cases" value={totals?.active ?? 0} hint={`${totals?.inDesign ?? 0} in design · ${totals?.all ?? 0} total`} icon={Layers} href={caseListHref(ALIGNER_LIST, { ...scope, ...existing, open: true })} loading={loading} />
          <KpiCard label={`New ${periodWord(period)}`} value={totals?.newThisMonth ?? 0} hint={totals ? <Delta current={totals.newThisMonth} previous={totals.newLastMonth} period={period} /> : undefined} icon={Sparkles} href={caseListHref(ALIGNER_LIST, { ...scope, ...created })} loading={loading} />
          <KpiCard label={`Approved ${periodWord(period)}`} value={totals?.approvedThisMonth ?? 0} hint={totals ? <Delta current={totals.approvedThisMonth} previous={totals.approvedLastMonth} period={period} noun="approvals" /> : undefined} icon={BadgeCheck} href={caseListHref(ALIGNER_LIST, { ...scope, ...approved })} loading={loading} />
          <KpiCard label="To approve" value={totals?.awaitingApproval ?? 0} hint="Waiting on doctors" icon={ClipboardCheck} href={caseListHref(ALIGNER_LIST, { ...scope, ...existing, progress: 'Awaiting Approval' })} loading={loading} />
          {showTargets
            ? <KpiCard label={weekly ? 'Weekly target' : ytd ? 'YTD target' : ranged ? 'Range target' : 'Monthly target'} value={targets?.totalTarget ? <>{targets.actual}<span className="text-base text-text-muted">/{targets.totalTarget}</span></> : targets?.actual ?? 0} hint={targets?.totalTarget ? `${targets.percent}% of target reached${weekly || ranged ? ' · pro-rated' : ytd ? ' · monthly targets added up' : ''}` : 'No targets set yet'} icon={Target} href="#sales-targets" accent={Boolean(targets?.percent && targets.percent >= 100)} loading={loading} />
            : <KpiCard label="Ready for production" value={aligners?.pipeline.Approved ?? 0} hint="Approved plans" icon={Factory} href={caseListHref(ALIGNER_LIST, { ...scope, progress: 'Approved' })} loading={loading} />}
        </div>}
      </section>

      <div className={`grid gap-5 ${showTargets ? 'xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]' : ''}`}>
        <Panel title="Needs follow-up" subtitle={loading ? 'Loading…' : attention ? 'Oldest first in each group · right now' : 'Nothing is stuck'} icon={Inbox} action={<CountBadge value={attention} tone="primary" />}>
          {loading ? <ListSkeleton rows={5} /> : attention === 0 ? <EmptyState icon={CircleCheck} title="All on track" body="Cases stuck in design or approval will appear here." /> : (
            <div className={FOLLOW_UP_SCROLL}>
              {queues.map((group) => {
                const meta = ALIGNER_QUEUE_LABELS[group.key]
                const warnAt = group.key === 'design' ? 3 : group.key === 'production' || group.key === 'unassigned' ? 7 : 5
                return (
                  <AttentionGroup key={group.key} title={meta.title} count={group.count} tone={meta.tone}>
                    {group.items.map((item: AdminQueueItem) => (
                      <RowLink key={item.id} href={`${ALIGNER_LIST}/${item.id}`} title={item.patientName}
                        subtitle={<>{item.orderNo} · {item.doctorName ?? 'No doctor'} · {item.salesName ?? 'No sales'}</>}
                        trailing={<Age days={item.ageDays} warnAt={warnAt} />} />
                    ))}
                    {group.count > group.items.length && <Link href={group.key === 'unassigned' ? caseListHref(ALIGNER_LIST, { ...scope, open: true }) : caseListHref(ALIGNER_LIST, { ...scope, progress: group.items[0]?.latestProgress })} className="block px-3 py-2.5 text-center text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">+{group.count - group.items.length} more</Link>}
                  </AttentionGroup>
                )
              })}
            </div>
          )}
        </Panel>

        {showTargets && (
          <div id="sales-targets" className="scroll-mt-4">
            <Panel title="Sales targets" subtitle={`Paid clear aligner cases vs target · ${period?.label ?? ''}`} icon={Target} action={data?.canManageTargets ? <button type="button" onClick={onEditTargets} className="inline-flex h-8 items-center gap-1.5 rounded-card border border-border px-2.5 text-xs font-semibold text-text hover:bg-bg"><MorphIcon icon={PencilLine} className="h-3.5 w-3.5" />Edit</button> : undefined}>
              {loading ? <ListSkeleton rows={4} /> : aligners!.salesLeaderboard.length === 0 ? <EmptyState icon={Target} title="No sales accounts" body="Sales in this country will appear here." /> : (
                <div>
                  {targets?.totalTarget ? (
                    <div className="mb-4 rounded-card bg-bg p-3">
                      <div className="flex items-end justify-between gap-2"><p className="text-xs font-medium text-text-muted">Team total{weekly ? ' (weekly share of monthly targets)' : ytd ? ' (monthly targets added up)' : ranged ? ' (pro-rated monthly targets)' : ''}</p><p className="text-sm font-semibold tabular-nums text-text">{targets.actual} / {targets.totalTarget}</p></div>
                      <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface"><div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${Math.min(100, targets.percent ?? 0)}%` }} /></div>
                    </div>
                  ) : null}
                  <ul className="space-y-3.5">
                    {aligners!.salesLeaderboard.map((row) => (
                      <li key={row.id}>
                        <Link href={financeListHref(FINANCE, { ...scope, tab: 'aligners', status: 'Paid', salesId: String(row.id), ...(period ? { paidFrom: period.start, paidTo: period.end } : {}) })} className="block rounded px-1 py-0.5 hover:bg-bg">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="min-w-0 truncate font-semibold text-text">{row.name}</span>
                            <span className="shrink-0 tabular-nums text-text-muted"><b className="text-text">{row.paid}</b>{row.target ? ` / ${row.target}` : ' · no target'}{row.percent !== null && <span className={`ml-1.5 font-semibold ${row.percent >= 100 ? 'text-green-700' : 'text-text'}`}>{row.percent}%</span>}</span>
                          </div>
                          <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-bg">
                            <div className={`h-full rounded-full ${row.percent !== null && row.percent >= 100 ? 'bg-green-500' : 'bg-primary'}`} style={{ width: row.target ? `${Math.min(100, row.percent ?? 0)}%` : '0%' }} />
                          </div>
                          <p className="mt-1 text-[11px] text-text-muted">{row.active} active cases</p>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Panel>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Case pipeline" subtitle={`${Object.values(aligners?.pipeline ?? {}).reduce((sum, value) => sum + value, 0)} cases by current stage · tap to open`} icon={Factory} action={<ViewAll href={caseListHref(ALIGNER_LIST, scope)} />}>
          <StackedDistribution segments={pipelineSegments} total={Object.values(aligners?.pipeline ?? {}).reduce((sum, value) => sum + value, 0)} loading={loading} hrefFor={(key) => caseListHref(ALIGNER_LIST, { ...scope, progress: key })} />
        </Panel>
        <CaseVolume volume={aligners?.volume} categories={aligners?.categories ?? []} loading={loading} showPaid={Boolean(data?.canSeeFinance)} />
      </div>

      <Leaderboard title="Top doctors" subtitle={`New cases ${period ? `· ${period.label}` : ''}, then active cases`} icon={Stethoscope} rows={aligners?.doctorLeaderboard ?? []} loading={loading} empty="Doctors with cases will be ranked here." />

      {showRegistered && data?.registered && <RegisteredDialog rows={data.registered} period={period} onClose={() => setShowRegistered(false)} />}
    </div>
  )
}

function RegisteredDialog({ rows, period, onClose }: { rows: RegisteredDoctor[]; period: OverviewPeriod | null; onClose: () => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="registered-title" onClick={onClose}>
      <div className="flex max-h-[90dvh] w-full max-w-3xl flex-col rounded-t-2xl bg-surface shadow-xl sm:rounded-card" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div><h2 id="registered-title" className="text-base font-semibold text-text">New doctor accounts</h2><p className="mt-0.5 text-xs text-text-muted">{rows.length} registered · {period?.label}</p></div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-card hover:bg-bg" aria-label="Close"><MorphIcon icon={X} className="h-4 w-4" /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {rows.length === 0 ? <div className="p-5"><EmptyState icon={UserPlus} title="No new doctors" body="Doctor accounts created in this period will be listed here." /></div> : (
            <>
              <ul className="divide-y divide-border md:hidden">
                {rows.map((row) => (
                  <li key={row.id} className="px-5 py-3">
                    <p className="text-sm font-semibold text-text">{row.name}</p>
                    <p className="mt-0.5 text-xs text-text-muted">{[row.clinicName, row.country, row.salesName].filter(Boolean).join(' · ') || '—'}</p>
                    <p className="mt-0.5 text-[11px] text-text-muted">Registered {relativeDate(row.createdAt).toLowerCase()}</p>
                  </li>
                ))}
              </ul>
              <HScroll className="hidden md:block">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-bg text-left text-[11px] font-semibold uppercase tracking-wider text-text-muted"><tr><th className="px-5 py-2.5">Doctor</th><th className="px-3 py-2.5">Clinic</th><th className="px-3 py-2.5">Country</th><th className="px-3 py-2.5">Sales</th><th className="px-5 py-2.5 text-right">Registered</th></tr></thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => (
                      <tr key={row.id}>
                        <td className="px-5 py-3 font-semibold text-text">{row.name}</td>
                        <td className="px-3 py-3 text-text-muted">{row.clinicName || '—'}</td>
                        <td className="px-3 py-3 text-text-muted">{row.country || '—'}</td>
                        <td className="px-3 py-3 text-text-muted">{row.salesName || '—'}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right tabular-nums text-text-muted">{new Date(row.createdAt).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </HScroll>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- Dental Lab ----------

function LabTab({ data, loading, links }: { data: LabPayload | null; loading: boolean; links: LinkContext }) {
  const lab = data?.lab
  const totals = lab?.metrics.totals
  const counts = lab?.metrics.statusCounts ?? {}
  const queues = (lab?.queues ?? []).filter((item) => item.count > 0)
  const attention = queues.reduce((sum, item) => sum + item.count, 0) + (lab?.newMessages.length ?? 0)
  const statusSegments = ORDER_STATUS_OPTIONS.map((status) => ({ key: status.value, label: status.label, count: counts[status.value] ?? 0, color: ORDER_STATUS_CHART_COLORS[status.value] }))
  const productMax = Math.max(1, ...(lab?.productMix ?? []).map((item) => item.count))
  const period = links.period
  const { category: _category, ...scope } = links.scope
  const labHref = (status?: string | string[], extra: { createdFrom?: string; createdTo?: string } = {}) => labListHref(LAB_LIST, { ...scope, status, ...extra })

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard label="In progress" value={totals?.active ?? 0} hint={`${totals?.all ?? 0} orders in total`} icon={Package} href={labHref(LAB_ACTIVE_STATUSES)} loading={loading} />
        <KpiCard label={`New ${periodWord(period)}`} value={lab?.newThisMonth ?? 0} hint={lab ? <Delta current={lab.newThisMonth} previous={lab.newLastMonth} period={period} noun="orders" /> : undefined} icon={Sparkles} href={labHref(undefined, period ? { createdFrom: period.start, createdTo: period.end } : {})} loading={loading} />
        <KpiCard label="In production" value={counts.in_production ?? 0} hint={`${lab?.inTransitCount ?? 0} shipped, on the way`} icon={Truck} href={labHref('in_production')} loading={loading} />
        <KpiCard label="Overdue" value={totals?.overdue ?? 0} hint={totals?.overdue ? 'No status change for 3+ days' : 'Everything on track'} icon={TriangleAlert} href={labHref('overdue')} accent={Boolean(totals?.overdue)} loading={loading} />
      </div>

      <FinanceSnapshot finance={data?.finance ?? null} loading={loading} title="Dental lab payments" tab="dental" links={links} categoryScope={false} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Panel title="Needs follow-up" subtitle={loading ? 'Loading…' : attention ? 'Oldest first in each group · right now' : 'Nothing is stuck'} icon={Inbox} action={<CountBadge value={attention} tone="primary" />}>
          {loading ? <ListSkeleton rows={5} /> : attention === 0 ? <EmptyState icon={CircleCheck} title="All on track" body="Stale, overdue and re-do orders will appear here." /> : (
            <div className={FOLLOW_UP_SCROLL}>
              {lab!.newMessages.length > 0 && (
                <AttentionGroup title="Unread messages from clinics" count={lab!.newMessages.length} tone="primary">
                  {lab!.newMessages.map((message) => <RowLink key={message.orderId} href={`${LAB_LIST}/${message.orderId}?messages=open`} title={message.patientName} subtitle={<>{message.orderNo} · {relativeDate(message.latestMessageAt)}</>} trailing={<MorphIcon icon={MessageCircle} className="h-4 w-4 text-red-500" />} />)}
                </AttentionGroup>
              )}
              {queues.map((group) => (
                <AttentionGroup key={group.key} title={LAB_QUEUE_LABELS[group.key].title} count={group.count} tone={LAB_QUEUE_LABELS[group.key].tone}>
                  {group.items.map((item) => (
                    <RowLink key={item.id} href={`${LAB_LIST}/${item.id}`} title={item.patientName} subtitle={<>{item.orderNo} · {item.doctorName ?? 'Unknown doctor'}</>}
                      trailing={<><span className="hidden sm:inline-flex"><LabStatusPill status={item.status} /></span><Age days={item.ageDays} warnAt={group.key === 'pending' ? 2 : 3} /></>} />
                  ))}
                  {group.count > group.items.length && <Link href={labHref(group.key)} className="block px-3 py-2.5 text-center text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">+{group.count - group.items.length} more</Link>}
                </AttentionGroup>
              ))}
            </div>
          )}
        </Panel>

        <Panel title="Order status" subtitle={`${totals?.all ?? 0} orders · tap to open`} icon={Layers} action={<ViewAll href={labHref()} />}>
          <StackedDistribution segments={statusSegments} total={totals?.all ?? 0} loading={loading} hrefFor={(key) => labHref(key)} />
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Order volume" subtitle="Submitted orders per month · last 6 months" icon={ChartColumn}>
          <TrendBars points={lab?.metrics.trend ?? []} loading={loading} unit="orders" />
        </Panel>
        <Panel title="Products" subtitle="Order mix by treatment type" icon={Package}>
          {loading ? <ListSkeleton rows={3} /> : lab!.productMix.length === 0 ? <EmptyState icon={Package} title="No orders yet" body="Product mix appears once orders come in." /> : (
            <ul className="space-y-3">
              {lab!.productMix.map((item) => (
                <li key={item.label}>
                  <div className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate font-medium text-text">{item.label}</span><span className="shrink-0 font-semibold tabular-nums text-text">{item.count}</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-text" style={{ width: `${item.count / productMax * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Leaderboard title="Top doctors" subtitle={`New orders · ${period?.label ?? ''}, then active orders`} icon={Stethoscope} rows={lab?.doctorLeaderboard ?? []} loading={loading} empty="Doctors with orders will be ranked here." />
        <Leaderboard title="Sales" subtitle={`Orders from each sales rep's doctors · ${period?.label ?? ''}`} icon={Users} rows={lab?.salesLeaderboard ?? []} loading={loading} empty="Assign doctors to sales to see this." />
      </div>
    </div>
  )
}

// ---------- Devices & Services ----------

function DevicesTab({ data, loading, links }: { data: DevicesPayload | null; loading: boolean; links: LinkContext }) {
  const devices = data?.devices
  const period = links.period
  const invoiceRange = period ? { invoiceFrom: period.start, invoiceTo: period.end } : {}
  const paidRange = period ? { paidFrom: period.start, paidTo: period.end } : {}
  const productMax = Math.max(1, ...(devices?.products ?? []).map((item) => item.count))
  return (
    <div className="space-y-5">
      <FinanceSnapshot finance={data?.finance ?? null} loading={loading} title="Devices & Services payments" tab="devices" links={links} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="By category" subtitle={`Invoiced and paid · ${period?.label ?? ''}`} icon={Cpu} action={<ViewAll href={financeListHref(FINANCE, { ...links.scope, tab: 'devices' })} label="Finance" />}>
          {loading ? <ListSkeleton rows={2} /> : devices!.byCategory.length === 0 ? <EmptyState icon={Cpu} title="Nothing this period" body="Device and service invoices issued or paid in the period appear here." /> : (
            <ul className="space-y-2">
              {devices!.byCategory.map((row) => (
                <li key={row.category} className="rounded-card border border-border p-3">
                  <p className="text-sm font-semibold text-text">{categoryLabel(row.category)}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                    <Link href={financeListHref(FINANCE, { ...links.scope, category: row.category, tab: 'devices', invoiced: true, ...invoiceRange })} className="rounded bg-bg px-2.5 py-2 hover:bg-border/60">
                      <p className="text-text-muted">Invoiced · {row.invoicedCount}</p>
                      <p className="mt-0.5 truncate font-semibold tabular-nums text-text">{row.invoiced.length ? row.invoiced.map(formatMoney).join(' · ') : '—'}</p>
                    </Link>
                    <Link href={financeListHref(FINANCE, { ...links.scope, category: row.category, tab: 'devices', status: 'Paid', ...paidRange })} className="rounded bg-bg px-2.5 py-2 hover:bg-border/60">
                      <p className="text-text-muted">Paid · {row.paidCount}</p>
                      <p className="mt-0.5 truncate font-semibold tabular-nums text-text">{row.paid.length ? row.paid.map(formatMoney).join(' · ') : '—'}</p>
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Products" subtitle={`Invoices issued · ${period?.label ?? ''}`} icon={Package}>
          {loading ? <ListSkeleton rows={3} /> : devices!.products.length === 0 ? <EmptyState icon={Package} title="No invoices this period" body="Purchased products on invoices issued in the period appear here." /> : (
            <ul className="space-y-3">
              {devices!.products.map((item) => (
                <li key={item.label}>
                  <div className="flex items-center justify-between gap-3 text-xs"><span className="min-w-0 truncate font-medium text-text">{item.label}</span><span className="shrink-0 font-semibold tabular-nums text-text">{item.count}</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-text" style={{ width: `${item.count / productMax * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </div>
  )
}

function FilterSelect({ icon, label, value, onChange, options, allLabel }: { icon: IconNode; label: string; value: string; onChange: (value: string) => void; options: Array<{ value: string; label: string }>; allLabel: string }) {
  return (
    <label className="min-w-0">
      <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-muted"><MorphIcon icon={icon} className="h-3.5 w-3.5" />{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)} className={`h-11 w-full rounded-card border bg-surface px-3 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10 ${value ? 'border-text font-semibold text-text' : 'border-border text-text'}`}>
        <option value="">{allLabel}</option>
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}


function Age({ days, warnAt }: { days: number; warnAt: number }) {
  return <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${days >= warnAt * 2 ? 'bg-red-50 text-red-700' : days >= warnAt ? 'bg-[#fff7ed] text-primary' : 'bg-bg text-text-muted'}`}>{days}d</span>
}


function Leaderboard({ title, subtitle, icon, rows, loading, empty }: { title: string; subtitle: string; icon: IconNode; rows: Leader[]; loading: boolean; empty: string }) {
  const max = Math.max(1, ...rows.map((row) => row.newThisMonth + row.active))
  return (
    <Panel title={title} subtitle={subtitle} icon={icon}>
      {loading ? <ListSkeleton rows={4} /> : rows.length === 0 ? <EmptyState icon={icon} title="No data yet" body={empty} /> : (
        <ol className="space-y-3">
          {rows.map((row, index) => (
            <li key={`${row.id ?? row.name}-${index}`} className="grid grid-cols-[22px_1fr] items-start gap-2">
              <span className={`mt-0.5 grid h-5 w-5 place-items-center rounded-full text-[10px] font-semibold ${index < 3 ? 'bg-text text-white' : 'bg-bg text-text-muted'}`}>{index + 1}</span>
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-xs"><span className="truncate font-semibold text-text">{row.name}</span><span className="shrink-0 tabular-nums text-text-muted"><b className="text-text">{row.newThisMonth}</b> new · {row.active} active</span></div>
                <div className="mt-1.5 flex h-1.5 overflow-hidden rounded-full bg-bg">
                  <span className="h-full bg-primary" style={{ width: `${row.newThisMonth / max * 100}%` }} />
                  <span className="h-full bg-text/80" style={{ width: `${row.active / max * 100}%` }} />
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  )
}

type VolumeView = 'created' | 'approved' | 'paid'

const VOLUME_VIEWS: Array<{ key: VolumeView; label: string; subtitle: string; unit: string }> = [
  { key: 'created', label: 'Created', subtitle: 'Cases created per month by category', unit: 'cases' },
  { key: 'approved', label: 'Approved', subtitle: 'Treatment plans approved per month', unit: 'approvals' },
  { key: 'paid', label: 'Paid', subtitle: 'Payments received per month (Finance)', unit: 'payments' },
]

function CaseVolume({ volume, categories, loading, showPaid }: { volume?: AlignerPayload['aligners']['volume']; categories: string[]; loading: boolean; showPaid: boolean }) {
  const [view, setView] = useState<VolumeView>('created')
  const views = VOLUME_VIEWS.filter((item) => showPaid || item.key !== 'paid')
  const active = views.find((item) => item.key === view) ?? views[0]
  const points = volume?.[active.key] ?? []
  const thisMonth = points.at(-1)?.count ?? 0
  return (
    <Panel
      title="Case volume"
      subtitle={`${active.subtitle} · ${loading ? '—' : thisMonth} this month`}
      icon={ChartColumn}
      action={
        <div className="grid shrink-0 rounded-card border border-border bg-bg p-0.5" style={{ gridTemplateColumns: `repeat(${views.length}, minmax(0, 1fr))` }} role="tablist" aria-label="Case volume view">
          {views.map((item) => (
            <button key={item.key} type="button" role="tab" aria-selected={active.key === item.key} onClick={() => setView(item.key)} className={`h-8 rounded px-2.5 text-[11px] font-semibold transition-colors sm:h-7 ${active.key === item.key ? 'bg-text text-white shadow-sm' : 'text-text-muted hover:text-text'}`}>{item.label}</button>
          ))}
        </div>
      }
    >
      <CategoryTrend points={points} categories={categories} loading={loading} unit={active.unit} />
    </Panel>
  )
}

function CategoryTrend({ points, categories, loading, unit = 'cases' }: { points: AlignerPayload['aligners']['trend']; categories: string[]; loading: boolean; unit?: string }) {
  const max = Math.max(1, ...points.map((point) => point.count))
  const visible = categories.filter((category) => points.some((point) => point.byCategory[category]))
  return (
    <div>
      <div className="relative h-44 sm:h-52">
        <div className="pointer-events-none absolute inset-0 flex flex-col justify-between pb-6">{[0, 1, 2, 3].map((line) => <span key={line} className="border-t border-dashed border-border/80" />)}</div>
        <div className="relative flex h-full items-end justify-between gap-2 sm:gap-3">
          {(loading ? Array.from({ length: 6 }, (_, index) => ({ key: String(index), label: '', count: 0, byCategory: {} as Record<string, number> })) : points).map((point) => (
            <div key={point.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
              <div className="flex w-full flex-1 items-end justify-center pt-5">
                <div className={`relative flex w-full max-w-10 flex-col-reverse overflow-visible ${loading ? 'h-1/2 animate-pulse rounded-t-md bg-border' : ''}`} style={loading ? undefined : { height: point.count ? `${Math.max(6, point.count / max * 100)}%` : '3px' }} title={`${point.label}: ${point.count} ${unit}`}>
                  {!loading && visible.map((category) => point.byCategory[category] ? <span key={category} className="w-full first:rounded-b-none last:rounded-t-md" style={{ height: `${point.byCategory[category] / point.count * 100}%`, backgroundColor: CATEGORY_COLORS[category] ?? '#737373' }} /> : null)}
                  {!loading && !point.count && <span className="h-full w-full rounded-t-md bg-text/20" />}
                  {!loading && <span className="absolute inset-x-0 -top-5 text-center text-[11px] font-semibold tabular-nums text-text">{point.count}</span>}
                </div>
              </div>
              <span className="h-4 text-[11px] text-text-muted">{point.label}</span>
            </div>
          ))}
        </div>
      </div>
      {!loading && visible.length > 0 && <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{visible.map((category) => <span key={category} className="flex items-center gap-1.5 text-[11px] text-text-muted"><span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: CATEGORY_COLORS[category] ?? '#737373' }} />{category}</span>)}</div>}
    </div>
  )
}


// ---------- Targets editor ----------

function TargetsDialog({ rows, onClose, onSaved }: { rows: AlignerPayload['allTargets']; onClose: () => void; onSaved: () => Promise<void> }) {
  const [values, setValues] = useState<Record<number, string>>(() => Object.fromEntries(rows.map((row) => [row.id, row.target ? String(row.target) : ''])))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const total = Object.values(values).reduce((sum, value) => sum + (Number(value) || 0), 0)
  const grouped = rows.reduce<Record<string, typeof rows>>((groups, row) => {
    const key = row.country || 'No country'
    groups[key] = [...(groups[key] ?? []), row]
    return groups
  }, {})

  const save = async () => {
    setSaving(true)
    setError(null)
    const targets = rows.map((row) => ({ salesId: row.id, target: Math.max(0, Math.round(Number(values[row.id]) || 0)) }))
    const response = await fetch('/api/admin/overview/targets', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ targets }) })
    setSaving(false)
    if (!response.ok) { setError((await response.json().catch(() => ({}))).error ?? 'Unable to save targets'); return }
    await onSaved()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="targets-title">
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col rounded-t-2xl bg-surface shadow-xl sm:rounded-card">
        <div className="flex items-start justify-between gap-3 border-b border-border px-5 py-4">
          <div><h2 id="targets-title" className="text-base font-semibold text-text">Monthly sales targets</h2><p className="mt-0.5 text-xs text-text-muted">Paid clear aligner cases per month. Leave empty for no target.</p></div>
          <button type="button" onClick={onClose} className="grid h-9 w-9 place-items-center rounded-card hover:bg-bg" aria-label="Close"><MorphIcon icon={X} className="h-4 w-4" /></button>
        </div>
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {Object.entries(grouped).sort(([left], [right]) => left.localeCompare(right)).map(([country, group]) => (
            <div key={country}>
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-text-muted">{country}</p>
              <ul className="space-y-2">
                {group.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-3">
                    <label htmlFor={`target-${row.id}`} className="min-w-0 truncate text-sm text-text">{row.name}</label>
                    <input id={`target-${row.id}`} type="number" inputMode="numeric" min={0} max={10000} placeholder="—" value={values[row.id] ?? ''} onChange={(event) => setValues((current) => ({ ...current, [row.id]: event.target.value }))} className="h-11 w-24 rounded-card border border-border bg-surface px-3 text-right text-sm tabular-nums outline-none focus:border-text focus:ring-2 focus:ring-text/10 sm:h-10" />
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {rows.length === 0 && <p className="text-sm text-text-muted">No active sales accounts.</p>}
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
          <p className="text-xs text-text-muted">Team total <b className="text-text tabular-nums">{total}</b> cases / month</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-10 rounded-card border border-border px-4 text-sm font-semibold text-text hover:bg-bg">Cancel</button>
            <button type="button" onClick={() => void save()} disabled={saving} className="h-10 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-[#e06d15] disabled:opacity-50">{saving ? 'Saving…' : 'Save targets'}</button>
          </div>
        </div>
        {error && <p role="alert" className="px-5 pb-4 text-sm text-red-600">{error}</p>}
      </div>
    </div>
  )
}

