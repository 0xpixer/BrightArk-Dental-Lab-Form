'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import dynamic from 'next/dynamic'
import { usePathname, useRouter } from 'next/navigation'
import { ArrowLeft, CirclePause, MoveLeft, Play, Plus, Save, Trash2, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { IDesignNotifications } from './IDesignNotifications'
import { IDESIGN_PROGRESS_STYLES } from '@/lib/idesign/orders'
import { OCCLUSAL_POSITIONER, caseContextFromPath, caseListPath, parseOrderType } from '@/lib/idesign/orderTypes'
import { positionerDurations, positionerWearText, type PositionerDefaultWear } from '@/lib/idesign/positioner'
import type { IDesignCaseInformationData } from '@/components/admin/NewIDesignOrderForm'
import { IDesignPatientAvatar } from './IDesignPatientAvatar'
import { IDESIGN_VIEW_BUTTON_CLASS, approveIDesignPlan, TreatmentPlanHeader, TreatmentPlanList, type IDesignPlanRow } from './IDesignTreatmentPlans'
import HScroll from '@/components/ui/HScroll'
import { translateActivity } from '@/lib/i18n/activity'
import type { Translate } from '@/lib/i18n/translate'
import { useT } from '@/lib/i18n/client'

function LoadingCaseInformation() {
  const t = useT()
  return <div className="rounded-card border border-border bg-surface p-8 text-center text-sm text-text-muted">{t('Loading case information...')}</div>
}

const IDesignCaseInformationEditor = dynamic(
  () => import('@/components/admin/NewIDesignOrderForm').then((module) => module.IDesignCaseInformationEditor),
  { loading: LoadingCaseInformation },
)

const IDesignCaseInformationViewer = dynamic(
  () => import('@/components/admin/NewIDesignOrderForm').then((module) => module.IDesignCaseInformationViewer),
  { loading: LoadingCaseInformation },
)

type PlanRow = IDesignPlanRow
interface StepRow { id: number; stepNumber: number; durationDays: number; suggestedStartDate: string; suggestedEndDate: string; actualStartDate: string | null; status: string }
interface CourseRow { id: number; startDate: string; totalSteps: number; defaultDurationDays: number; currentStep: number; originalEstimatedFinish: string; currentEstimatedFinish: string; nextSuggestedChange: string | null; status: string; steps: StepRow[] }
interface DetailPayload {
  case: Record<string, any> & IDesignCaseInformationData & { id: number; orderNo: string; latestProgress: string; planReviewStatus: string; currentEditableUrl: string | null; doctorName: string | null; clinicName: string | null; salesName: string | null }
  importedOrder: null | Record<string, any>
  plans: PlanRow[]
  activities: Array<{ id: number; detail: string; actorName: string; createdAt: string }>
  course: CourseRow | null
  defaultWear: PositionerDefaultWear | null
  permissions: { canManagePlans: boolean; canUpdateStatus: boolean; statusOptions: string[]; canApprovePlans: boolean; canManageSchedule: boolean; canViewEditablePlan: boolean; canViewCommercial: boolean; canEditCaseInformation: boolean; canResubmitCase: boolean; canDownloadCaseFiles: boolean; canDeleteCase: boolean; showSales: boolean }
}

type DetailTab = 'case-information' | 'treatment-progress'

export function IDesignCaseDetail({ caseId }: { caseId: number }) {
  const t = useT()
  const pathname = usePathname()
  const router = useRouter()
  const { area, orderType: pageOrderType, listHref } = caseContextFromPath(pathname)
  const [data, setData] = useState<DetailPayload | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<DetailTab>('treatment-progress')
  const openedTab = useRef(false)
  const [planAttention, setPlanAttention] = useState(0)
  const [highlightPlan, setHighlightPlan] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    const response = await fetch(`/api/idesign/cases/${caseId}`, { cache: 'no-store' })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error ?? t('Unable to load case')))
    else if (parseOrderType(payload.case.orderType) !== pageOrderType) {
      // The link was for the other category's section; open the case under its own.
      router.replace(`${caseListPath(area, payload.case.orderType)}/${caseId}`)
      return
    } else {
      setData(payload)
      setError(null)
      // A returned case opens on the form the doctor has to update.
      if (!openedTab.current && payload.permissions?.canResubmitCase) setActiveTab('case-information')
      openedTab.current = true
    }
    setLoading(false)
  }, [caseId, area, pageOrderType, router])

  useEffect(() => { void load() }, [load])
  useEffect(() => {
    if (!planAttention || activeTab !== 'treatment-progress') return
    setHighlightPlan(true)
    const frame = window.requestAnimationFrame(() => document.getElementById('treatment-plan-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
    const timeout = window.setTimeout(() => setHighlightPlan(false), 3200)
    return () => { window.cancelAnimationFrame(frame); window.clearTimeout(timeout) }
  }, [activeTab, planAttention])

  const reviewTreatmentPlan = () => {
    setActiveTab('treatment-progress')
    setPlanAttention((value) => value + 1)
  }
  const deleteCase = async () => {
    setDeleting(true)
    setDeleteError(null)
    const response = await fetch(`/api/idesign/cases/${caseId}`, { method: 'DELETE' })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) {
      setDeleteError(t(payload.error ?? t('Unable to delete this order')))
      setDeleting(false)
      return
    }
    router.replace(listHref)
    router.refresh()
  }
  if (loading && !data) return <div className="py-20 text-center text-sm text-text-muted">{t('Loading case...')}</div>
  if (!data) return <div className="rounded-card border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error ?? t('Case not found')}</div>

  const positioner = pageOrderType === OCCLUSAL_POSITIONER
  return <div className="mx-auto max-w-7xl space-y-5">
    <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3"><Link href={listHref} className="grid h-11 w-11 shrink-0 place-items-center rounded-card border border-border bg-surface text-text-muted hover:bg-bg hover:text-text md:h-9 md:w-9" title={t('Back to orders')}><MorphIcon icon={ArrowLeft} hoverIcon={MoveLeft} className="h-4 w-4" /></Link><IDesignPatientAvatar name={data.case.patientName} files={data.case.fileUrls} /><div><div className="flex flex-wrap items-center gap-2"><h1 className="text-xl font-semibold text-text">{data.case.patientName}</h1>{data.permissions.canUpdateStatus ? <StatusSelect caseId={caseId} value={data.case.latestProgress} options={data.permissions.statusOptions} reload={load} /> : <span className={`rounded-full border px-2.5 py-1 text-xs font-medium ${IDESIGN_PROGRESS_STYLES[data.case.latestProgress] ?? 'border-border bg-bg text-text-muted'}`}>{t(data.case.latestProgress)}</span>}</div><p className="mt-1 text-sm text-text-muted">{formatPatientDemographics(data.case.gender, data.case.dateOfBirth, t)}</p></div></div>
      <div className="flex items-center gap-2">{data.permissions.canDeleteCase && <button type="button" onClick={() => { setDeleteError(null); setDeleteOpen(true) }} className="inline-flex h-9 items-center gap-2 rounded-card border border-red-200 bg-surface px-3 text-xs font-semibold text-red-600 hover:bg-red-50"><MorphIcon icon={Trash2} className="h-4 w-4" />{t('Delete Order')}</button>}<IDesignNotifications /></div>
    </header>
    {error && <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

    <section className={`grid grid-cols-2 gap-px overflow-hidden rounded-card border border-border bg-border max-sm:[&>*:last-child:nth-child(odd)]:col-span-2 ${data.permissions.showSales ? 'xl:grid-cols-5' : 'xl:grid-cols-4'}`}>
      <Summary label={t('Doctor')} value={data.case.doctorName || t('Unassigned')} />
      <Summary label={t('Clinic')} value={data.case.clinicName || t('Unassigned')} />
      {data.permissions.showSales && <Summary label={t('Sales')} value={data.case.salesName || t('Unassigned')} />}
      <Summary label={t('Est. wear schedule')} value={positioner ? positionerWearText(courseWear(data.course), data.defaultWear, localDateValue(new Date()), t).progress : data.course ? t('Stage {currentStep} of {totalSteps}', { currentStep: data.course.currentStep, totalSteps: data.course.totalSteps }) : t('Not scheduled')} />
      <StatusSummary value={data.case.latestProgress} onReview={reviewTreatmentPlan} />
    </section>

    {data.permissions.canResubmitCase && <div role="status" className="rounded-card border border-yellow-200 bg-yellow-50 px-4 py-3 text-sm text-yellow-900"><p className="font-semibold">{t('More information is needed for this case')}</p><p className="mt-1">{t('Update the records in Case Information, then click Resubmit to send the case back to BrightArk.')}</p></div>}

    <DetailTabs activeTab={activeTab} onChange={setActiveTab} />

    <div id="treatment-progress-panel" role="tabpanel" aria-labelledby="treatment-progress-tab" hidden={activeTab !== 'treatment-progress'}>
      {activeTab === 'treatment-progress' && <div className="space-y-6">
        <div className="grid items-start gap-5 xl:grid-cols-2">
          <div id="treatment-plan-section" className={`scroll-mt-6 rounded-card ${highlightPlan ? 'plan-attention-flash' : ''}`}><TreatmentPlanPanel data={data} caseId={caseId} reload={load} /></div>
          <WearSchedulePanel positioner={positioner} defaultWear={data.defaultWear} course={data.course} importedTotalSteps={Number(data.importedOrder?.totalSteps) || undefined} canManage={data.permissions.canManageSchedule} caseId={caseId} reload={load} />
        </div>
        <ActivityPanel activities={data.activities} />
      </div>
      }
    </div>

    <div id="case-information-panel" role="tabpanel" aria-labelledby="case-information-tab" hidden={activeTab !== 'case-information'}>
      {activeTab === 'case-information' && (data.permissions.canEditCaseInformation
        ? <IDesignCaseInformationEditor canResubmit={data.permissions.canResubmitCase} caseId={caseId} value={data.case} onSaved={load} downloadUrl={data.permissions.canDownloadCaseFiles ? `/api/idesign/cases/${caseId}/files/download` : undefined} hideHeader />
        : <IDesignCaseInformationViewer caseId={caseId} value={data.case} downloadUrl={data.permissions.canDownloadCaseFiles ? `/api/idesign/cases/${caseId}/files/download` : undefined} hideHeader />)}
    </div>

    {deleteOpen && <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deleting) setDeleteOpen(false) }}><div role="dialog" aria-modal="true" aria-labelledby="delete-order-title" className="w-full max-w-md rounded-card border border-border bg-surface p-5"><div className="flex items-start justify-between gap-4"><div><h2 id="delete-order-title" className="text-base font-semibold text-text">{t('Delete this order?')}</h2><p className="mt-2 text-sm leading-6 text-text-muted">{t('This permanently deletes')}{' '}<span className="font-medium text-text">{data.case.patientName}</span>{' '}{t('({orderNo}) and all related treatment plans, schedule records and activity. This action cannot be undone.', { orderNo: data.case.orderNo })}</p></div><button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="grid h-8 w-8 shrink-0 place-items-center rounded-card text-text-muted hover:bg-bg hover:text-text disabled:opacity-40" aria-label={t('Close delete confirmation')}><MorphIcon icon={X} className="h-4 w-4" /></button></div>{deleteError && <p role="alert" className="mt-3 rounded-card bg-red-50 px-3 py-2 text-sm text-red-700">{deleteError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={deleting} onClick={() => setDeleteOpen(false)} className="h-9 rounded-card border border-border px-4 text-sm font-semibold text-text hover:bg-bg disabled:opacity-40">{t('Cancel')}</button><button type="button" disabled={deleting} onClick={() => void deleteCase()} className="inline-flex h-9 items-center gap-2 rounded-card bg-red-600 px-4 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"><MorphIcon icon={Trash2} className="h-4 w-4" />{deleting ? t('Deleting...') : t('Delete Order')}</button></div></div></div>}
  </div>
}

function DetailTabs({ activeTab, onChange }: { activeTab: DetailTab; onChange: (tab: DetailTab) => void }) {
  const t = useT()
  const tabs: Array<{ id: DetailTab; label: string }> = [
    { id: 'treatment-progress', label: 'Treatment & Progress' },
    { id: 'case-information', label: 'Case Information' },
  ]

  return <div role="tablist" aria-label={t('Patient case details')} className="grid overflow-hidden rounded-card border border-primary bg-surface sm:inline-grid sm:grid-cols-2">
    {tabs.map((tab) => {
      const active = activeTab === tab.id
      return <button key={tab.id} id={`${tab.id}-tab`} type="button" role="tab" aria-selected={active} aria-controls={`${tab.id}-panel`} tabIndex={active ? 0 : -1} onClick={() => onChange(tab.id)} className={`min-h-11 px-5 py-2.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 ${active ? 'bg-primary text-white' : 'bg-surface text-primary hover:bg-orange-50'}`}>{t(tab.label)}</button>
    })}
  </div>
}

function TreatmentPlanPanel({ data, caseId, reload }: { data: DetailPayload; caseId: number; reload: () => Promise<void> }) {
  const t = useT()
  const [editableUrl, setEditableUrl] = useState(data.case.currentEditableUrl ?? '')
  const [summary, setSummary] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const latest = data.plans[0]

  const publish = async () => {
    setBusy(true); setError(null)
    const response = await fetch(`/api/idesign/cases/${caseId}/plans`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ editableUrl, summary }) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error ?? t('Unable to publish plan')))
    else { setSummary(''); await reload() }
    setBusy(false)
  }
  const updateEditable = async () => {
    setBusy(true); setError(null)
    const response = await fetch(`/api/idesign/cases/${caseId}/plans`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'update_editable', editableUrl }) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error ?? t('Unable to update review')))
    else await reload()
    setBusy(false)
  }
  const approve = async (plan: PlanRow) => {
    setBusy(true); setError(null)
    const approvalError = await approveIDesignPlan(caseId, plan.id)
    if (approvalError) setError(approvalError)
    else await reload()
    setBusy(false)
  }

  return <section className="overflow-hidden rounded-card border border-border bg-surface">
    <TreatmentPlanHeader plans={data.plans} latestProgress={data.case.latestProgress} />
    <div className="space-y-4 p-4">
      <TreatmentPlanList caseId={caseId} plans={data.plans} latestProgress={data.case.latestProgress} currentEditableUrl={data.case.currentEditableUrl} canApprovePlans={data.permissions.canApprovePlans} canViewEditablePlan={data.permissions.canViewEditablePlan} busy={busy} onApprove={(plan) => void approve(plan)}>
      {data.permissions.canManagePlans && <details className="rounded-card border border-border"><summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-text">{t('Publish a new plan version')}</summary><div className="space-y-3 border-t border-border p-4"><Field label={t('Editable link')}><input type="url" value={editableUrl} onChange={(event) => setEditableUrl(event.target.value)} placeholder="https://..." className={inputClass} /></Field><label><span className="mb-1 block text-xs font-medium text-text-muted">{t('Version summary')}</span><input value={summary} onChange={(event) => setSummary(event.target.value)} maxLength={500} placeholder={t('Optional internal summary')} className={inputClass} /></label><button type="button" disabled={busy || !editableUrl} onClick={() => void publish()} className="inline-flex h-10 items-center gap-2 rounded-card bg-text px-4 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-40"><MorphIcon icon={Plus} hoverIcon={Save} className="h-4 w-4" />{busy ? t('Publishing...') : t('Publish V{value}', { value: (latest?.versionNumber ?? 0) + 1 })}</button></div></details>}
      {data.permissions.canManagePlans && latest && <details className="rounded-card border border-border"><summary className="cursor-pointer list-none px-4 py-3 text-sm font-semibold text-text">{t('Manage current plan editor link')}</summary><div className="flex flex-col gap-3 border-t border-border p-4 sm:flex-row sm:items-end"><Field label={t('Editable link')}><input type="url" value={editableUrl} onChange={(event) => setEditableUrl(event.target.value)} placeholder="https://..." className={inputClass} /></Field><button type="button" disabled={busy || !editableUrl} onClick={() => void updateEditable()} className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-card bg-text px-4 text-sm font-semibold text-white hover:bg-neutral-700 disabled:opacity-40"><MorphIcon icon={Save} className="h-4 w-4" />{t('Save Editor Link')}</button></div></details>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </TreatmentPlanList>
    </div>
  </section>
}

/** The dates of a set schedule that a positioner's wear text needs. */
function courseWear(course: CourseRow | null) {
  return course && { ...course, finishDate: course.currentEstimatedFinish }
}

export function WearSchedulePanel({ positioner = false, defaultWear = null, course, importedTotalSteps, canManage, caseId, reload }: { positioner?: boolean; defaultWear?: PositionerDefaultWear | null; course: CourseRow | null; importedTotalSteps?: number; canManage: boolean; caseId: number; reload: () => Promise<void> }) {
  const t = useT()
  const today = localDateValue(new Date())
  const [startDate, setStartDate] = useState(defaultWear?.startDate ?? today)
  const [totalSteps, setTotalSteps] = useState(positioner ? defaultWear?.sets ?? 1 : Math.max(1, importedTotalSteps ?? 10))
  const [durationDays, setDurationDays] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (course) {
      setStartDate(course.startDate)
      setTotalSteps(course.totalSteps)
      setDurationDays(course.defaultDurationDays)
    }
  }, [course])
  // Every positioner set lasts three calendar months; an aligner stage lasts the chosen number of days.
  const durations = positioner ? startDate ? positionerDurations(startDate, totalSteps) : [] : Array.from({ length: totalSteps }, () => durationDays)
  const schedule = { startDate, totalSteps, defaultDurationDays: durations[0] ?? durationDays, durations, timezone: 'Asia/Jakarta' }
  const unit = positioner ? 'Set' : 'Stage'
  const wear = positioner ? positionerWearText(courseWear(course), defaultWear, today, t) : null
  const resize = (count: number) => setTotalSteps(Math.min(100, Math.max(1, count)))
  const request = async (method: 'POST' | 'PATCH', body: Record<string, unknown>) => {
    setBusy(true)
    setError(null)
    const response = await fetch(`/api/idesign/cases/${caseId}/schedule`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
    const payload = await response.json().catch(() => ({}))
    if (!response.ok) setError(t(payload.error ?? t('Unable to update schedule')))
    else await reload()
    setBusy(false)
  }

  return <section className="overflow-hidden rounded-card border border-border bg-surface">
    <div className="border-b border-border px-4 py-4"><div className="flex items-center gap-2"><span className="h-4 w-1 shrink-0 rounded-full bg-primary" aria-hidden /><h2 className="text-sm font-semibold text-text">{t('Patient Wear Schedule')}</h2></div><p className="mt-1 text-xs text-text-muted">{positioner ? t('One set is worn for 3 months from delivery unless a schedule is set.') : t('The current stage is calculated automatically from the wear schedule.')}</p></div>
    <div className="space-y-4 p-4">
      {wear && <div className="space-y-2"><div className="flex flex-wrap items-baseline justify-between gap-2"><p className="text-sm font-medium text-primary">{wear.progress}</p><p className="text-xs text-text-muted">{wear.detail}</p></div><div className="h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-text transition-[width]" style={{ width: `${Math.min(100, wear.percent)}%` }} /></div></div>}
      {!course ? canManage ? <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label={t('First wear date')}><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClass} /></Field>
          <Field label={positioner ? t('Total sets') : t('Total stages')}><input type="number" min={1} max={100} value={totalSteps} onChange={(event) => resize(Number(event.target.value))} className={inputClass} /></Field>
          <Field label={positioner ? t('Duration per set') : t('Duration per stage')}>{positioner ? <p className="flex h-10 items-center text-sm text-text">{t('3 months')}</p> : <div className="grid grid-cols-3 gap-1">{[{ label: '7 days', value: 7 }, { label: '10 days', value: 10 }, { label: '2 weeks', value: 14 }].map((option) => <button key={option.value} type="button" onClick={() => setDurationDays(option.value)} className={`h-10 rounded-card border text-xs font-medium ${durationDays === option.value ? 'border-text bg-text text-white' : 'border-border hover:bg-bg'}`}>{t(option.label)}</button>)}</div>}</Field>
        </div>
        <button type="button" disabled={busy || !startDate} onClick={() => void request('POST', schedule)} className="inline-flex h-10 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:opacity-50"><MorphIcon icon={Play} className="h-4 w-4" />{t('Start Wear Schedule')}</button>
      </div> : positioner ? null : <p className="py-8 text-center text-sm text-text-muted">{t('An authorized user can start the wear schedule.')}</p> : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4"><Summary label={t('Progress')} value={t(positioner ? 'Set {currentStep} of {totalSteps}' : 'Stage {currentStep} of {totalSteps}', { currentStep: course.currentStep, totalSteps: course.totalSteps })} valueClassName="text-primary" /><Summary label={t('Next suggested change')} value={formatDate(course.nextSuggestedChange)} /><Summary label={t('Estimated finish')} value={formatDate(course.currentEstimatedFinish)} /><Summary label={t('Schedule status')} value={t(titleCase(course.status))} /></div>
        {!positioner && <div className="h-2 overflow-hidden rounded-full bg-bg"><div className="h-full rounded-full bg-text transition-[width]" style={{ width: `${Math.min(100, course.currentStep / course.totalSteps * 100)}%` }} /></div>}
        {canManage && <div className="flex flex-wrap items-start gap-2">{course.status === 'paused' ? <button type="button" disabled={busy} onClick={() => void request('PATCH', { action: 'resume', actualDate: today })} className="inline-flex h-9 items-center gap-2 rounded-card border border-border px-3 text-xs font-semibold hover:bg-bg"><MorphIcon icon={Play} className="h-3.5 w-3.5" />{t('Resume')}</button> : course.status !== 'completed' && <button type="button" disabled={busy} onClick={() => void request('PATCH', { action: 'pause' })} className="inline-flex h-9 items-center gap-2 rounded-card border border-border px-3 text-xs font-semibold hover:bg-bg"><MorphIcon icon={CirclePause} className="h-3.5 w-3.5" />{t('Pause')}</button>}
        <details className="min-w-0 flex-1 rounded-card border border-border max-md:open:basis-full"><summary className="cursor-pointer list-none px-3 py-2.5 text-xs font-semibold text-text">{t('Edit wear schedule')}</summary><div className="space-y-3 border-t border-border p-3"><div className="grid gap-3 sm:grid-cols-3"><Field label={t('First wear date')}><input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={inputClass} /></Field><Field label={positioner ? t('Total sets') : t('Total stages')}><input type="number" min={1} max={100} value={totalSteps} onChange={(event) => resize(Number(event.target.value))} className={inputClass} /></Field><Field label={positioner ? t('Duration per set') : t('Duration per stage')}>{positioner ? <p className="flex h-10 items-center text-sm text-text">{t('3 months')}</p> : <div className="grid grid-cols-3 gap-1">{[{ label: '7 days', value: 7 }, { label: '10 days', value: 10 }, { label: '2 weeks', value: 14 }].map((option) => <button key={option.value} type="button" onClick={() => setDurationDays(option.value)} className={`h-10 rounded-card border text-xs font-medium ${durationDays === option.value ? 'border-text bg-text text-white' : 'border-border hover:bg-bg'}`}>{t(option.label)}</button>)}</div>}</Field></div><button type="button" disabled={busy || !startDate} onClick={() => void request('PATCH', { action: 'reset', ...schedule })} className="inline-flex h-9 items-center gap-2 rounded-card bg-text px-3 text-xs font-semibold text-white hover:bg-neutral-700 disabled:opacity-50"><MorphIcon icon={Save} className="h-3.5 w-3.5" />{t('Save Schedule')}</button></div></details></div>}
        <HScroll><table className="w-full text-left md:min-w-[620px]"><thead className="border-b border-border text-xs uppercase text-text-muted"><tr><th className="px-2 py-2 md:px-3">{t(unit)}</th><th className="hidden px-2 py-2 md:px-3 md:table-cell">{t('Duration')}</th><th className="px-2 py-2 md:px-3">{t('Suggested start')}</th><th className="px-2 py-2 md:px-3">{t('Suggested end')}</th><th className="px-2 py-2 md:px-3">{t('Status')}</th></tr></thead><tbody>{course.steps.map((step) => {
          const current = step.status === 'current'
          return <tr key={step.id} className={`border-b last:border-0 ${current ? 'border-neutral-700 bg-text text-white' : 'border-border'}`}><td className="px-2 py-2 text-xs md:text-sm font-medium md:px-3">{step.stepNumber}</td><td className="hidden px-2 py-2 md:px-3 text-xs md:text-sm md:table-cell">{t('{durationDays} days', { durationDays: step.durationDays })}</td><td className={`px-2 py-2 md:px-3 text-xs md:text-sm ${current ? 'text-white' : 'text-text-muted'}`}>{formatDate(step.actualStartDate || step.suggestedStartDate)}</td><td className={`px-2 py-2 md:px-3 text-xs md:text-sm ${current ? 'text-white' : 'text-text-muted'}`}>{formatDate(step.suggestedEndDate)}</td><td className={`px-2 py-2 md:px-3 text-xs font-medium capitalize ${current ? 'text-white' : 'text-text-muted'}`}>{t(step.status)}</td></tr>
        })}</tbody></table></HScroll>
      </>}
      {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
    </div>
  </section>
}

function StatusSelect({ caseId, value, options, reload }: { caseId: number; value: string; options: string[]; reload: () => Promise<void> }) {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const update = async (latestProgress: string) => {
    setBusy(true)
    const response = await fetch(`/api/idesign/cases/${caseId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ latestProgress }) })
    if (response.ok) await reload()
    setBusy(false)
  }
  return <select aria-label={t('Order status')} disabled={busy} value={value} onChange={(event) => void update(event.target.value)} className={`h-8 rounded-full border px-2.5 text-xs font-medium outline-none ${IDESIGN_PROGRESS_STYLES[value] ?? 'border-border bg-bg text-text-muted'}`}>{options.map((option) => <option key={option} value={option}>{t(option)}</option>)}</select>
}

function ActivityPanel({ activities }: { activities: DetailPayload['activities'] }) {
  const t = useT()
  return <section className="border-t border-border pt-5"><div className="px-1"><h2 className="text-sm font-semibold text-text">{t('Activity')}</h2><p className="mt-1 text-xs text-text-muted">{t('Plan, approval and schedule history')}</p></div><ol className="mt-2 max-h-[420px] overflow-y-auto px-1">{activities.length === 0 ? <li className="py-8 text-sm text-text-muted">{t('No activity yet')}</li> : activities.map((activity) => <li key={activity.id} className="relative border-l border-border py-3 pl-4 before:absolute before:-left-1 before:top-5 before:h-2 before:w-2 before:rounded-full before:bg-text"><p className="text-sm text-text">{translateActivity(t, activity.detail)}</p><p className="mt-1 text-[10px] text-text-muted">{formatDate(activity.createdAt)} · {activity.actorName}</p></li>)}</ol></section>
}

function Summary({ label, value, valueClassName = 'text-text' }: { label: string; value: string; valueClassName?: string }) { return <div className="bg-surface px-4 py-3"><p className="text-[10px] font-semibold uppercase text-text-muted">{label}</p><p className={`mt-1 truncate text-sm max-sm:whitespace-normal max-sm:break-words font-medium ${valueClassName}`}>{value}</p></div> }
function StatusSummary({ value, onReview }: { value: string; onReview: () => void }) {
  const t = useT()
  return <div className="bg-surface px-4 py-3"><p className="text-[10px] font-semibold uppercase text-text-muted">{t('Status')}</p><div className="mt-1 flex flex-wrap items-center gap-2"><span className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${IDESIGN_PROGRESS_STYLES[value] ?? 'border-border bg-bg text-text-muted'}`}>{t(value)}</span>{value === 'Awaiting Approval' && <button type="button" onClick={onReview} className={IDESIGN_VIEW_BUTTON_CLASS}>{t('Review & Approval')}</button>}</div></div> }
function Field({ label, children }: { label: string; children: React.ReactNode }) { return <label><span className="mb-1 block text-xs font-medium text-text-muted">{label}</span>{children}</label> }
function titleCase(value: string) { return value.replaceAll('_', ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) }
function formatDate(value: string | null | undefined) { if (!value) return '—'; const date = new Date(value.length === 10 ? `${value}T00:00:00Z` : value); return Number.isNaN(date.getTime()) ? '—' : date.toLocaleDateString('en-AU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }) }
function formatPatientDemographics(gender: string | null | undefined, dateOfBirth: string | null | undefined, t: Translate) { const age = patientAge(dateOfBirth); return [t(gender) || null, age === null ? null : t('{age} yrs', { age })].filter(Boolean).join(' | ') || t('Demographics not specified') }
function patientAge(dateOfBirth: string | null | undefined) { if (!dateOfBirth) return null; const birth = new Date(`${dateOfBirth.slice(0, 10)}T00:00:00Z`); if (Number.isNaN(birth.getTime())) return null; const today = new Date(); let age = today.getUTCFullYear() - birth.getUTCFullYear(); const beforeBirthday = today.getUTCMonth() < birth.getUTCMonth() || (today.getUTCMonth() === birth.getUTCMonth() && today.getUTCDate() < birth.getUTCDate()); if (beforeBirthday) age -= 1; return age >= 0 ? age : null }
function localDateValue(value: Date) { return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}` }
const inputClass = 'h-10 w-full rounded-card border border-border bg-surface px-3 text-sm text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'
