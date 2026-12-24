'use client'

import { composeFullName, DEFAULT_NAME_PREFIX, NAME_PREFIXES } from '@/lib/personName'
import { useEffect, useState } from 'react'
import { Plus, CirclePlus, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { CityInput, CountrySelect } from '@/components/ui/LocationInputs'
import { CRM_STATUS_LABELS, crmNeedsContract } from '@/lib/crm/crm'
import { AvatarPicker } from './DoctorAvatar'
import { ContractControl } from './ContractControl'
import { AccountTypeSelect, BigToggle, SpecialtySelect, EmailHints, useEmailCheck } from './CrmCells'
import {
  CRM_FIELD_INPUT_CLASS,
  type CrmOptions, type CrmViewer,
} from './crmTypes'

const PANEL_CLASS = {
  // Phones: bottom sheet. Desktop: a centred dialog.
  dialog: 'md:inset-auto md:left-1/2 md:top-1/2 md:max-h-[88vh] md:w-[640px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-card',
}

export function Sheet({ title, onClose, children, variant = 'dialog' }: { title: string; onClose: () => void; children: React.ReactNode; variant?: keyof typeof PANEL_CLASS }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && !(event.target as HTMLElement)?.closest('input, select, textarea')) onClose() }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = overflow }
  }, [onClose])
  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close" onClick={onClose} className="absolute inset-0 bg-black/30" />
      <div className={`absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-2xl bg-surface pb-[env(safe-area-inset-bottom)] shadow-xl ${PANEL_CLASS[variant]}`}>
        <div className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-border md:hidden" aria-hidden />
        {children}
      </div>
    </div>
  )
}

interface CreateDraft {
  namePrefix: string; lastName: string; firstName: string; email: string; phone: string; clinicName: string; country: string; city: string
  address: string; specialty: string; status: string; isBig: boolean; notes: string; salesId: string; avatarUrl: string
  accountType: string; contractUrl: string; contractFileName: string
}

export function CrmCreateSheet({ viewer, options, defaultSalesId, onClose, onCreate }: {
  viewer: CrmViewer
  options: CrmOptions
  defaultSalesId: number | null
  onClose: () => void
  onCreate: (values: Record<string, unknown>) => Promise<string | null>
}) {
  const [draft, setDraft] = useState<CreateDraft>({
    namePrefix: DEFAULT_NAME_PREFIX, lastName: '', firstName: '', email: '', phone: '', clinicName: '', country: '', city: '', address: '', specialty: '',
    status: 'lead', isBig: false, notes: '', avatarUrl: '', accountType: '', contractUrl: '', contractFileName: '',
    salesId: String(defaultSalesId ?? (viewer.role === 'superadmin' ? '' : viewer.userId)),
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const salesId = Number(draft.salesId) || null
  const emailCheck = useEmailCheck(draft.email, salesId, null)
  const blocked = Boolean(emailCheck?.inScope.some((match) => match.sameOwner))
  const set = (field: Exclude<keyof CreateDraft, 'isBig'>) => (value: string) => setDraft((current) => ({ ...current, [field]: value }))

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    const { salesId: owner, contractUrl, contractFileName, ...rest } = draft
    // A contract only goes with a tag that needs one (switching to Regular drops a pending upload).
    const contract = crmNeedsContract(draft.accountType) && contractUrl ? { contractUrl, contractFileName } : {}
    const failure = await onCreate({ ...rest, ...contract, ...(viewer.canChooseOwner ? { salesId: Number(owner) || undefined } : {}) })
    setSaving(false)
    if (failure) setError(failure)
  }

  const label = 'mb-1 block text-xs font-medium text-text-muted'
  return (
    <Sheet title="Add doctor" onClose={onClose} variant="dialog">
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-border px-4 py-3">
          <h2 className="text-base font-semibold text-text">Add doctor</h2>
          <button type="button" onClick={onClose} className="grid h-11 w-11 place-items-center rounded-card text-text-muted hover:bg-bg md:h-9 md:w-9" aria-label="Close"><MorphIcon icon={X} className="h-4 w-4" /></button>
        </header>
        <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
          <p className="text-xs text-text-muted">When a doctor registers with this email, the record links to their account automatically — no duplicate is created.</p>
          {viewer.canChooseOwner && <label className="block"><span className={label}>Sales rep *</span>
            <select required value={draft.salesId} onChange={(event) => set('salesId')(event.target.value)} className={CRM_FIELD_INPUT_CLASS}>
              <option value="">Choose a sales rep</option>
              {options.owners.map((owner) => <option key={owner.id} value={owner.id}>{owner.name}</option>)}
            </select></label>}
          <AvatarPicker name={composeFullName(draft) || 'New doctor'} url={draft.avatarUrl || null} onChange={(url) => set('avatarUrl')(url ?? '')} onError={setError} />
          <div className="grid grid-cols-[6rem_1fr] gap-3 sm:grid-cols-[6rem_1fr_1fr]">
            <label className="block"><span className={label}>Title *</span><select value={draft.namePrefix} onChange={(event) => set('namePrefix')(event.target.value)} className={CRM_FIELD_INPUT_CLASS}>{NAME_PREFIXES.map((prefix) => <option key={prefix} value={prefix}>{prefix}</option>)}</select></label>
            <label className="block"><span className={label}>Last name *</span><input required maxLength={100} value={draft.lastName} onChange={(event) => set('lastName')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} placeholder="Tan" /></label>
            <label className="col-span-2 block sm:col-span-1"><span className={label}>First name</span><input maxLength={100} value={draft.firstName} onChange={(event) => set('firstName')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} placeholder="Jane" /></label>
          </div>
          <label className="block"><span className={label}>Email *</span><input required type="email" maxLength={254} value={draft.email} onChange={(event) => set('email')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} placeholder="name@clinic.com" /></label>
          <EmailHints check={emailCheck} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block"><span className={label}>Phone</span><input type="tel" maxLength={60} value={draft.phone} onChange={(event) => set('phone')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} /></label>
            <label className="block"><span className={label}>Clinic</span><input maxLength={200} value={draft.clinicName} onChange={(event) => set('clinicName')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} /></label>
            <label className="block"><span className={label}>Country</span><CountrySelect value={draft.country} onChange={set('country')} className={CRM_FIELD_INPUT_CLASS} /></label>
            <label className="block"><span className={label}>City</span><CityInput value={draft.city} country={draft.country} onChange={set('city')} listId="crm-new-city" className={CRM_FIELD_INPUT_CLASS} /></label>
          </div>
          <label className="block"><span className={label}>Address</span><input maxLength={500} value={draft.address} onChange={(event) => set('address')(event.target.value)} className={CRM_FIELD_INPUT_CLASS} /></label>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="block"><span className={label}>Specialty</span><SpecialtySelect value={draft.specialty} onPick={set('specialty')} className={CRM_FIELD_INPUT_CLASS} /></label>
            <label className="block"><span className={label}>Status</span><select value={draft.status} onChange={(event) => set('status')(event.target.value)} className={CRM_FIELD_INPUT_CLASS}>{Object.entries(CRM_STATUS_LABELS).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>
            <label className="block"><span className={label}>Tag</span><AccountTypeSelect value={draft.accountType} onPick={set('accountType')} className={CRM_FIELD_INPUT_CLASS} /></label>
            <div><span className={label}>Customer</span><BigToggle checked={draft.isBig} onChange={(isBig) => setDraft((current) => ({ ...current, isBig }))} /></div>
          </div>
          <ContractControl
            record={{ id: null, fullName: composeFullName(draft) || 'doctor', accountType: draft.accountType || null, hasContract: false, contractFileName: null, contractUploadedAt: null }}
            variant="block"
            pendingFileName={draft.contractUrl ? draft.contractFileName : null}
            onError={setError}
            onChange={(contract) => setDraft((current) => ({ ...current, contractUrl: contract?.url ?? '', contractFileName: contract?.fileName ?? '' }))}
          />
          <label className="block"><span className={label}>Notes</span><textarea rows={3} maxLength={5000} value={draft.notes} onChange={(event) => set('notes')(event.target.value)} className={`${CRM_FIELD_INPUT_CLASS} h-auto py-2`} /></label>
          {error && <p role="alert" className="rounded-card border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        </div>
        <footer className="flex justify-end gap-2 border-t border-border px-4 py-3">
          <button type="button" onClick={onClose} className="h-11 rounded-card border border-border px-4 text-sm font-medium text-text hover:bg-bg md:h-10">Cancel</button>
          <button type="submit" disabled={saving || blocked || !draft.lastName.trim() || !draft.email.trim() || (viewer.canChooseOwner && !draft.salesId)} className="inline-flex h-11 items-center gap-2 rounded-card bg-primary px-4 text-sm font-semibold text-white hover:bg-orange-600 disabled:cursor-not-allowed disabled:opacity-40 md:h-10"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />{saving ? 'Adding…' : 'Add doctor'}</button>
        </footer>
      </form>
    </Sheet>
  )
}
