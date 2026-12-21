'use client'

import { Fragment, useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import Link from 'next/link'
import { BadgeCheck, ChevronDown, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, CirclePlus, Link2, Plus, Save, Search, UserRoundCheck, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { usePathname } from 'next/navigation'
import { IDESIGN_PROGRESS_OPTIONS, IDESIGN_PROGRESS_STYLES } from '@/lib/idesign/orders'
import { IDesignNotifications } from '@/components/idesign/IDesignNotifications'
import { WearSchedulePanel } from '@/components/idesign/IDesignCaseDetail'
import { getIDesignPlanApprovalState } from '@/lib/idesign/approval'
import { IDESIGN_VIEW_BUTTON_CLASS, IDesignPlanReviewPanel } from '@/components/idesign/IDesignTreatmentPlans'
import { IDesignPatientAvatar } from '@/components/idesign/IDesignPatientAvatar'
import { OCCLUSAL_POSITIONER, ORDER_TYPE_INFO, caseContextFromPath } from '@/lib/idesign/orderTypes'
import { positionerWearText, type PositionerDefaultWear } from '@/lib/idesign/positioner'
import HScroll from '@/components/ui/HScroll'
import { caseListHref, describeListFilters, LIST_FILTER_KEYS, parseCaseListFilters, type CaseListFilters } from '@/lib/overview/links'
import { localizeDateLabel } from '@/lib/i18n/dates'
import { useT } from '@/lib/i18n/client'

interface CaseRow {
  id: number
  orderNo: string
  patientName: string
  gender: string | null
  latestProgress: string
  currentPlanVersion: number | null
  currentPlanStatus: string | null
  course: { status: string; currentStep: number; totalSteps: number; startDate: string; finishDate: string } | null
  /** Occlusal positioners only: the wear period used while no schedule is set. */
  defaultWear: PositionerDefaultWear | null
  updateTime: string
  doctorName: string | null
  doctorAccountId: number | null
  salesAccountId: number | null
  assignedDoctorName: string | null
  assignedSalesName: string | null
  fileUrls: Record<string, Array<{ url: string; name: string }>> | null
  importedTotalSteps: number | null
}

interface AssignableAccount {
  id: number
  name: string
  role: 'doctor' | 'sales' | 'sales_director'
  /** A doctor's sales rep, which new access settings default to. */
  salesId?: number | null
}

interface SalesConflict { doctorId: number; doctorName: string; salesId: number; salesName: string; currentSalesId: number }

export function IDesignCasesTable() {
  const t = useT()
  const pathname = usePathname()
  const { orderType, listHref: detailBase } = caseContextFromPath(pathname)
  const newHref = `${detailBase}/new`
  const { title, name } = ORDER_TYPE_INFO[orderType]
  const orderNoun = t(name)
  const [cases, setCases] = useState<CaseRow[]>([])
  const [search, setSearch] = useState('')
  // Filters from overview links (?progress=Awaiting Approval&createdFrom=…). undefined until the URL is read.
  const [linkFilters, setLinkFilters] = useState<CaseListFilters | undefined>(undefined)
  const [filterNames, setFilterNames] = useState<{ doctor?: string | null; sales?: string | null }>({})
  useEffect(() => {
    const parsed = parseCaseListFilters(new URLSearchParams(window.location.search))
    if (parsed.progress && !(IDESIGN_PROGRESS_OPTIONS as readonly string[]).includes(parsed.progress)) parsed.progress = undefined
    setLinkFilters(parsed)
  }, [])
  const progress = linkFilters?.progress ?? null
  const otherChips = linkFilters ? describeListFilters({ ...linkFilters, progress: undefined }, filterNames) : []
  const clearProgress = () => {
    const url = new URL(window.location.href)
    url.searchParams.delete('progress')
    window.history.replaceState(null, '', url)
    setLinkFilters((current) => ({ ...current, progress: undefined }))
    setPage(1)
  }
  const clearLinkFilters = () => {
    const url = new URL(window.location.href)
    for (const key of LIST_FILTER_KEYS) url.searchParams.delete(key)
    window.history.replaceState(null, '', url)
    setLinkFilters({})
    setPage(1)
  }
  const [page, setPage] = useState(1)
  const [total, setTotal] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [canApprovePlans, setCanApprovePlans] = useState(false)
  const [canAssignOrders, setCanAssignOrders] = useState(false)
  const [canManageRelationships, setCanManageRelationships] = useState(false)
  const [salesConflict, setSalesConflict] = useState<SalesConflict | null>(null)
  const [canCreateCases, setCanCreateCases] = useState(false)
  const [assignableAccounts, setAssignableAccounts] = useState<AssignableAccount[]>([])
  const [canEditUpdateTime, setCanEditUpdateTime] = useState(false)
  const [canManageSchedule, setCanManageSchedule] = useState(false)
  const [expandedScheduleId, setExpandedScheduleId] = useState<number | null>(null)
  const [expandedPlanId, setExpandedPlanId] = useState<number | null>(null)
  const [assignmentCase, setAssignmentCase] = useState<CaseRow | null>(null)
  const [assigning, setAssigning] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20', orderType })
      if (search) params.set('search', search)
      if (linkFilters) new URLSearchParams(caseListHref('', linkFilters).replace(/^\?/, '')).forEach((value, key) => params.set(key, value))
      const response = await fetch(`/api/idesign/cases?${params}`, { cache: 'no-store' })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error || t('Unable to load {orderNoun} orders', { orderNoun }))
      setCases(payload.cases)
      setTotal(payload.pagination.total)
      setTotalPages(payload.pagination.totalPages)
      setCanApprovePlans(Boolean(payload.permissions?.canApprovePlans))
      setCanAssignOrders(Boolean(payload.permissions?.canAssignOrders))
      setCanManageRelationships(Boolean(payload.permissions?.canManageRelationships))
      setCanCreateCases(Boolean(payload.permissions?.canCreateCases))
      setAssignableAccounts(payload.options?.assignableAccounts ?? [])
      setCanEditUpdateTime(Boolean(payload.permissions?.canEditUpdateTime))
      setCanManageSchedule(Boolean(payload.permissions?.canManageSchedule))
      setFilterNames(payload.filterNames ?? {})
    } catch (loadError) {
      setError(t(loadError instanceof Error ? loadError.message : t('Unable to load {orderNoun} orders', { orderNoun })))
    } finally { setLoading(false) }
  }, [page, search, linkFilters, orderType, orderNoun])

  useEffect(() => { if (linkFilters === undefined) return; const timer = setTimeout(load, search ? 250 : 0); return () => clearTimeout(timer) }, [load, search, linkFilters])

  const assignOrder = async (doctorAccountId: number | null, salesAccountId: number | null) => {
    if (!assignmentCase) return
    setAssigning(true)
    setError(null)
    const response = await fetch(`/api/idesign/cases/${assignmentCase.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'assign_owners', doctorAccountId, salesAccountId }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error || t('Unable to update order access')))
    else {
      setAssignmentCase(null)
      if (payload.salesConflict && canManageRelationships) setSalesConflict(payload.salesConflict)
      await load()
    }
    setAssigning(false)
  }

  // The doctor's sales rep decides who sees their orders; offer to make this order's rep the default.
  const makeDefaultSales = async (conflict: SalesConflict) => {
    setAssigning(true)
    setError(null)
    const response = await fetch('/api/admin/relationships/doctors', {
      method: 'PUT', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ doctorIds: [conflict.doctorId], salesId: conflict.salesId, moveOrders: true }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error || t('Unable to change the doctor\'s sales rep')))
    else { setSalesConflict(null); await load() }
    setAssigning(false)
  }

  return <section className="space-y-4">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"><div className="shrink-0"><h1 className="text-xl font-semibold text-text">{t(title)}</h1><p className="mt-1 text-sm text-text-muted">{loading ? t('Loading orders...') : t('{total} {orderNoun} order{plural}', { total, orderNoun, plural: total === 1 ? '' : 's' })}</p>{progress && <button type="button" onClick={clearProgress} className="mt-2 inline-flex h-8 items-center gap-1.5 rounded-full border border-text bg-text px-3 text-xs font-semibold text-white hover:bg-neutral-700">{t('Stage: {progress}', { progress: t(progress) })}<MorphIcon icon={X} className="h-3.5 w-3.5" /><span className="sr-only">{t('Clear stage filter')}</span></button>}{otherChips.length > 0 && <div className="mt-2 flex flex-wrap items-center gap-1.5">{otherChips.map((chip) => <span key={chip} className="inline-flex h-7 items-center rounded-full border border-border bg-surface px-2.5 text-xs font-medium text-text">{localizeDateLabel(t, chip)}</span>)}<button type="button" onClick={clearLinkFilters} className="inline-flex h-7 items-center gap-1 rounded-full px-2 text-xs font-semibold text-text-muted hover:bg-bg hover:text-text">{t('Clear filters')}<MorphIcon icon={X} className="h-3.5 w-3.5" /></button></div>}</div><div className="flex items-center gap-2"><label className="relative min-w-0 flex-1 sm:w-72 sm:flex-none"><span className="sr-only">{t('Search {orderNoun} orders', { orderNoun })}</span><span className="pointer-events-none absolute left-3 top-3"><MorphIcon icon={Search} className="h-4 w-4 text-text-muted" /></span><input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} placeholder={t('Search patient or order number')} className="h-10 w-full rounded-card border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-text focus:ring-2 focus:ring-text/10" /></label><IDesignNotifications />{canCreateCases && <Link href={newHref} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />{t('New Order')}</Link>}</div></header>
        {error && <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}
    <CasesTable orderNoun={orderNoun} positioner={orderType === OCCLUSAL_POSITIONER} cases={cases} loading={loading} detailBase={detailBase} canApprovePlans={canApprovePlans} canAssignOrders={canAssignOrders} canEditUpdateTime={canEditUpdateTime} canManageSchedule={canManageSchedule} expandedScheduleId={expandedScheduleId} setExpandedScheduleId={setExpandedScheduleId} expandedPlanId={expandedPlanId} setExpandedPlanId={setExpandedPlanId} setAssignmentCase={setAssignmentCase} reload={load} setError={setError} page={page} totalPages={totalPages} setPage={setPage} />
    {salesConflict && <SalesConflictDialog conflict={salesConflict} currentSalesName={assignableAccounts.find((account) => account.id === salesConflict.currentSalesId)?.name ?? 'another sales rep'} saving={assigning} onKeep={() => setSalesConflict(null)} onConfirm={() => void makeDefaultSales(salesConflict)} />}
    {assignmentCase && <AssignmentDialog item={assignmentCase} accounts={assignableAccounts} saving={assigning} onCancel={() => setAssignmentCase(null)} onSave={assignOrder} />}
  </section>
}

/** A positioner's wear: one set for three months unless a schedule was set. */
function PositionerWear({ item, canSet, expanded, onSet }: { item: CaseRow; canSet: boolean; expanded: boolean; onSet: () => void }) {
  const t = useT()
  const text = positionerWearText(item.course, item.defaultWear, new Date().toLocaleDateString('en-CA'), t)
  return <div><p className="text-sm font-medium text-text">{text.progress}</p><p className="text-xs text-text-muted">{text.detail}</p>
    {!item.course && canSet && <button type="button" onClick={onSet} aria-expanded={expanded} className="mt-1 inline-flex items-center text-xs font-semibold text-text underline-offset-4 hover:underline max-md:min-h-11 max-md:text-sm max-md:underline">{t('Set schedule')}</button>}
  </div>
}

function CasesTable({ orderNoun, positioner, cases, loading, detailBase, canApprovePlans, canAssignOrders, canEditUpdateTime, canManageSchedule, expandedScheduleId, setExpandedScheduleId, expandedPlanId, setExpandedPlanId, setAssignmentCase, reload, setError, page, totalPages, setPage }: {
  orderNoun: string
  positioner: boolean
  cases: CaseRow[]
  loading: boolean
  detailBase: string
  canApprovePlans: boolean
  canAssignOrders: boolean
  canEditUpdateTime: boolean
  canManageSchedule: boolean
  expandedScheduleId: number | null
  setExpandedScheduleId: Dispatch<SetStateAction<number | null>>
  expandedPlanId: number | null
  setExpandedPlanId: Dispatch<SetStateAction<number | null>>
  setAssignmentCase: Dispatch<SetStateAction<CaseRow | null>>
  reload: () => Promise<void>
  setError: Dispatch<SetStateAction<string | null>>
  page: number
  totalPages: number
  setPage: Dispatch<SetStateAction<number>>
}) {
  const t = useT()
  const columnCount = canAssignOrders ? 7 : 6
  // Phone cards show only the summary row; one card is open at a time.
  const [openCardId, setOpenCardId] = useState<number | null>(null)
  return <div className="overflow-hidden rounded-card border border-border bg-surface">
    <div className="border-b border-border px-4 py-3"><h2 className="text-sm font-semibold text-text">{t('Clinical Cases')}</h2></div>
    <div className="divide-y divide-border md:hidden">{loading ? <p className="px-4 py-10 text-center text-sm text-text-muted">{t('Loading orders...')}</p> : cases.length === 0 ? <p className="px-4 py-10 text-center text-sm text-text-muted">{t('No {orderNoun} orders yet', { orderNoun })}</p> : cases.map((item) => {
      const approvalState = getIDesignPlanApprovalState(item.latestProgress, item.currentPlanStatus)
      const planExpanded = expandedPlanId === item.id && Boolean(item.currentPlanVersion)
      const togglePlans = () => setExpandedPlanId((current) => current === item.id ? null : item.id)
      const scheduleExpanded = expandedScheduleId === item.id && !item.course
      const cardOpen = openCardId === item.id
      return <article key={item.id} className={`px-4 ${cardOpen ? 'space-y-3 bg-bg/40 py-4' : 'py-3'}`}>
        <button type="button" onClick={() => setOpenCardId((current) => current === item.id ? null : item.id)} aria-expanded={cardOpen} aria-controls={`case-card-${item.id}`} className="flex w-full items-center gap-3 text-left"><IDesignPatientAvatar name={item.patientName} files={item.fileUrls} /><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-text">{item.patientName}</p><p className="mt-0.5 truncate text-xs text-text-muted">{item.orderNo}{item.gender ? ` · ${t(item.gender)}` : ''}</p></div><span className={`inline-flex shrink-0 rounded-full border px-2.5 py-1 text-xs font-medium ${IDESIGN_PROGRESS_STYLES[item.latestProgress] ?? 'border-border bg-bg text-text-muted'}`}>{t(item.latestProgress)}</span><MorphIcon icon={ChevronDown} className={`h-4 w-4 shrink-0 text-text-muted transition-transform ${cardOpen ? 'rotate-180' : ''}`} /></button>
        {cardOpen && <div id={`case-card-${item.id}`} className="space-y-3">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-xs"><div className="min-w-0"><dt className="text-text-muted">{t('Doctor')}</dt><dd className="truncate text-sm text-text">{item.doctorName || t('Unassigned')}</dd></div><div className="min-w-0"><dt className="text-text-muted">{t('Update Time')}</dt><dd className="text-sm text-text">{canEditUpdateTime ? <InlineUpdateTime caseId={item.id} value={item.updateTime} onSaved={reload} onError={setError} /> : formatDate(item.updateTime)}</dd></div><div className="col-span-2 min-w-0"><dt className="text-text-muted">{t('Est. Wear Schedule')}</dt><dd className="text-sm text-text">{positioner ? <PositionerWear item={item} canSet={canManageSchedule} expanded={scheduleExpanded} onSet={() => setExpandedScheduleId((current) => current === item.id ? null : item.id)} /> : item.course ? <>{t('Stage {currentStep} of {totalSteps}', { currentStep: item.course.currentStep, totalSteps: item.course.totalSteps })}{' '}<span className="text-xs capitalize text-text-muted">· {t(item.course.status)}</span></> : canManageSchedule ? <button type="button" onClick={() => setExpandedScheduleId((current) => current === item.id ? null : item.id)} aria-expanded={scheduleExpanded} className="inline-flex min-h-11 items-center text-sm font-semibold text-text underline underline-offset-4">{t('Set schedule')}</button> : <span className="text-text-muted">{t('Not scheduled')}</span>}</dd></div>{canAssignOrders && <div className="col-span-2 min-w-0"><dt className="text-text-muted">{t('Account Access')}</dt><dd className="text-xs text-text">{t('Doctor: {value} · Sales: {value2}', { value: item.assignedDoctorName || t('Unassigned'), value2: item.assignedSalesName || t('Unassigned') })}<button type="button" onClick={() => setAssignmentCase(item)} className="flex min-h-11 items-center gap-1 text-sm font-semibold text-text underline-offset-4 hover:underline"><MorphIcon icon={Link2} hoverIcon={UserRoundCheck} className="h-3.5 w-3.5" />{t('Manage access')}</button></dd></div>}</dl>
        <div className="flex flex-wrap items-center gap-2">{item.currentPlanVersion ? approvalState.approved
          ? <button type="button" onClick={togglePlans} aria-expanded={planExpanded} aria-label={t('View approved treatment plans for {patientName}', { patientName: item.patientName })} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-text-muted hover:text-text">{t('Plan approved')}<MorphIcon icon={ChevronDown} className={`h-3 w-3 transition-transform ${planExpanded ? 'rotate-180' : ''}`} /></button>
          : <><button type="button" onClick={togglePlans} aria-expanded={planExpanded} aria-label={t('View & Approve treatment plans for {patientName}', { patientName: item.patientName })} className={IDESIGN_VIEW_BUTTON_CLASS}>{t('View & Approve')}<MorphIcon icon={ChevronDown} className={`h-3 w-3 transition-transform ${planExpanded ? 'rotate-180' : ''}`} /></button><span className="text-xs font-medium text-text-muted">{t('Latest V{currentPlanVersion}', { currentPlanVersion: item.currentPlanVersion })}</span></>
          : <p className="text-sm font-medium text-text-muted">{t('No plan')}</p>}<Link href={`${detailBase}/${item.id}`} className="ml-auto inline-flex min-h-11 items-center text-sm font-semibold text-text underline-offset-4 hover:underline">{t('Details')}</Link></div>
        {planExpanded && <div className="-mx-4 border-t border-border bg-bg/40 px-2 py-3"><IDesignPlanReviewPanel caseId={item.id} onApproved={reload} /></div>}
        {scheduleExpanded && <div className="-mx-4 border-t border-border bg-bg/40 px-2 py-3"><WearSchedulePanel positioner={positioner} defaultWear={item.defaultWear} course={null} importedTotalSteps={item.importedTotalSteps ?? undefined} canManage caseId={item.id} reload={reload} /></div>}
        </div>}
      </article>
    })}</div>
    <HScroll className="hidden md:block"><table className={`w-full ${canAssignOrders ? 'min-w-[1120px]' : 'min-w-[940px]'}`}>
      <thead className="border-b border-border bg-bg text-left text-xs font-semibold uppercase text-text-muted"><tr><th className="px-4 py-3">{t('Patient')}</th><th className="px-4 py-3">{t('Doctor')}</th>{canAssignOrders && <th className="px-4 py-3">{t('Account Access')}</th>}<th className="px-4 py-3">{t('Status')}</th><th className="px-4 py-3">{t('Treatment Plan')}</th><th className="px-4 py-3">{t('Est. Wear Schedule')}</th><th className="px-4 py-3">{t('Update Time')}</th></tr></thead>
      <tbody>{loading ? <tr><td colSpan={columnCount} className="px-4 py-10 text-center text-sm text-text-muted">{t('Loading orders...')}</td></tr> : cases.length === 0 ? <tr><td colSpan={columnCount} className="px-4 py-10 text-center text-sm text-text-muted">{t('No {orderNoun} orders yet', { orderNoun })}</td></tr> : cases.map((item) => {
        const approvalState = getIDesignPlanApprovalState(item.latestProgress, item.currentPlanStatus)
        const planExpanded = expandedPlanId === item.id && Boolean(item.currentPlanVersion)
        const togglePlans = () => setExpandedPlanId((current) => current === item.id ? null : item.id)
        const scheduleExpanded = expandedScheduleId === item.id && !item.course
        return <Fragment key={item.id}>
          <tr className="border-b border-border hover:bg-bg/60">
            <td className="px-4 py-3"><div className="flex items-center gap-3"><IDesignPatientAvatar name={item.patientName} files={item.fileUrls} /><div className="min-w-0"><Link href={`${detailBase}/${item.id}`} className="block truncate text-sm font-semibold text-text underline-offset-4 hover:underline">{item.patientName}</Link><p className="mt-0.5 truncate text-xs text-text-muted">{item.orderNo}{item.gender ? ` · ${t(item.gender)}` : ''}</p></div></div></td>
            <td className="px-4 py-3 text-sm text-text">{item.doctorName || t('Unassigned')}</td>
            {canAssignOrders && <td className="px-4 py-3"><p className="whitespace-nowrap text-xs text-text"><span className="text-text-muted">{t('Doctor:')}</span> {item.assignedDoctorName || t('Unassigned')}</p><p className="mt-1 whitespace-nowrap text-xs text-text"><span className="text-text-muted">{t('Sales:')}</span> {item.assignedSalesName || t('Unassigned')}</p><button type="button" onClick={() => setAssignmentCase(item)} className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-text underline-offset-4 hover:underline"><MorphIcon icon={Link2} hoverIcon={UserRoundCheck} className="h-3.5 w-3.5" />{t('Manage access')}</button></td>}
            <td className="px-4 py-3"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${IDESIGN_PROGRESS_STYLES[item.latestProgress] ?? 'border-border bg-bg text-text-muted'}`}>{t(item.latestProgress)}</span></td>
            <td className="px-4 py-3">{item.currentPlanVersion ? approvalState.approved
              ? <button type="button" onClick={togglePlans} aria-expanded={planExpanded} aria-label={t('View approved treatment plans for {patientName}', { patientName: item.patientName })} className="inline-flex items-center gap-1 px-0.5 text-xs font-medium text-text-muted hover:text-text">{t('Approved')}<MorphIcon icon={ChevronDown} className={`h-3 w-3 transition-transform ${planExpanded ? 'rotate-180' : ''}`} /></button>
              : <div className="flex w-fit flex-col items-start gap-1.5"><button type="button" onClick={togglePlans} aria-expanded={planExpanded} aria-label={t('View & Approve treatment plans for {patientName}', { patientName: item.patientName })} className={IDESIGN_VIEW_BUTTON_CLASS}>{t('View & Approve')}<MorphIcon icon={ChevronDown} className={`h-3 w-3 transition-transform ${planExpanded ? 'rotate-180' : ''}`} /></button><span className="px-0.5 text-xs font-medium text-text-muted">{t('Latest V{currentPlanVersion}', { currentPlanVersion: item.currentPlanVersion })}</span></div>
              : <p className="text-sm font-medium text-text-muted">{t('No plan')}</p>}</td>
            <td className="px-4 py-3">{positioner ? <PositionerWear item={item} canSet={canManageSchedule} expanded={scheduleExpanded} onSet={() => setExpandedScheduleId((current) => current === item.id ? null : item.id)} /> : item.course ? <><p className="text-sm font-medium text-text">{t('Stage {currentStep} of {totalSteps}', { currentStep: item.course.currentStep, totalSteps: item.course.totalSteps })}</p><p className="text-xs capitalize text-text-muted">{t(item.course.status)}</p></> : canManageSchedule ? <button type="button" onClick={() => setExpandedScheduleId((current) => current === item.id ? null : item.id)} aria-expanded={scheduleExpanded} className="text-xs font-semibold text-text underline-offset-4 hover:underline">{t('Set schedule')}</button> : <span className="text-sm text-text-muted">{t('Not scheduled')}</span>}</td>
            <td className="px-4 py-3 text-sm text-text-muted">{canEditUpdateTime ? <InlineUpdateTime caseId={item.id} value={item.updateTime} onSaved={reload} onError={setError} /> : formatDate(item.updateTime)}</td>
          </tr>
          {planExpanded && <tr className="border-b border-border bg-bg/40"><td colSpan={columnCount} className="p-4"><IDesignPlanReviewPanel caseId={item.id} onApproved={reload} /></td></tr>}
          {scheduleExpanded && <tr className="border-b border-border bg-bg/40"><td colSpan={columnCount} className="p-4"><WearSchedulePanel positioner={positioner} defaultWear={item.defaultWear} course={null} importedTotalSteps={item.importedTotalSteps ?? undefined} canManage caseId={item.id} reload={reload} /></td></tr>}
        </Fragment>
      })}</tbody>
    </table></HScroll>
    <footer className="flex items-center justify-between border-t border-border px-4 py-3"><p className="text-xs text-text-muted">{t('Page {page} of {totalPages}', { page, totalPages })}</p><div className="flex gap-1"><button type="button" onClick={() => setPage((value) => Math.max(1, value - 1))} disabled={page <= 1 || loading} className="grid h-11 w-11 place-items-center rounded border border-border text-text-muted hover:bg-bg disabled:opacity-40 md:h-8 md:w-8" title={t('Previous page')}><MorphIcon icon={ChevronLeft} hoverIcon={ChevronsLeft} className="h-4 w-4" /></button><button type="button" onClick={() => setPage((value) => Math.min(totalPages, value + 1))} disabled={page >= totalPages || loading} className="grid h-11 w-11 place-items-center rounded border border-border text-text-muted hover:bg-bg disabled:opacity-40 md:h-8 md:w-8" title={t('Next page')}><MorphIcon icon={ChevronRight} hoverIcon={ChevronsRight} className="h-4 w-4" /></button></div></footer>
  </div>
}

function AssignmentDialog({ item, accounts, saving, onCancel, onSave }: { item: CaseRow; accounts: AssignableAccount[]; saving: boolean; onCancel: () => void; onSave: (doctorAccountId: number | null, salesAccountId: number | null) => Promise<void> }) {
  const t = useT()
  const [doctorAccountId, setDoctorAccountId] = useState(item.doctorAccountId ? String(item.doctorAccountId) : '')
  const [salesAccountId, setSalesAccountId] = useState(item.salesAccountId ? String(item.salesAccountId) : '')
  const doctors = accounts.filter((account) => account.role === 'doctor')
  const salespeople = accounts.filter((account) => account.role === 'sales' || account.role === 'sales_director')
  const selectedId = (value: string) => value ? Number(value) : null
  const selectedDoctor = doctors.find((account) => String(account.id) === doctorAccountId)

  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onCancel() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="assign-order-title" className="w-full max-w-lg rounded-card border border-border bg-surface">
      <header className="flex items-start justify-between gap-4 border-b border-border px-5 py-4"><div><h2 id="assign-order-title" className="text-base font-semibold text-text">{t('Manage order access')}</h2><p className="mt-1 text-sm text-text-muted">{item.patientName} · {item.orderNo}</p></div><button type="button" title={t('Close')} disabled={saving} onClick={onCancel} className="grid h-8 w-8 shrink-0 place-items-center rounded text-text-muted hover:bg-bg hover:text-text disabled:opacity-40"><MorphIcon icon={X} className="h-4 w-4" /></button></header>
      <div className="space-y-4 p-5">
        <label><span className="mb-1.5 block text-xs font-semibold text-text">{t('Doctor account')}</span><select value={doctorAccountId} onChange={(event) => { const next = event.target.value; setDoctorAccountId(next); const doctorSales = doctors.find((account) => String(account.id) === next)?.salesId; if (doctorSales) setSalesAccountId(String(doctorSales)) }} className="h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10"><option value="">{t('Unassigned')}</option>{doctors.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select><span className="mt-1.5 block text-xs text-text-muted">{t('The selected doctor and their linked Clinic Staff can view this order.')}</span></label>
        <label><span className="mb-1.5 block text-xs font-semibold text-text">{t('Sales account')}</span><select value={salesAccountId} onChange={(event) => setSalesAccountId(event.target.value)} className="h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10"><option value="">{t('Unassigned')}</option>{salespeople.map((account) => <option key={account.id} value={account.id}>{account.name}</option>)}</select><span className="mt-1.5 block text-xs text-text-muted">{t('{value}The selected Sales account can view this order in their dashboard.', { value: selectedDoctor?.salesId ? t('Defaults to {name}\'s sales rep. ', { name: selectedDoctor.name }) : '' })}</span></label>
      </div>
      <footer className="flex justify-end gap-2 border-t border-border px-5 py-4"><button type="button" disabled={saving} onClick={onCancel} className="h-9 rounded border border-border px-3 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40">{t('Cancel')}</button><button type="button" disabled={saving} onClick={() => void onSave(selectedId(doctorAccountId), selectedId(salesAccountId))} className="inline-flex h-9 items-center gap-2 rounded bg-text px-3 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50"><MorphIcon icon={Save} hoverIcon={BadgeCheck} className="h-4 w-4" />{saving ? t('Saving...') : t('Save access')}</button></footer>
    </div>
  </div>
}

function SalesConflictDialog({ conflict, currentSalesName, saving, onKeep, onConfirm }: { conflict: SalesConflict; currentSalesName: string; saving: boolean; onKeep: () => void; onConfirm: () => void }) {
  const t = useT()
  return <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/45 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onKeep() }}>
    <div role="dialog" aria-modal="true" aria-labelledby="sales-conflict-title" className="w-full max-w-md rounded-card border border-border bg-surface">
      <header className="border-b border-border px-5 py-4"><h2 id="sales-conflict-title" className="text-base font-semibold text-text">{t('Change {doctorName}\'s sales rep too?', { doctorName: conflict.doctorName })}</h2></header>
      <div className="space-y-2 p-5 text-sm text-text">
        <p>{t('This order is now with')}{' '}<span className="font-semibold">{conflict.salesName}</span>{t(', but {doctorName}\'s sales rep is', { doctorName: conflict.doctorName })}{' '}<span className="font-semibold">{currentSalesName}</span>.</p>
        <p className="text-text-muted">{t('Making {salesName} the doctor\'s sales rep moves all of the doctor\'s orders and their CRM record to {salesName2}. New orders will follow.', { salesName: conflict.salesName, salesName2: conflict.salesName })}</p>
      </div>
      <footer className="flex flex-col-reverse gap-2 border-t border-border px-5 py-4 sm:flex-row sm:justify-end">
        <button type="button" disabled={saving} onClick={onKeep} className="h-9 rounded border border-border px-3 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40">{t('Only this order')}</button>
        <button type="button" disabled={saving} onClick={onConfirm} className="h-9 rounded bg-text px-3 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-50">{saving ? t('Saving...') : t('Make {salesName} the doctor\'s rep', { salesName: conflict.salesName })}</button>
      </footer>
    </div>
  </div>
}

function InlineUpdateTime({ caseId, value, onSaved, onError }: { caseId: number; value: string; onSaved: () => Promise<void>; onError: (message: string | null) => void }) {
  const t = useT()
  const [date, setDate] = useState(toDateInputValue(value))
  const [saving, setSaving] = useState(false)

  useEffect(() => setDate(toDateInputValue(value)), [value])

  const save = async (nextDate: string) => {
    setDate(nextDate)
    if (!nextDate) return
    setSaving(true)
    onError(null)
    const response = await fetch(`/api/idesign/cases/${caseId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ updateTime: nextDate }),
    })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) onError(t(payload.error || t('Unable to update the date')))
    else await onSaved()
    setSaving(false)
  }

  return <input type="date" value={date} disabled={saving} onChange={(event) => void save(event.target.value)} aria-label={t('Update time')} title={t('Changes save automatically')} className="h-8 w-[138px] rounded border border-border bg-surface px-2 text-xs text-text outline-none focus:border-text disabled:opacity-50" />
}

function toDateInputValue(value: string | null) {
  if (!value) return ''
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function formatDate(value: string | null) { if (!value) return '—'; const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) }
