'use client'

import { useState } from 'react'
import { CircleCheck } from 'lucide'
import { Icon } from './Icon'
import { Turnstile } from '@/components/auth/Turnstile'
import { CONSENT_TEXT, treatmentLabel } from '@/lib/clinicLocator/finder'
import { CLINIC_TREATMENTS } from '@/lib/clinicLocator/locator'

const input = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-sm text-text outline-none transition-colors duration-brand focus:border-neutral-900'
const CONTACTS = [{ value: 'whatsapp', label: 'WhatsApp' }, { value: 'phone', label: 'Phone call' }, { value: 'email', label: 'Email' }] as const

/**
 * Patient enquiry for one clinic, or for BrightArk when no clinic is near (`clinicId` null).
 * Sent to our own endpoint with a honeypot and a Turnstile check; the portal emails the clinic and the owner.
 */
export function EnquiryForm({ clinicId, clinicName, treatments, searchArea, endpoint = '/api/find-a-clinic/enquiry', humanCheck = true }: {
  clinicId: string | null
  clinicName?: string
  treatments?: string[]
  searchArea?: string | null
  endpoint?: string
  humanCheck?: boolean
}) {
  const [values, setValues] = useState({ name: '', phone: '', email: '', preferredContact: 'whatsapp', treatment: '', message: '', website: '' })
  const [consent, setConsent] = useState(false)
  const [token, setToken] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [formError, setFormError] = useState('')
  const options = treatments?.length ? treatments : [...CLINIC_TREATMENTS]
  const set = (key: keyof typeof values) => (event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setValues((current) => ({ ...current, [key]: event.target.value }))

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setFormError('')
    const local: Record<string, string> = {}
    if (!values.name.trim()) local.name = 'Please enter your name'
    if (values.preferredContact === 'email' ? !values.email.trim() : !values.phone.trim()) local[values.preferredContact === 'email' ? 'email' : 'phone'] = 'Needed for the contact method you chose'
    if (!consent) local.consent = 'Please agree so we can pass your enquiry on'
    if (humanCheck && !token) local.turnstileToken = 'Please complete the security check'
    setErrors(local)
    if (Object.keys(local).length) return
    setStatus('sending')
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clinicId, name: values.name, phone: values.phone || null, email: values.email || null,
          preferredContact: values.preferredContact, treatment: values.treatment || null, message: values.message || null,
          consent: true, consentText: CONSENT_TEXT, pageUrl: window.location.href.split('?')[0], searchArea: searchArea ?? null,
          locale: navigator.language || 'en', website: values.website, turnstileToken: token,
        }),
      })
      const result = await response.json().catch(() => ({}))
      if (response.status === 201) {
        setStatus('sent')
        return
      }
      setErrors(result.fields ?? {})
      setFormError(response.status === 429 ? 'You have sent several enquiries already. Please try again later or call the clinic.' : result.error && !result.fields ? result.error : 'Please check the highlighted fields.')
    } catch {
      setFormError('Your enquiry could not be sent. Please check your connection and try again.')
    }
    setStatus('idle')
  }

  if (status === 'sent') {
    return (
      <div className="rounded-card border border-green-200 bg-green-50 p-5" role="status">
        <p className="flex items-center gap-2 font-semibold text-green-800"><Icon node={CircleCheck} className="h-5 w-5" />Thank you, your enquiry was sent</p>
        <p className="mt-1 text-sm text-green-800">{clinicName ? `${clinicName} or the BrightArk team` : 'The BrightArk team'} will contact you by {values.preferredContact === 'whatsapp' ? 'WhatsApp' : values.preferredContact}, usually within two working days.</p>
      </div>
    )
  }

  const error = (key: string) => errors[key] ? <p className="mt-1 text-xs text-red-600">{errors[key]}</p> : null
  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium text-text">Name
          <input className={`${input} mt-1`} value={values.name} onChange={set('name')} autoComplete="name" maxLength={120} />{error('name')}
        </label>
        <label className="block text-sm font-medium text-text">Treatment you are interested in
          <select className={`${input} mt-1`} value={values.treatment} onChange={set('treatment')}>
            <option value="">Not sure yet</option>
            {options.map((code) => <option key={code} value={code}>{treatmentLabel(code)}</option>)}
          </select>
        </label>
        <label className="block text-sm font-medium text-text">Phone or WhatsApp, with country code
          <input className={`${input} mt-1`} value={values.phone} onChange={set('phone')} autoComplete="tel" inputMode="tel" placeholder="+65 9123 4567" maxLength={40} />{error('phone')}
        </label>
        <label className="block text-sm font-medium text-text">Email
          <input className={`${input} mt-1`} value={values.email} onChange={set('email')} autoComplete="email" inputMode="email" maxLength={200} />{error('email')}
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-medium text-text">How should we contact you?</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {CONTACTS.map((item) => (
            <label key={item.value} className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-sm transition-colors duration-brand ${values.preferredContact === item.value ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-border bg-surface text-text hover:border-neutral-400'}`}>
              <input type="radio" name="preferredContact" value={item.value} checked={values.preferredContact === item.value} onChange={set('preferredContact')} className="sr-only" />{item.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm font-medium text-text">Message (optional)
        <textarea className={`${input} mt-1 h-24 py-2`} value={values.message} onChange={set('message')} maxLength={2000} placeholder="For example: a good time to call, or what you would like to improve" />
      </label>
      {/* Hidden from people; bots fill it in. */}
      <div className="absolute -left-[9999px] h-px w-px overflow-hidden" aria-hidden>
        <label>Website<input tabIndex={-1} autoComplete="off" value={values.website} onChange={set('website')} /></label>
      </div>
      <label className="flex items-start gap-2 text-sm text-text-muted">
        <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#F47B20]" checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>{CONSENT_TEXT}</span>
      </label>
      {error('consent')}
      {humanCheck && <div><Turnstile onToken={setToken} action="clinic-enquiry" />{error('turnstileToken')}</div>}
      {formError && <p role="alert" className="text-sm text-red-600">{formError}</p>}
      <button type="submit" disabled={status === 'sending'} className="inline-flex h-11 items-center rounded-full bg-primary px-6 text-sm font-semibold text-white transition-colors duration-brand hover:bg-orange-600 disabled:opacity-60">
        {status === 'sending' ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  )
}
