'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { upload } from '@vercel/blob/client'
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CirclePlus, Cog, Globe, Layers, Settings, SlidersHorizontal, Stethoscope, Users, Wallet, Download, ExternalLink, FileDown, FileText, Link2, Pencil, PencilLine, Plus, Save, Search, Trash2, Upload, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { categoryLabel } from '@/lib/idesign/orders'
import { IDESIGN_APPROVE_BUTTON_CLASS, IDESIGN_VIEW_BUTTON_CLASS } from '@/components/idesign/IDesignTreatmentPlans'
import { computeFinanceTotal, FINANCE_CURRENCIES, FINANCE_PAYMENT_STATUSES, type FinanceMonthSummary, type FinanceMoney, financeOrderHref, financeTabCategories, FINANCE_TABS, parseFinanceAmount, parseFinanceTab, resolveFinanceDueDate, type FinanceTab } from '@/lib/finance/calc'
import HScroll from '@/components/ui/HScroll'
import { type FinancePayment, PaymentsPanel, PaymentsToggle } from './FinancePayments'
import { describeListFilters, financeListHref, NO_SALES, parseFinanceListFilters, type FinanceListFilters } from '@/lib/overview/links'
import { parsePeriod, periodOptions } from '@/lib/overview/period'
import { FilterSelect, PeriodRange, PeriodSelect } from '@/components/overview/OverviewFilters'
import { dateLocale, localizeDateLabel } from '@/lib/i18n/dates'
import type { Translate } from '@/lib/i18n/translate'
import { useT } from '@/lib/i18n/client'

interface FinanceRow {
  id: number
  patientName: string
  orderNo: string | null
  category: string
  purchasedProducts: string | null
  currency: string | null
  originalPrice: string | null
  discount: string | null
  totalAmount: number | null
  paymentStatus: string
  invoiceNo: string | null
  invoiceDate: string | null
  dueDate: string | null
  effectiveDueDate: string | null
  paymentDate: string | null
  overdue: boolean
  hasInvoice: boolean
  invoiceFileName: string | null
  invoiceFileUrl: string | null
  paymentLink: string | null
  caseId: number | null
  dentalOrderId: number | null
  doctorAccountId: number | null
  /** Staff only. */
  salesAccountId: number | null
  /** Staff only: the imported Sales name. */
  sourceSalesName: string | null
  doctorName: string
  /** Installments (down payment, then balances); shown in a drop-down under Total Amount. */
  payments: FinancePayment[]
}

interface DoctorOption { id: number; name: string; clinicName: string | null }

interface Draft {
  patientName: string
  orderNo: string
  category: string
  purchasedProducts: string
  originalCurrency: string
  originalPrice: string
  discount: string
  paymentStatus: string
  invoiceNo: string
  invoiceDate: string
  dueDate: string
  paymentDate: string
  invoiceFileUrl: string
  invoiceFileName: string
  paymentLink: string
  doctorAccountId: string
  /** "" = the doctor's sales rep (new record) or no sales account (existing record). */
  salesAccountId: string
}

const NEW_ROW_ID = 0
const INPUT_CLASS = 'h-8 w-full min-w-0 rounded-card border border-border bg-surface px-2 text-xs text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'
const STATUS_STYLES: Record<string, string> = {
  Paid: 'border-green-200 bg-green-100 text-green-800',
  Unpaid: 'border-amber-200 bg-amber-100 text-amber-800',
  'Invoice not issue': 'border-border bg-bg text-text-muted',
}
/** Display labels for stored payment statuses; the stored value stays unchanged. */
const STATUS_LABELS: Record<string, string> = { 'Invoice not issue': 'No invoice' }
const statusLabel = (status: string) => STATUS_LABELS[status] ?? status

type Area = 'admin' | 'portal'
/** Same filters as the Overview, kept in the URL. Period goes by invoice date (created date before an invoice is issued). */
interface Filters { period: string; country: string; salesId: string; doctorId: string; category: string; status: string; overdue: string }
const EMPTY_FILTERS: Filters = { period: '', country: '', salesId: '', doctorId: '', category: '', status: '', overdue: '' }
const URL_FILTER_KEYS = ['period', 'country', 'salesId', 'doctorId', 'category', 'status', 'overdue'] as const
/** Date filters an Overview tile or month card adds; shown as chips. */
const DATE_LINK_KEYS = ['invoiced', 'invoiceFrom', 'invoiceTo', 'paidFrom', 'paidTo'] as const
const TAB_LABELS: Record<FinanceTab, string> = { overview: 'Overview', aligners: 'Clear Aligners', positioner: 'Occlusal Positioner', dental: 'Dental Lab', devices: 'Devices & Service' }
const ADD_LABELS: Record<FinanceTab, string> = { overview: 'Add record', aligners: 'Add aligner record', positioner: 'Add positioner record', dental: 'Add Dental Lab record', devices: 'Add device or service record' }

/** The portal's Finance unlock token for this visit; sent with every finance request. */
const FinanceUnlockContext = createContext<string | null>(null)

function InvoiceLink({ row }: { row: FinanceRow }) {
  const t = useT()
  const unlockToken = useContext(FinanceUnlockContext)
  // A plain link cannot carry the header, so the token rides in the query string.
  const href = `/api/finance/${row.id}/invoice${unlockToken ? `?unlock=${encodeURIComponent(unlockToken)}` : ''}`
  return <a href={href} target="_blank" rel="noreferrer" className={IDESIGN_VIEW_BUTTON_CLASS} title={row.invoiceFileName ?? t('Download invoice')}><MorphIcon icon={Download} hoverIcon={FileDown} className="h-3 w-3" />{t('Invoice')}</a>
}

export function FinanceTable({ area, unlockToken = null, onLocked, onSettings }: {
  area: Area
  unlockToken?: string | null
  /** The server refused the token (password changed elsewhere, or it expired): lock the page again. */
  onLocked?: () => void
  /** Portal accounts get a Settings button for their Finance password and staff access. */
  onSettings?: () => void
}) {
  const t = useT()
  const showDoctor = area === 'admin'
  const [tab, setTab] = useState<FinanceTab>('overview')
  const [rows, setRows] = useState<FinanceRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS)
  const { category, status } = filters
  const overdueOnly = filters.overdue === '1'
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [customPeriod, setCustomPeriod] = useState(false)
  // Overview links and month cards add invoice / payment date ranges, shown as chips.
  // Nothing loads until the URL is read, so the first request is already filtered.
  const [linkFilters, setLinkFilters] = useState<FinanceListFilters>({})
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const parsed = parseFinanceListFilters(params)
    setTab(parseFinanceTab(params.get('tab')))
    setFilters({
      period: params.get('period')?.trim() ?? '',
      country: parsed.country ?? '',
      salesId: parsed.salesId ?? '',
      doctorId: parsed.doctorId ?? '',
      category: parsed.category ?? '',
      status: parsed.status && (FINANCE_PAYMENT_STATUSES as readonly string[]).includes(parsed.status) ? parsed.status : '',
      overdue: parsed.overdue ? '1' : '',
    })
    setLinkFilters({ invoiced: parsed.invoiced, invoiceFrom: parsed.invoiceFrom, invoiceTo: parsed.invoiceTo, paidFrom: parsed.paidFrom, paidTo: parsed.paidTo })
    setReady(true)
  }, [])
  const linkChips = describeListFilters(linkFilters)
  const period = useMemo(() => filters.period ? parsePeriod(filters.period) : null, [filters.period])
  const presetPeriods = useMemo(() => periodOptions(), [])
  const showRange = customPeriod || period?.kind === 'range'

  function syncUrl(nextFilters: Filters, nextLinks: FinanceListFilters) {
    const url = new URL(window.location.href)
    for (const key of URL_FILTER_KEYS) {
      if (nextFilters[key]) url.searchParams.set(key, nextFilters[key])
      else url.searchParams.delete(key)
    }
    const linkParams = new URLSearchParams(financeListHref('', nextLinks).replace(/^\?/, ''))
    for (const key of DATE_LINK_KEYS) {
      const value = linkParams.get(key)
      if (value) url.searchParams.set(key, value)
      else url.searchParams.delete(key)
    }
    window.history.replaceState(null, '', url)
  }
  function applyFilters(nextFilters: Filters, nextLinks: FinanceListFilters = linkFilters) {
    setFilters(nextFilters)
    setLinkFilters(nextLinks)
    setPage(1)
    syncUrl(nextFilters, nextLinks)
  }
  function updateFilter(key: keyof Filters, value: string) {
    const next = { ...filters, [key]: value }
    // As on the Overview: a new country clears sales and doctor, a new sales rep clears the doctor.
    if (key === 'country') { next.salesId = ''; next.doctorId = '' }
    if (key === 'salesId') next.doctorId = ''
    applyFilters(next)
  }
  function clearLinkFilters() {
    applyFilters(filters, {})
  }
  function resetFilters() {
    setCustomPeriod(false)
    setSearch('')
    applyFilters(EMPTY_FILTERS, {})
  }
  const [canManage, setCanManage] = useState(false)
  const [summary, setSummary] = useState<FinanceMonthSummary | null>(null)
  const [options, setOptions] = useState<{ categories: string[]; paymentStatuses: string[]; doctors: DoctorOption[]; countries?: string[]; sales?: Array<{ id: number; name: string }>; filterDoctors?: Array<{ id: number; name: string }>; salesAccounts?: Array<{ id: number; name: string }>; unassignedSales?: boolean }>({ categories: [], paymentStatuses: [], doctors: [] })
  const [viewer, setViewer] = useState<'admin' | 'sales' | 'portal'>(area === 'portal' ? 'portal' : 'admin')
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  // Rows whose payments drop-down is open.
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const toggleExpanded = (id: number) => setExpanded((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })

  const load = useCallback(async () => {
    if (!ready) return
    setLoading(true)
    setError('')
    const params = new URLSearchParams({ page: String(page), limit: '25' })
    if (search.trim()) params.set('search', search.trim())
    params.set('tab', tab)
    if (filters.period) params.set('period', filters.period)
    if (filters.country) params.set('country', filters.country)
    if (filters.salesId) params.set('salesId', filters.salesId)
    if (filters.doctorId) params.set('doctorId', filters.doctorId)
    if (category) params.set('category', category)
    if (status) params.set('status', status)
    if (overdueOnly) params.set('overdue', '1')
    new URLSearchParams(financeListHref('', linkFilters).replace(/^\?/, '')).forEach((value, key) => params.set(key, value))
    try {
      const response = await fetch(`/api/finance?${params}`, { cache: 'no-store', headers: unlockToken ? { 'x-finance-unlock': unlockToken } : undefined })
      const payload = await response.json()
      if (response.status === 401 && payload.code === 'finance_locked' && onLocked) { onLocked(); return }
      if (!response.ok) throw new Error(payload.error ?? t('Could not load finance records'))
      setRows(payload.rows)
      setTotal(payload.pagination.total)
      setTotalPages(payload.pagination.totalPages)
      setCanManage(Boolean(payload.canManage))
      if (payload.viewer) setViewer(payload.viewer)
      setOptions(payload.options)
      setSummary(payload.summary ?? null)
    } catch (loadError) {
      setError(t(loadError instanceof Error ? loadError.message : t('Could not load finance records')))
    } finally {
      setLoading(false)
    }
  }, [page, search, filters, category, status, overdueOnly, tab, unlockToken, onLocked, ready, linkFilters])

  useEffect(() => {
    const timer = window.setTimeout(load, search ? 250 : 0)
    return () => window.clearTimeout(timer)
  }, [load, search])

  function changeTab(value: FinanceTab) {
    if (value === tab) return
    cancelEdit()
    setTab(value)
    const url = new URL(window.location.href)
    if (value !== 'overview') url.searchParams.set('tab', value)
    else url.searchParams.delete('tab')
    window.history.replaceState(null, '', url)
    // Categories differ per tab, so the category filter clears.
    if (category) applyFilters({ ...filters, category: '' })
    else setPage(1)
  }

  // Each month card filters the table to exactly the rows it counts (see buildFinanceMonthSummary).
  const monthRange = summary ? monthBounds(summary.month) : null
  const monthCardFilters = (card: MonthCardKey): { status: string; overdue: boolean; filters: FinanceListFilters } => {
    const range = monthRange ?? { from: '', to: '' }
    // No status: a record with an installment paid this month counts even while the rest is Unpaid.
    if (card === 'paid') return { status: '', overdue: false, filters: { paidFrom: range.from, paidTo: range.to } }
    if (card === 'unpaid') return { status: 'Unpaid', overdue: false, filters: {} }
    if (card === 'overdue') return { status: '', overdue: true, filters: {} }
    return { status: '', overdue: false, filters: { invoiced: true, invoiceFrom: range.from, invoiceTo: range.to } }
  }
  const sameDates = (a: FinanceListFilters, b: FinanceListFilters) => !!a.invoiced === !!b.invoiced && (a.invoiceFrom ?? '') === (b.invoiceFrom ?? '') && (a.invoiceTo ?? '') === (b.invoiceTo ?? '') && (a.paidFrom ?? '') === (b.paidFrom ?? '') && (a.paidTo ?? '') === (b.paidTo ?? '')
  const activeMonthCard = monthRange ? MONTH_CARD_KEYS.find((card) => { const target = monthCardFilters(card); return target.status === status && target.overdue === overdueOnly && sameDates(target.filters, linkFilters) }) ?? null : null
  function selectMonthCard(card: MonthCardKey) {
    const keep = { ...linkFilters, invoiced: undefined, invoiceFrom: undefined, invoiceTo: undefined, paidFrom: undefined, paidTo: undefined }
    if (activeMonthCard === card) applyFilters({ ...filters, status: '', overdue: '' }, keep)
    else { const target = monthCardFilters(card); applyFilters({ ...filters, status: target.status, overdue: target.overdue ? '1' : '' }, { ...keep, ...target.filters }) }
  }

  function startEdit(row: FinanceRow) {
    setNotice('')
    setError('')
    setEditingId(row.id)
    setDraft({
      patientName: row.patientName,
      orderNo: row.orderNo ?? '',
      category: row.category,
      purchasedProducts: row.purchasedProducts ?? '',
      originalCurrency: row.currency ?? '',
      originalPrice: row.originalPrice ? String(parseFinanceAmount(row.originalPrice) ?? '') : '',
      discount: row.discount ? String(parseFinanceAmount(row.discount) ?? '') : '',
      paymentStatus: row.paymentStatus,
      invoiceNo: row.invoiceNo ?? '',
      invoiceDate: row.invoiceDate ?? '',
      dueDate: row.dueDate ?? '',
      paymentDate: row.paymentDate ?? '',
      invoiceFileUrl: row.invoiceFileUrl ?? '',
      invoiceFileName: row.invoiceFileName ?? '',
      paymentLink: row.paymentLink ?? '',
      doctorAccountId: row.doctorAccountId ? String(row.doctorAccountId) : '',
      salesAccountId: row.salesAccountId ? String(row.salesAccountId) : '',
    })
  }

  function startCreate() {
    setNotice('')
    setError('')
    setEditingId(NEW_ROW_ID)
    setDraft({
      patientName: '', orderNo: '', category: financeTabCategories(tab)[0], purchasedProducts: '', originalCurrency: '', originalPrice: '', discount: '',
      paymentStatus: 'Invoice not issue', invoiceNo: '', invoiceDate: '', dueDate: '', paymentDate: '', invoiceFileUrl: '', invoiceFileName: '', paymentLink: '', doctorAccountId: '', salesAccountId: '',
    })
  }

  function cancelEdit() {
    setEditingId(null)
    setDraft(null)
  }

  async function saveDraft() {
    if (!draft || editingId === null) return
    setSaving(true)
    setError('')
    try {
      const isNew = editingId === NEW_ROW_ID
      const body = { ...draft, originalCurrency: draft.originalCurrency || null, doctorAccountId: draft.doctorAccountId ? Number(draft.doctorAccountId) : null, salesAccountId: draft.salesAccountId ? Number(draft.salesAccountId) : isNew ? undefined : null }
      const response = await fetch(editingId === NEW_ROW_ID ? '/api/finance' : `/api/finance/${editingId}`, {
        method: editingId === NEW_ROW_ID ? 'POST' : 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? t('Could not save the record'))
      setNotice(editingId === NEW_ROW_ID ? t('Finance record created') : t('Finance record saved'))
      cancelEdit()
      await load()
    } catch (saveError) {
      setError(t(saveError instanceof Error ? saveError.message : t('Could not save the record')))
    } finally {
      setSaving(false)
    }
  }

  async function deleteRecord() {
    if (!draft || editingId === null || editingId === NEW_ROW_ID) return
    if (!window.confirm(t('Delete the finance record for {value}? This can\'t be undone.', { value: draft.patientName || t('this patient') }))) return
    setSaving(true)
    setError('')
    try {
      const response = await fetch(`/api/finance/${editingId}`, { method: 'DELETE' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? t('Could not delete the record'))
      setNotice(t('Finance record deleted'))
      cancelEdit()
      await load()
    } catch (deleteError) {
      setError(t(deleteError instanceof Error ? deleteError.message : t('Could not delete the record')))
    } finally {
      setSaving(false)
    }
  }

  async function uploadInvoice(file: File) {
    setUploading(true)
    setError('')
    try {
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-120)
      const blob = await upload(`finance-invoices/${safeName}`, file, { access: 'public', handleUploadUrl: '/api/upload' })
      setDraft((current) => current && { ...current, invoiceFileUrl: blob.url, invoiceFileName: file.name })
    } catch (uploadError) {
      setError(t(uploadError instanceof Error ? uploadError.message : t('Invoice upload failed')))
    } finally {
      setUploading(false)
    }
  }

  // Country, Sales and Doctor are for staff; a doctor's portal only sees its own records.
  const scopeFilters = viewer !== 'portal'
  const showSalesFilter = scopeFilters && (viewer !== 'sales' || (options.sales?.length ?? 0) > 1)
  const filterColumns = ['md:grid-cols-2', '', 'md:grid-cols-4', 'md:grid-cols-5'][(scopeFilters ? 2 : 0) + (showSalesFilter ? 1 : 0)]
  const activeFilterCount = (['country', 'salesId', 'doctorId', 'category', 'status', 'overdue'] as const).filter((key) => filters[key]).length
  const doctorColumn = showDoctor || canManage
  const columnCount = 10 + (canManage ? 1 : 0)
  const displayRows = useMemo(() => editingId === NEW_ROW_ID ? [newRowPlaceholder(), ...rows] : rows, [editingId, rows])

  return (
    <FinanceUnlockContext.Provider value={unlockToken}>
    <section className="space-y-4">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold text-text">{t('Finance')}</h1>
          <p className="mt-1 text-sm text-text-muted">{loading ? t('Loading records...') : t('{total} records · invoices are due by the 5th of the month after the invoice date, then overdue', { total })}</p>
        </div>
        {onSettings && <button type="button" onClick={onSettings} className="inline-flex h-10 items-center justify-center gap-2 self-start rounded-card border border-border bg-surface px-4 text-sm font-semibold text-text hover:bg-bg sm:self-auto"><MorphIcon icon={Settings} hoverIcon={Cog} className="h-4 w-4" />{t('Settings')}</button>}
        {canManage && <button type="button" onClick={startCreate} disabled={editingId !== null} className="inline-flex h-10 items-center justify-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />{t(ADD_LABELS[tab])}</button>}
      </header>

      <div role="tablist" aria-label={t('Finance categories')} className="flex gap-1 overflow-x-auto shadow-[inset_0_-1px_0_#e5e5e5] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {FINANCE_TABS.map((value) => <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => changeTab(value)} className={`h-10 shrink-0 whitespace-nowrap border-b-2 px-2.5 text-[13px] font-semibold transition-colors sm:px-4 sm:text-sm ${tab === value ? 'border-primary text-text' : 'border-transparent text-text-muted hover:text-text'}`}>{t(TAB_LABELS[value])}</button>)}
      </div>

      <MonthCards summary={summary} loading={loading && !summary} active={activeMonthCard} onSelect={selectMonthCard} />

      {/* Filters, laid out as on the Overview: always visible on desktop, collapsible on phones (the period stays visible). */}
      <section className="rounded-card border border-border bg-surface">
        <div className="grid gap-3 p-4 md:hidden">
          <PeriodSelect value={filters.period} period={period} options={presetPeriods} custom={showRange} allLabel={t('All time')} onChange={(value) => updateFilter('period', value)} onCustom={setCustomPeriod} />
          {showRange && <PeriodRange period={period} onChange={(value) => updateFilter('period', value)} />}
        </div>
        <button type="button" onClick={() => setFiltersOpen((value) => !value)} aria-expanded={filtersOpen} className="flex h-12 w-full items-center justify-between gap-3 border-t border-border px-4 text-sm font-semibold text-text md:hidden">
          <span className="flex items-center gap-2"><MorphIcon icon={SlidersHorizontal} className="h-4 w-4" />{t('Filters')}{activeFilterCount ? <span className="rounded-full bg-text px-2 py-0.5 text-[11px] text-white">{activeFilterCount}</span> : null}</span>
          <span className="text-xs font-medium text-text-muted">{scopeFilters ? filters.country || t('All countries') : ''}</span>
        </button>
        <div className={`${filtersOpen ? 'grid' : 'hidden'} gap-3 border-t border-border p-4 md:grid md:border-0`}>
          <div className={`grid gap-3 ${filterColumns}`}>
            <div className="hidden md:block"><PeriodSelect value={filters.period} period={period} options={presetPeriods} custom={showRange} allLabel={t('All time')} onChange={(value) => updateFilter('period', value)} onCustom={setCustomPeriod} /></div>
            {scopeFilters && <FilterSelect icon={Globe} label={t('Country')} value={filters.country} onChange={(value) => updateFilter('country', value)} allLabel={t('All countries')} options={(options.countries ?? []).map((value) => ({ value, label: value }))} />}
            {showSalesFilter && <FilterSelect icon={Users} label={t('Sales')} value={filters.salesId} onChange={(value) => updateFilter('salesId', value)} allLabel={viewer === 'sales' ? t('My team') : t('All sales')} options={[...(viewer !== 'sales' && (options.unassignedSales || filters.salesId === NO_SALES) ? [{ value: NO_SALES, label: t('No sales') }] : []), ...(options.sales ?? []).map((item) => ({ value: String(item.id), label: item.name }))]} />}
            {scopeFilters && <FilterSelect icon={Stethoscope} label={t('Doctor')} value={filters.doctorId} onChange={(value) => updateFilter('doctorId', value)} allLabel={viewer === 'sales' ? t('All my doctors') : t('All doctors')} options={(options.filterDoctors ?? []).map((item) => ({ value: String(item.id), label: item.name }))} />}
            <FilterSelect icon={Layers} label={t('Category')} value={category} onChange={(value) => updateFilter('category', value)} allLabel={t('All categories')} options={options.categories.map((value) => ({ value, label: t(categoryLabel(value)) }))} />
          </div>
          {showRange && <PeriodRange period={period} onChange={(value) => updateFilter('period', value)} className="hidden max-w-md md:grid" />}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] lg:items-end">
            <label className="relative min-w-0 sm:col-span-2 lg:col-span-1">
              <span className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-text-muted"><MorphIcon icon={Search} className="h-3.5 w-3.5" />{t('Search')}</span>
              <input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder={t('Patient, order, invoice or product')} className="h-11 w-full rounded-card border border-border bg-surface px-3 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10 md:h-10" />
            </label>
            <FilterSelect icon={Wallet} label={t('Payment status')} value={status} onChange={(value) => updateFilter('status', value)} allLabel={t('All statuses')} options={options.paymentStatuses.map((value) => ({ value, label: t(statusLabel(value)) }))} />
            <label className={`flex h-11 items-center gap-2 self-end rounded-card border bg-surface px-3 text-sm text-text md:h-10 ${overdueOnly ? 'border-text font-semibold' : 'border-border'}`}><input type="checkbox" checked={overdueOnly} onChange={(event) => updateFilter('overdue', event.target.checked ? '1' : '')} className="h-4 w-4 accent-[#f97316]" />{t('Overdue only')}</label>
          </div>
          {(activeFilterCount > 0 || filters.period || search || linkChips.length > 0) && <button type="button" onClick={resetFilters} className="h-10 rounded-card border border-border text-xs font-semibold text-text hover:bg-bg md:h-8 md:w-fit md:justify-self-end md:px-3">{t('Reset filters')}</button>}
        </div>
      </section>

      {linkChips.length > 0 && <div className="flex flex-wrap items-center gap-1.5" aria-label={t('Filters from the overview')}>{linkChips.map((chip) => <span key={chip} className="inline-flex h-7 items-center rounded-full border border-text bg-text px-2.5 text-xs font-semibold text-white">{localizeDateLabel(t, chip)}</span>)}<button type="button" onClick={clearLinkFilters} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">{t('Clear')}<MorphIcon icon={X} className="h-3.5 w-3.5" /></button></div>}

      {error && <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
      {notice && <div role="status" className="rounded-card border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-700">{notice}</div>}

      <section className="overflow-hidden rounded-card border border-border bg-surface">
        {editingId === null && <div className="divide-y divide-border md:hidden">
          {loading && rows.length === 0
            ? <p className="px-4 py-12 text-center text-sm text-text-muted">{t('Loading finance records...')}</p>
            : rows.length === 0
              ? <p className="px-4 py-12 text-center text-sm text-text-muted">{t('No matching records')}</p>
              : rows.map((row) => <FinanceCard key={row.id} row={row} area={area} doctorColumn={doctorColumn} canManage={canManage} onEdit={() => startEdit(row)} paymentsOpen={expanded.has(row.id)} onTogglePayments={() => toggleExpanded(row.id)} onPaymentsChanged={load} />)}
        </div>}
        {/* relative: keeps the table's sr-only labels inside this scroller, or they widen the page and scroll it sideways. */}
        <HScroll className={`relative ${editingId === null ? 'hidden md:block' : ''}`}>
          <table className={`w-full ${canManage ? 'min-w-[1480px]' : 'min-w-[1100px]'}`}>
            <thead className="border-b border-border bg-bg text-left text-xs font-semibold uppercase text-text-muted">
              <tr>
                <th className="px-3 py-3">{t('Patient')}</th>
                <th className="px-3 py-3">{t('Category')}</th>
                <th className="px-3 py-3">{t('Purchased Products')}</th>
                <th className="px-3 py-3 text-right">{t('Original Price')}</th>
                <th className="px-3 py-3 text-right">{t('Discount')}</th>
                <th className="px-3 py-3 text-right">{t('Total Amount')}</th>
                <th className="px-3 py-3">{t('Payment Status')}</th>
                <th className="px-3 py-3">{t('Overdue')}</th>
                <th className="px-3 py-3">{t('Invoice')}</th>
                <th className="px-3 py-3">{t('Payment Link')}</th>
                {canManage && <th className="px-3 py-3"><span className="sr-only">{t('Actions')}</span></th>}
              </tr>
            </thead>
            <tbody>
              {loading && rows.length === 0
                ? <tr><td colSpan={columnCount} className="px-4 py-12 text-center text-sm text-text-muted">{t('Loading finance records...')}</td></tr>
                : displayRows.length === 0
                  ? <tr><td colSpan={columnCount} className="px-4 py-12 text-center text-sm text-text-muted">{t('No matching records')}</td></tr>
                  : displayRows.map((row) => editingId === row.id && draft
                    ? <EditRow key={row.id} draft={draft} setDraft={setDraft} isNew={row.id === NEW_ROW_ID} lockedByPayments={row.payments.length > 0} sourceSalesName={row.sourceSalesName} options={options} saving={saving} uploading={uploading} onSave={saveDraft} onCancel={cancelEdit} onDelete={deleteRecord} onUpload={uploadInvoice} />
                    : <ViewRow key={row.id} row={row} area={area} doctorColumn={doctorColumn} canManage={canManage} editDisabled={editingId !== null} onEdit={() => startEdit(row)} columnCount={columnCount} paymentsOpen={expanded.has(row.id)} onTogglePayments={() => toggleExpanded(row.id)} onPaymentsChanged={load} />)}
            </tbody>
          </table>
        </HScroll>
        <footer className="flex items-center justify-between border-t border-border px-4 py-3">
          <p className="text-xs text-text-muted">{t('Page {page} of {totalPages}', { page, totalPages })}</p>
          <div className="flex gap-1">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1 || loading} className="grid h-11 w-11 place-items-center rounded border border-border text-text-muted hover:bg-bg disabled:opacity-40 md:h-8 md:w-8" title={t('Previous page')}><MorphIcon icon={ChevronLeft} hoverIcon={ChevronsLeft} className="h-4 w-4" /><span className="sr-only">{t('Previous page')}</span></button>
            <button type="button" onClick={() => setPage((current) => Math.min(totalPages, current + 1))} disabled={page >= totalPages || loading} className="grid h-11 w-11 place-items-center rounded border border-border text-text-muted hover:bg-bg disabled:opacity-40 md:h-8 md:w-8" title={t('Next page')}><MorphIcon icon={ChevronRight} hoverIcon={ChevronsRight} className="h-4 w-4" /><span className="sr-only">{t('Next page')}</span></button>
          </div>
        </footer>
      </section>
    </section>
    </FinanceUnlockContext.Provider>
  )
}

interface PaymentsProps { paymentsOpen: boolean; onTogglePayments: () => void; onPaymentsChanged: () => Promise<void> | void }

function ViewRow({ row, area, doctorColumn, canManage, editDisabled, onEdit, columnCount, paymentsOpen, onTogglePayments, onPaymentsChanged }: { row: FinanceRow; area: Area; doctorColumn: boolean; canManage: boolean; editDisabled: boolean; onEdit: () => void; columnCount: number } & PaymentsProps) {
  const t = useT()
  const unlockToken = useContext(FinanceUnlockContext)
  return (
    <>
    <tr className={`group border-b align-top hover:bg-bg/60 ${paymentsOpen ? 'border-transparent bg-bg/40' : 'border-border last:border-0'}`}>
      <td className="px-3 py-3"><PatientCell row={row} area={area} showDoctor={doctorColumn} flagNoSales={canManage} /></td>
      <td className="px-3 py-3 text-sm text-text">{t(categoryLabel(row.category))}</td>
      <td className="max-w-56 px-3 py-3"><p className="truncate text-sm text-text" title={row.purchasedProducts ?? ''}>{row.purchasedProducts || <Muted>—</Muted>}</p></td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-sm text-text">{formatMoney(parseFinanceAmount(row.originalPrice), row.currency)}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-sm text-text">{row.discount || <Muted>0%</Muted>}</td>
      <td className="whitespace-nowrap px-3 py-3 text-right text-sm font-semibold text-text">{formatMoney(row.totalAmount, row.currency)}<div><PaymentsToggle total={row.totalAmount} currency={row.currency} payments={row.payments} open={paymentsOpen} canManage={canManage} onToggle={onTogglePayments} revealOnHover /></div></td>
      <td className="px-3 py-3"><span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.paymentStatus] ?? 'border-border bg-bg text-text-muted'}`}>{t(statusLabel(row.paymentStatus))}</span>{row.paymentDate && <p className="mt-1 text-xs text-text-muted">{t('Paid {date}', { date: formatDate(row.paymentDate, t) })}</p>}</td>
      <td className="px-3 py-3">{row.overdue
        ? <><span className="inline-flex whitespace-nowrap rounded-full border border-red-200 bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">{t('Overdue')}</span><p className="mt-1 text-xs text-text-muted">{t('Due {date}', { date: formatDate(row.effectiveDueDate, t) })}</p></>
        : <><span className="text-sm text-text-muted">{t('No')}</span>{row.paymentStatus === 'Unpaid' && row.effectiveDueDate && <p className="mt-1 text-xs text-text-muted">{t('Due {date}', { date: formatDate(row.effectiveDueDate, t) })}</p>}</>}
      </td>
      <td className="px-3 py-3">
        {row.hasInvoice
          ? <InvoiceLink row={row} />
          : <Muted>{t('Not uploaded')}</Muted>}
        {(row.invoiceNo || row.invoiceDate) && <p className="mt-1 whitespace-nowrap text-xs text-text-muted">{[row.invoiceNo, formatDate(row.invoiceDate, t)].filter(Boolean).join(' · ')}</p>}
      </td>
      <td className="px-3 py-3">{row.paymentLink
        ? <a href={row.paymentLink} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 text-sm font-medium text-primary underline-offset-4 hover:underline"><MorphIcon icon={Link2} hoverIcon={ExternalLink} className="h-3.5 w-3.5" />{t('Pay now')}</a>
        : <Muted>—</Muted>}</td>
      {canManage && <td className="px-3 py-3 text-right"><button type="button" onClick={onEdit} disabled={editDisabled} className={`${IDESIGN_VIEW_BUTTON_CLASS} disabled:cursor-not-allowed disabled:opacity-35`}><MorphIcon icon={Pencil} hoverIcon={PencilLine} className="h-3 w-3" />{t('Edit')}</button></td>}
    </tr>
    {paymentsOpen && <tr className="border-b border-border bg-bg/40 last:border-0"><td colSpan={columnCount} className="px-3 pb-3 pt-0">{/* sticky: stays in view while the wide table scrolls sideways. */}<div className="sticky left-3 max-w-4xl"><PaymentsPanel financeId={row.id} total={row.totalAmount} currency={row.currency} payments={row.payments} canManage={canManage} unlockToken={unlockToken} onChanged={onPaymentsChanged} /></div></td></tr>}
    </>
  )
}

function FinanceCard({ row, area, doctorColumn, canManage, onEdit, paymentsOpen, onTogglePayments, onPaymentsChanged }: { row: FinanceRow; area: Area; doctorColumn: boolean; canManage: boolean; onEdit: () => void } & PaymentsProps) {
  const t = useT()
  const unlockToken = useContext(FinanceUnlockContext)
  return (
    <article className="space-y-3 px-4 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-text">{row.patientName}</p>
          <p className="mt-0.5 truncate text-xs text-text-muted"><OrderLink row={row} area={area} />{row.category ? ` · ${t(categoryLabel(row.category))}` : ''}</p>
        </div>
        <div className="shrink-0 text-right"><p className="text-base font-semibold text-text">{formatMoney(row.totalAmount, row.currency)}</p><PaymentsToggle total={row.totalAmount} currency={row.currency} payments={row.payments} open={paymentsOpen} canManage={canManage} onToggle={onTogglePayments} /></div>
      </div>
      {paymentsOpen && <PaymentsPanel financeId={row.id} total={row.totalAmount} currency={row.currency} payments={row.payments} canManage={canManage} unlockToken={unlockToken} onChanged={onPaymentsChanged} />}
      {row.purchasedProducts && <p className="line-clamp-2 text-sm text-text">{row.purchasedProducts}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[row.paymentStatus] ?? 'border-border bg-bg text-text-muted'}`}>{t(statusLabel(row.paymentStatus))}</span>
        {row.overdue && <span className="inline-flex whitespace-nowrap rounded-full border border-red-200 bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700">{t('Overdue')}</span>}
        {row.paymentDate && <span className="text-xs text-text-muted">{t('Paid {date}', { date: formatDate(row.paymentDate, t) })}</span>}
        {!row.paymentDate && row.effectiveDueDate && (row.overdue || row.paymentStatus === 'Unpaid') && <span className="text-xs text-text-muted">{t('Due {date}', { date: formatDate(row.effectiveDueDate, t) })}</span>}
      </div>
      <dl className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
        <dt className="text-text-muted">{t('Original price')}</dt><dd className="text-right text-text">{formatMoney(parseFinanceAmount(row.originalPrice), row.currency)}</dd>
        <dt className="text-text-muted">{t('Discount')}</dt><dd className="text-right text-text">{row.discount || '0%'}</dd>
        {(row.invoiceNo || row.invoiceDate) && <><dt className="text-text-muted">{t('Invoice')}</dt><dd className="text-right text-text">{[row.invoiceNo, formatDate(row.invoiceDate, t)].filter(Boolean).join(' · ')}</dd></>}
        {doctorColumn && <><dt className="text-text-muted">{t('Doctor')}</dt><dd className="truncate text-right text-text">{row.doctorName}{!row.doctorAccountId && <span className="text-text-muted">{' '}{t('(unlinked)')}</span>}</dd></>}
      </dl>
      {(row.hasInvoice || row.paymentLink || canManage) && <div className="flex flex-wrap items-center gap-2">
        {row.hasInvoice && <InvoiceLink row={row} />}
        {row.paymentLink && <a href={row.paymentLink} target="_blank" rel="noreferrer noopener" className={`${IDESIGN_APPROVE_BUTTON_CLASS} gap-1.5`}><MorphIcon icon={Link2} hoverIcon={ExternalLink} className="h-3 w-3" />{t('Pay now')}</a>}
        {canManage && <button type="button" onClick={onEdit} className={`${IDESIGN_VIEW_BUTTON_CLASS} ml-auto`}><MorphIcon icon={Pencil} hoverIcon={PencilLine} className="h-3 w-3" />{t('Edit')}</button>}
      </div>}
    </article>
  )
}

function EditRow({ draft, setDraft, isNew, lockedByPayments, sourceSalesName, options, saving, uploading, onSave, onCancel, onDelete, onUpload }: {
  draft: Draft
  setDraft: (updater: (current: Draft | null) => Draft | null) => void
  isNew: boolean
  /** With payments, the status, paid-on and due dates follow them and can't be set here. */
  lockedByPayments: boolean
  options: { categories: string[]; paymentStatuses: string[]; doctors: DoctorOption[]; salesAccounts?: Array<{ id: number; name: string }> }
  /** The imported Sales name, shown while no sales account is set. */
  sourceSalesName: string | null
  saving: boolean
  uploading: boolean
  onSave: () => void
  onCancel: () => void
  onDelete: () => void
  onUpload: (file: File) => void
}) {
  const t = useT()
  const set = (field: keyof Draft) => (event: { target: { value: string } }) => {
    const value = event.target.value
    setDraft((current) => current && { ...current, [field]: value })
  }
  const total = computeFinanceTotal(draft.originalPrice, draft.discount)
  const autoDue = resolveFinanceDueDate({ dueDate: null, invoiceDate: draft.invoiceDate || null })

  return (
    <tr className="border-b border-border bg-orange-50/40 align-top">
      <td className="px-3 py-3"><div className="min-w-44 space-y-1">
        <input aria-label={t('Patient name')} value={draft.patientName} onChange={set('patientName')} className={INPUT_CLASS} placeholder={t('Patient')} />
        <select aria-label={t('Assigned doctor')} value={draft.doctorAccountId} onChange={set('doctorAccountId')} className={INPUT_CLASS}><option value="">{isNew ? t('Select doctor') : t('Not linked')}</option>{options.doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.name}{doctor.clinicName ? ` · ${doctor.clinicName}` : ''}</option>)}</select>
        <select aria-label={t('Sales')} value={draft.salesAccountId} onChange={set('salesAccountId')} className={`${INPUT_CLASS} ${!isNew && !draft.salesAccountId ? 'border-primary' : ''}`}><option value="">{isNew ? t('Sales: doctor\'s rep') : t('No sales')}</option>{(options.salesAccounts ?? []).map((account) => <option key={account.id} value={account.id}>{t('Sales: {name}', { name: account.name })}</option>)}</select>
        {!isNew && !draft.salesAccountId && sourceSalesName && sourceSalesName !== '-' && <p className="text-[10px] text-text-muted">{t('Imported sales: {sourceSalesName}', { sourceSalesName })}</p>}
        <input aria-label={t('Order number')} value={draft.orderNo} onChange={set('orderNo')} className={INPUT_CLASS} placeholder={t('Order No.')} />
      </div></td>
      <td className="px-3 py-3"><select aria-label={t('Category')} value={draft.category} onChange={set('category')} className={`${INPUT_CLASS} min-w-28`}>{withCurrent(options.categories, draft.category).map((option) => <option key={option} value={option}>{t(categoryLabel(option))}</option>)}</select></td>
      <td className="px-3 py-3"><input aria-label={t('Purchased products')} value={draft.purchasedProducts} onChange={set('purchasedProducts')} className={`${INPUT_CLASS} min-w-36`} placeholder={t('Products')} /></td>
      <td className="px-3 py-3"><div className="flex min-w-52 gap-1"><select aria-label={t('Currency')} value={draft.originalCurrency} onChange={set('originalCurrency')} className={`${INPUT_CLASS} w-16! shrink-0 px-1.5!`}><option value="">—</option>{FINANCE_CURRENCIES.map((option) => <option key={option} value={option}>{option}</option>)}</select><input aria-label={t('Original price')} inputMode="decimal" value={draft.originalPrice} onChange={set('originalPrice')} className={`${INPUT_CLASS} text-right`} placeholder="0" /></div></td>
      <td className="px-3 py-3"><div className="relative min-w-20"><input aria-label={t('Discount percent')} inputMode="decimal" value={draft.discount} onChange={set('discount')} className={`${INPUT_CLASS} pr-6 text-right`} placeholder="0" /><span className="pointer-events-none absolute right-2 top-2 text-xs text-text-muted">%</span></div></td>
      <td className="whitespace-nowrap px-3 py-3 text-right"><p className="pt-1.5 text-sm font-semibold text-text">{formatMoney(total, draft.originalCurrency || null)}</p><p className="mt-0.5 text-[10px] text-text-muted">{t('Auto: price × (1 − discount)')}</p></td>
      <td className="px-3 py-3">{lockedByPayments
        ? <div className="min-w-36 space-y-1"><span className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[draft.paymentStatus] ?? 'border-border bg-bg text-text-muted'}`}>{t(statusLabel(draft.paymentStatus))}</span><p className="text-[10px] text-text-muted">{t('Follows its payments')}</p></div>
        : <div className="min-w-36 space-y-1"><select aria-label={t('Payment status')} value={draft.paymentStatus} onChange={set('paymentStatus')} className={INPUT_CLASS}>{withCurrent(options.paymentStatuses, draft.paymentStatus).map((option) => <option key={option} value={option}>{t(statusLabel(option))}</option>)}</select><DateField label={t('Paid on')} value={draft.paymentDate} onChange={set('paymentDate')} /></div>}</td>
      <td className="px-3 py-3">{lockedByPayments
        ? <p className="min-w-36 pt-1.5 text-[10px] text-text-muted">{t('{value}Follows its payments', { value: draft.dueDate ? t('Due {date} · ', { date: formatDate(draft.dueDate, t) }) : '' })}</p>
        : <div className="min-w-36 space-y-1"><DateField label={t('Due date')} value={draft.dueDate} onChange={set('dueDate')} /><p className="text-[10px] text-text-muted">{draft.dueDate ? t('Custom due date') : autoDue ? t('Blank = {date}', { date: formatDate(autoDue, t) }) : t('Blank = 5th of next month')}</p></div>}</td>
      <td className="px-3 py-3"><div className="min-w-44 space-y-1">
        <input aria-label={t('Invoice number')} value={draft.invoiceNo} onChange={set('invoiceNo')} className={INPUT_CLASS} placeholder={t('Invoice No.')} />
        <DateField label={t('Invoice date')} value={draft.invoiceDate} onChange={set('invoiceDate')} />
        {draft.invoiceFileUrl
          ? <div className="flex items-center gap-1"><a href={draft.invoiceFileUrl} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1 text-xs text-text underline-offset-4 hover:underline"><MorphIcon icon={FileText} className="h-3 w-3 shrink-0" /><span className="truncate">{draft.invoiceFileName || t('Invoice')}</span></a><button type="button" onClick={() => setDraft((current) => current && { ...current, invoiceFileUrl: '', invoiceFileName: '' })} className="grid h-6 w-6 shrink-0 place-items-center rounded text-text-muted hover:bg-bg hover:text-red-600" title={t('Remove invoice file')}><MorphIcon icon={Trash2} className="h-3 w-3" /><span className="sr-only">{t('Remove invoice file')}</span></button></div>
          : <label className={`${IDESIGN_VIEW_BUTTON_CLASS} cursor-pointer ${uploading ? 'opacity-50' : ''}`}><MorphIcon icon={Upload} className="h-3 w-3" />{uploading ? t('Uploading...') : t('Upload invoice')}<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.target.value = '' }} /></label>}
      </div></td>
      <td className="px-3 py-3"><input aria-label={t('Payment link')} type="url" value={draft.paymentLink} onChange={set('paymentLink')} className={`${INPUT_CLASS} min-w-40`} placeholder="https://" /></td>
      <td className="px-3 py-3"><div className="flex flex-col items-end gap-1.5">
        <button type="button" onClick={onSave} disabled={saving || uploading || !draft.patientName.trim() || (isNew && !draft.doctorAccountId)} className={`${IDESIGN_APPROVE_BUTTON_CLASS} gap-1.5`}><MorphIcon icon={Save} className="h-3 w-3" />{saving ? t('Saving...') : isNew ? t('Create') : t('Save')}</button>
        <button type="button" onClick={onCancel} disabled={saving} className="inline-flex h-8 items-center gap-1 rounded-card px-2 text-[11px] font-semibold text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-3 w-3" />{t('Cancel')}</button>
        {!isNew && <button type="button" onClick={onDelete} disabled={saving} className="inline-flex h-8 items-center gap-1 rounded-card px-2 text-[11px] font-semibold text-red-600 hover:bg-red-50 disabled:opacity-40"><MorphIcon icon={Trash2} className="h-3 w-3" />{t('Delete')}</button>}
      </div></td>
    </tr>
  )
}

function DateField({ label, value, onChange }: { label: string; value: string; onChange: (event: { target: { value: string } }) => void }) {
  return <label className="flex items-center gap-1"><span className="w-14 shrink-0 text-[10px] font-medium uppercase text-text-muted">{label}</span><input type="date" aria-label={label} value={value} onChange={onChange} className={INPUT_CLASS} /></label>
}

function formatMonthMoney({ currency, amount }: FinanceMoney) {
  const number = new Intl.NumberFormat('en-US', { maximumFractionDigits: currency === 'IDR' ? 0 : 2 }).format(amount)
  return currency === '—' ? number : `${currency} ${number}`
}

const MONTH_CARD_KEYS = ['total', 'paid', 'unpaid', 'overdue'] as const
type MonthCardKey = typeof MONTH_CARD_KEYS[number]

/** First and last day of a YYYY-MM month. */
function monthBounds(month: string) {
  const [year, monthNumber] = month.split('-').map(Number)
  return { from: `${month}-01`, to: new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10) }
}

/** This month's invoiced total, paid and unpaid. Each card filters the table to the rows it counts. */
function MonthCards({ summary, loading, active, onSelect }: { summary: FinanceMonthSummary | null; loading: boolean; active: MonthCardKey | null; onSelect: (card: MonthCardKey) => void }) {
  const t = useT()
  if (loading) return <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{[0, 1, 2, 3].map((key) => <div key={key} className="h-[104px] animate-pulse rounded-card border border-border bg-surface" />)}</div>
  if (!summary) return null
  const monthName = new Date(`${summary.month}-01T00:00:00Z`).toLocaleDateString(dateLocale(t, 'en-US'), { month: 'long', year: 'numeric', timeZone: 'UTC' })
  const cards = [
    { key: 'total', label: 'Due this month', hint: 'Show invoices issued this month', basis: 'by invoice date', amounts: summary.total, count: summary.counts.total, accent: 'bg-text' },
    { key: 'paid', label: 'Paid this month', hint: 'Show payments received this month', basis: 'by payment date', amounts: summary.paid, count: summary.counts.paid, accent: 'bg-green-500' },
    { key: 'unpaid', label: 'Unpaid', hint: 'Show all unpaid invoices', basis: 'All unpaid invoices', amounts: summary.unpaid, count: summary.counts.unpaid, accent: 'bg-primary' },
    { key: 'overdue', label: 'Overdue', hint: 'Show overdue invoices', basis: 'Unpaid after the 5th of the next month', amounts: summary.overdue, count: summary.counts.overdue, accent: 'bg-red-500' },
  ] as const
  return <section aria-label={t('{monthName} invoices', { monthName })} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    {cards.map((card) => {
      const isActive = active === card.key
      const body = <>
        <span className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2 text-xs font-semibold uppercase tracking-wide text-text-muted"><span className={`h-2 w-2 shrink-0 rounded-full ${card.accent}`} /><span className="truncate">{t(card.label)}</span></span>
          <span className="shrink-0 whitespace-nowrap text-xs text-text-muted">{card.key === 'paid' ? t('{count} payment{plural}', { count: card.count, plural: card.count === 1 ? '' : 's' }) : t('{count} invoice{plural}', { count: card.count, plural: card.count === 1 ? '' : 's' })}</span>
        </span>
        <span className="mt-2 block text-2xl font-semibold tabular-nums text-text">{card.amounts.length ? formatMonthMoney(card.amounts[0]) : '0'}</span>
        <span className="mt-1 block min-h-4 text-xs tabular-nums text-text-muted">{card.amounts.length > 1 ? card.amounts.slice(1).map(formatMonthMoney).join(' · ') : card.key === 'unpaid' || card.key === 'overdue' ? t(card.basis) : `${monthName} · ${t(card.basis)}`}</span>
      </>
      return <button key={card.key} type="button" aria-pressed={isActive} title={isActive ? t('Show all records') : t(card.hint)} onClick={() => onSelect(card.key)} className={`block w-full rounded-card border bg-surface p-4 text-left transition-colors hover:border-neutral-400 ${isActive ? 'border-text ring-2 ring-text/10' : 'border-border'}`}>{body}</button>
    })}
  </section>
}

/** Patient name (links to the order), then doctor and order number in small grey text. */
function PatientCell({ row, area, showDoctor, flagNoSales = false }: { row: FinanceRow; area: Area; showDoctor: boolean; /** Admins see a "No sales" tag on records without a sales account. */ flagNoSales?: boolean }) {
  const t = useT()
  const href = financeOrderHref(row, area)
  return <div className="min-w-36">
    {href
      ? <a href={href} className="text-sm font-medium text-text underline decoration-border underline-offset-4 hover:decoration-text" title={t('Open order')}>{row.patientName || t('Open order')}</a>
      : <p className="text-sm font-medium text-text">{row.patientName}</p>}
    {showDoctor && row.doctorName && <p className="mt-0.5 text-xs text-text-muted">{row.doctorName}{!row.doctorAccountId && t(' (unlinked)')}</p>}
    {row.orderNo && <p className="mt-0.5 text-xs text-text-muted">{row.orderNo}</p>}
    {flagNoSales && !row.salesAccountId && <p className="mt-1"><span className="inline-flex rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800" title={row.sourceSalesName && row.sourceSalesName !== '-' ? t('Imported sales: {sourceSalesName}', { sourceSalesName: row.sourceSalesName }) : t('No sales account')}>{t('No sales')}</span></p>}
  </div>
}

function OrderLink({ row, area }: { row: FinanceRow; area: Area }) {
  const t = useT()
  const href = financeOrderHref(row, area)
  if (!row.orderNo && !href) return <Muted>—</Muted>
  if (!href) return <>{row.orderNo}</>
  return <a href={href} className="font-medium text-text underline decoration-border underline-offset-4 hover:decoration-text" title={t('Open order')}>{row.orderNo || t('Open order')}</a>
}

function Muted({ children }: { children: React.ReactNode }) {
  return <span className="text-xs text-text-muted">{children}</span>
}

function withCurrent(options: string[], current: string) {
  return current && !options.includes(current) ? [current, ...options] : options
}

function newRowPlaceholder(): FinanceRow {
  return {
    id: NEW_ROW_ID, patientName: '', orderNo: null, category: 'Dental Lab', purchasedProducts: null, currency: null, originalPrice: null, discount: null, totalAmount: null,
    paymentStatus: 'Invoice not issue', invoiceNo: null, invoiceDate: null, dueDate: null, effectiveDueDate: null, paymentDate: null, overdue: false, hasInvoice: false,
    invoiceFileName: null, invoiceFileUrl: null, paymentLink: null, caseId: null, dentalOrderId: null, doctorAccountId: null, salesAccountId: null, sourceSalesName: null, doctorName: '', payments: [],
  }
}

function formatMoney(value: number | null, currency: string | null) {
  if (value === null || value === undefined) return '—'
  return `${currency ? `${currency} ` : ''}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)}`
}

function formatDate(value: string | null, t: Translate) {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00Z`)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(dateLocale(t, 'en-GB'), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}
