'use client'

import { useState } from 'react'
import { upload } from '@vercel/blob/client'
import { ChevronDown, ChevronRight, CirclePlus, Download, ExternalLink, Link2, FileDown, FileText, Pencil, PencilLine, Plus, Save, Trash2, Upload, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { IDESIGN_APPROVE_BUTTON_CLASS, IDESIGN_VIEW_BUTTON_CLASS } from '@/components/idesign/IDesignTreatmentPlans'
import { parseFinanceAmount } from '@/lib/finance/calc'
import { paymentDueDate, summarizePayments } from '@/lib/finance/payments'
import { dateLocale } from '@/lib/i18n/dates'
import type { Translate } from '@/lib/i18n/translate'
import { useT } from '@/lib/i18n/client'

// Installments of one Finance record (down payment, then balances), shown in a drop-down under its Total Amount.

export interface FinancePayment {
  id: number
  amount: number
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
  note: string | null
  paymentLink: string | null
}

interface PaymentDraft {
  amount: string
  paymentStatus: string
  invoiceNo: string
  invoiceDate: string
  dueDate: string
  paymentDate: string
  invoiceFileUrl: string
  invoiceFileName: string
  note: string
  paymentLink: string
}

const NEW_PAYMENT = 0
const STATUSES = ['Invoice not issue', 'Unpaid', 'Paid'] as const
const STATUS_LABELS: Record<string, string> = { 'Invoice not issue': 'Planned', Unpaid: 'Unpaid', Paid: 'Paid' }
const STATUS_STYLES: Record<string, string> = {
  Paid: 'border-green-200 bg-green-100 text-green-800',
  Unpaid: 'border-amber-200 bg-amber-100 text-amber-800',
  'Invoice not issue': 'border-border bg-bg text-text-muted',
}
const INPUT = 'h-8 w-full min-w-0 rounded-card border border-border bg-surface px-2 text-xs text-text outline-none focus:border-text focus:ring-2 focus:ring-text/10'

export function money(value: number | null, currency: string | null) {
  if (value === null || value === undefined) return '—'
  return `${currency ? `${currency} ` : ''}${new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 }).format(value)}`
}

function day(value: string | null, t: Translate) {
  if (!value) return ''
  return new Date(`${value}T00:00:00Z`).toLocaleDateString(dateLocale(t, 'en-GB'), { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** The line under Total Amount that opens the drop-down: "2 payments · Balance IDR 4,000,000". */
export function PaymentsToggle({ total, currency, payments, open, canManage, onToggle, revealOnHover = false }: { total: number | null; currency: string | null; payments: FinancePayment[]; open: boolean; canManage: boolean; onToggle: () => void; /** In the table, "Split into payments" shows only on the hovered row. */ revealOnHover?: boolean }) {
  const t = useT()
  if (payments.length === 0 && !canManage) return null
  const summary = summarizePayments(total, payments)
  const settled = summary.balance !== null && summary.balance <= 0 && payments.length > 0
  // Each payment's own amount: "IDR 20,000,000", or "IDR 20,000,000 + 60,000,000".
  const amounts = payments.map((payment, index) => index === 0 ? money(payment.amount, currency) : money(payment.amount, null)).join(' + ')
  return (
    <button type="button" onClick={onToggle} aria-expanded={open} className={`${revealOnHover && payments.length === 0 && !open ? 'opacity-0 focus:opacity-100 group-hover:opacity-100' : ''} mt-1 inline-flex max-w-full items-center gap-1 rounded px-1 py-0.5 text-[11px] font-medium text-text-muted hover:bg-bg hover:text-text`}>
      <MorphIcon icon={open ? ChevronDown : ChevronRight} className="h-3 w-3 shrink-0" />
      {payments.length === 0
        ? <span>{t('Split into payments')}</span>
        : <span className="truncate" title={amounts}>{payments.length === 1 ? (t(payments[0].note) || t('1 payment')) : t('{payments} payments', { payments: payments.length })} · <span className="font-semibold text-text">{amounts}</span>{settled && <span className="text-green-700">{' '}{t('· Paid in full')}</span>}</span>}
      {payments.some((payment) => payment.overdue) && <span className="ml-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" title={t('A payment is overdue')} />}
    </button>
  )
}

/** The drop-down itself: each payment with its amount, invoice and dates, then paid / balance against the total. */
export function PaymentsPanel({ financeId, total, currency, payments, canManage, unlockToken, onChanged }: {
  financeId: number
  total: number | null
  currency: string | null
  payments: FinancePayment[]
  canManage: boolean
  unlockToken: string | null
  onChanged: () => Promise<void> | void
}) {
  const t = useT()
  const [editingId, setEditingId] = useState<number | null>(null)
  const [draft, setDraft] = useState<PaymentDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')
  const summary = summarizePayments(total, payments)
  const remaining = summary.balance !== null ? Math.max(0, summary.balance - summary.invoicedUnpaid) : null

  function startAdd() {
    setError('')
    setEditingId(NEW_PAYMENT)
    // A first payment is the down payment; later ones default to what is left.
    setDraft({ amount: remaining && payments.length > 0 ? String(remaining) : '', paymentStatus: 'Unpaid', invoiceNo: '', invoiceDate: new Date().toISOString().slice(0, 10), dueDate: '', paymentDate: '', invoiceFileUrl: '', invoiceFileName: '', note: payments.length === 0 ? 'Down payment' : '', paymentLink: '' })
  }

  function startEdit(payment: FinancePayment) {
    setError('')
    setEditingId(payment.id)
    setDraft({ amount: String(payment.amount), paymentStatus: payment.paymentStatus, invoiceNo: payment.invoiceNo ?? '', invoiceDate: payment.invoiceDate ?? '', dueDate: payment.dueDate ?? '', paymentDate: payment.paymentDate ?? '', invoiceFileUrl: payment.invoiceFileUrl ?? '', invoiceFileName: payment.invoiceFileName ?? '', note: payment.note ?? '', paymentLink: payment.paymentLink ?? '' })
  }

  function cancel() {
    setEditingId(null)
    setDraft(null)
    setError('')
  }

  async function request(url: string, method: string, body?: unknown) {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
      const payload = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(payload.error ?? t('Could not save the payment'))
      cancel()
      await onChanged()
    } catch (requestError) {
      setError(t(requestError instanceof Error ? requestError.message : t('Could not save the payment')))
    } finally {
      setBusy(false)
    }
  }

  function save() {
    if (!draft || editingId === null) return
    const body = { ...draft, paymentDate: draft.paymentStatus === 'Paid' ? draft.paymentDate : '' }
    void request(editingId === NEW_PAYMENT ? `/api/finance/${financeId}/payments` : `/api/finance/${financeId}/payments/${editingId}`, editingId === NEW_PAYMENT ? 'POST' : 'PATCH', body)
  }

  function remove(payment: FinancePayment) {
    if (!window.confirm(t('Delete the {money} payment? This can\'t be undone.', { money: money(payment.amount, currency) }))) return
    void request(`/api/finance/${financeId}/payments/${payment.id}`, 'DELETE')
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

  const invoiceHref = (payment: FinancePayment) => `/api/finance/${financeId}/payments/${payment.id}/invoice${unlockToken ? `?unlock=${encodeURIComponent(unlockToken)}` : ''}`

  return (
    <div className="rounded-card border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-text-muted">{t('Payments')}</p>
        <dl className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
          <div className="flex gap-1"><dt className="text-text-muted">{t('Total')}</dt><dd className="font-semibold tabular-nums text-text">{money(total, currency)}</dd></div>
          <div className="flex gap-1"><dt className="text-text-muted">{t('Paid')}</dt><dd className="font-semibold tabular-nums text-green-700">{money(summary.paid, currency)}</dd></div>
          <div className="flex gap-1"><dt className="text-text-muted">{t('Balance')}</dt><dd className={`font-semibold tabular-nums ${summary.balance !== null && summary.balance > 0 ? 'text-primary' : 'text-text'}`}>{money(summary.balance, currency)}</dd></div>
        </dl>
      </div>

      {payments.length === 0 && editingId === null && (<p className="px-3 py-4 text-xs text-text-muted">{canManage ? t('No payments yet. Add the down payment, then each later payment with its own invoice. The record’s status then follows its payments.') : t('No payments recorded.')}</p>)}

      {(payments.length > 0 || editingId !== null) && (<ol className="divide-y divide-border">
          {payments.map((payment, index) => editingId === payment.id && draft
            ? <li key={payment.id}><PaymentForm draft={draft} setDraft={setDraft} currency={currency} busy={busy} uploading={uploading} onUpload={uploadInvoice} onSave={save} onCancel={cancel} /></li>
            : (
              <li key={payment.id} className="grid gap-2 px-3 py-2.5 text-xs sm:grid-cols-[28px_minmax(110px,1fr)_minmax(90px,auto)_minmax(150px,1.4fr)_minmax(120px,1fr)_auto] sm:items-center">
                <span className="hidden font-semibold tabular-nums text-text-muted sm:block">#{index + 1}</span>
                <div className="min-w-0">
                  <p className="font-semibold tabular-nums text-text">{money(payment.amount, currency)}</p>
                  {payment.note && <p className="truncate text-text-muted" title={payment.note}>{payment.note}</p>}
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 font-medium ${STATUS_STYLES[payment.paymentStatus] ?? STATUS_STYLES['Invoice not issue']}`}>{t(STATUS_LABELS[payment.paymentStatus] ?? payment.paymentStatus)}</span>
                  {payment.overdue && <span className="inline-flex whitespace-nowrap rounded-full border border-red-200 bg-red-100 px-2 py-0.5 font-semibold text-red-700">{t('Overdue')}</span>}
                </div>
                <div className="min-w-0 text-text-muted">
                  {payment.invoiceNo || payment.invoiceDate ? <p className="truncate">{t('Invoice {value}', { value: [payment.invoiceNo, day(payment.invoiceDate, t)].filter(Boolean).join(' · ') })}</p> : <p>{t('No invoice yet')}</p>}
                  {payment.hasInvoice && <a href={invoiceHref(payment)} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 font-medium text-text underline-offset-4 hover:underline" title={payment.invoiceFileName ?? t('Download invoice')}><MorphIcon icon={Download} hoverIcon={FileDown} className="h-3 w-3" />{t('Invoice')}</a>}
                </div>
                <div className="min-w-0">
                <p className="text-text-muted">{payment.paymentStatus === 'Paid' ? <>{t('Paid')}{' '}<span className="text-text">{day(payment.paymentDate, t)}</span></> : payment.effectiveDueDate ? <>{t('Due')}{' '}<span className={payment.overdue ? 'font-semibold text-red-700' : 'text-text'}>{day(payment.effectiveDueDate, t)}</span></> : '—'}</p>
                {payment.paymentLink && payment.paymentStatus !== 'Paid' && <a href={payment.paymentLink} target="_blank" rel="noreferrer noopener" className="mt-0.5 inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline"><MorphIcon icon={Link2} hoverIcon={ExternalLink} className="h-3 w-3" />{t('Pay now')}</a>}
                </div>
                {canManage
                  ? <div className="flex items-center justify-end gap-1">
                      <button type="button" onClick={() => startEdit(payment)} disabled={editingId !== null || busy} className="grid h-7 w-7 place-items-center rounded text-text-muted hover:bg-bg hover:text-text disabled:opacity-35" title={t('Edit payment')}><MorphIcon icon={Pencil} hoverIcon={PencilLine} className="h-3.5 w-3.5" /><span className="sr-only">{t('Edit payment')}</span></button>
                      <button type="button" onClick={() => remove(payment)} disabled={editingId !== null || busy} className="grid h-7 w-7 place-items-center rounded text-text-muted hover:bg-red-50 hover:text-red-600 disabled:opacity-35" title={t('Delete payment')}><MorphIcon icon={Trash2} className="h-3.5 w-3.5" /><span className="sr-only">{t('Delete payment')}</span></button>
                    </div>
                  : <span />}
              </li>
            ))}
          {editingId === NEW_PAYMENT && draft && <li><PaymentForm draft={draft} setDraft={setDraft} currency={currency} busy={busy} uploading={uploading} onUpload={uploadInvoice} onSave={save} onCancel={cancel} isNew /></li>}
        </ol>)}

      {error && <p role="alert" className="border-t border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}
      {canManage && editingId === null && (<div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-3 py-2">
          <p className="text-[11px] text-text-muted">{remaining && remaining > 0 && payments.length > 0 ? t('{money} not invoiced yet', { money: money(remaining, currency) }) : ''}</p>
          <button type="button" onClick={startAdd} disabled={busy} className={`${IDESIGN_VIEW_BUTTON_CLASS} gap-1`}><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-3 w-3" />{payments.length === 0 ? t('Add down payment') : t('Add payment')}</button>
        </div>)}
    </div>
  )
}

function PaymentForm({ draft, setDraft, currency, busy, uploading, onUpload, onSave, onCancel, isNew = false }: {
  draft: PaymentDraft
  setDraft: (updater: (current: PaymentDraft | null) => PaymentDraft | null) => void
  currency: string | null
  busy: boolean
  uploading: boolean
  onUpload: (file: File) => void
  onSave: () => void
  onCancel: () => void
  isNew?: boolean
}) {
  const t = useT()
  const set = (field: keyof PaymentDraft) => (event: { target: { value: string } }) => {
    const value = event.target.value
    setDraft((current) => current && { ...current, [field]: value })
  }
  const paid = draft.paymentStatus === 'Paid'
  const autoDue = draft.invoiceDate ? paymentDueDate({ dueDate: null, invoiceDate: draft.invoiceDate }) : null
  const valid = (parseFinanceAmount(draft.amount) ?? 0) > 0 && (!paid || Boolean(draft.paymentDate))
  return (
    <div className="grid gap-2 bg-orange-50/40 px-3 py-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Amount{value}', { value: currency ? ` (${currency})` : '' })}</span><input aria-label={t('Payment amount')} inputMode="decimal" value={draft.amount} onChange={set('amount')} className={`${INPUT} text-right`} placeholder="0" autoFocus /></label>
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Status')}</span><select aria-label={t('Payment status')} value={draft.paymentStatus} onChange={set('paymentStatus')} className={INPUT}>{STATUSES.map((status) => <option key={status} value={status}>{t(STATUS_LABELS[status])}</option>)}</select></label>
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Invoice No.')}</span><input aria-label={t('Invoice number')} value={draft.invoiceNo} onChange={set('invoiceNo')} className={INPUT} placeholder={t('Invoice No.')} /></label>
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Invoice date')}</span><input type="date" aria-label={t('Invoice date')} value={draft.invoiceDate} onChange={set('invoiceDate')} className={INPUT} /></label>
      {paid
        ? <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Paid on')}</span><input type="date" aria-label={t('Paid on')} value={draft.paymentDate} onChange={set('paymentDate')} className={`${INPUT} ${draft.paymentDate ? '' : 'border-primary'}`} /></label>
        : <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Due date')}</span><input type="date" aria-label={t('Due date')} value={draft.dueDate} onChange={set('dueDate')} className={INPUT} /><span className="mt-0.5 block text-[10px] text-text-muted">{draft.dueDate ? t('Custom due date') : autoDue ? t('Blank = {day}', { day: day(autoDue, t) }) : t('Blank = 5th of next month')}</span></label>}
      <div className="min-w-0">
        <span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Invoice file')}</span>
        {draft.invoiceFileUrl
          ? <div className="flex h-8 items-center gap-1"><a href={draft.invoiceFileUrl} target="_blank" rel="noreferrer" className="flex min-w-0 items-center gap-1 text-text underline-offset-4 hover:underline"><MorphIcon icon={FileText} className="h-3 w-3 shrink-0" /><span className="truncate">{draft.invoiceFileName || t('Invoice')}</span></a><button type="button" onClick={() => setDraft((current) => current && { ...current, invoiceFileUrl: '', invoiceFileName: '' })} className="grid h-6 w-6 shrink-0 place-items-center rounded text-text-muted hover:bg-bg hover:text-red-600" title={t('Remove invoice file')}><MorphIcon icon={Trash2} className="h-3 w-3" /><span className="sr-only">{t('Remove invoice file')}</span></button></div>
          : <label className={`${IDESIGN_VIEW_BUTTON_CLASS} cursor-pointer ${uploading ? 'opacity-50' : ''}`}><MorphIcon icon={Upload} className="h-3 w-3" />{uploading ? t('Uploading...') : t('Upload invoice')}<input type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="sr-only" disabled={uploading} onChange={(event) => { const file = event.target.files?.[0]; if (file) onUpload(file); event.target.value = '' }} /></label>}
      </div>
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Payment link')}</span><input aria-label={t('Payment link')} type="url" value={draft.paymentLink} onChange={set('paymentLink')} className={INPUT} placeholder="https://" /></label>
      <label className="min-w-0"><span className="mb-0.5 block text-[10px] font-medium uppercase text-text-muted">{t('Note')}</span><input aria-label={t('Note')} value={draft.note} onChange={set('note')} className={INPUT} placeholder={t('e.g. Down payment, 2nd payment')} /></label>
      <div className="flex items-end justify-end gap-1.5 sm:col-span-2 lg:col-span-4">
        <button type="button" onClick={onCancel} disabled={busy} className="inline-flex h-8 items-center gap-1 rounded-card px-2 text-[11px] font-semibold text-text-muted hover:bg-bg hover:text-text"><MorphIcon icon={X} className="h-3 w-3" />{t('Cancel')}</button>
        <button type="button" onClick={onSave} disabled={busy || uploading || !valid} className={`${IDESIGN_APPROVE_BUTTON_CLASS} gap-1.5`}><MorphIcon icon={Save} className="h-3 w-3" />{busy ? t('Saving...') : isNew ? t('Add') : t('Save')}</button>
      </div>
    </div>
  )
}
