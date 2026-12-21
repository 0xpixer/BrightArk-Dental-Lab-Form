'use client'

import { useEffect, useState } from 'react'
import { CirclePlus, CircleX, Plus, Trash2 } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { CityInput, CountrySelect } from '@/components/ui/LocationInputs'
import { useT } from '@/lib/i18n/client'

type Clinic = { id?: number; name: string; address: string }
type Profile = {
  actorName: string
  fullName: string
  clinicName: string
  email: string
  phone: string | null
  address: string | null
  country: string | null
  city: string | null
  clinics: Clinic[]
}

const PROFILE_LABELS = {
  fullName: 'Actor Name',
  email: 'Email',
  phone: 'Phone',
} as const

export function DoctorProfileForm() {
  const t = useT()
  const [profile, setProfile] = useState<Profile | null>(null)
  const [editable, setEditable] = useState(false)
  const [clinicEditable, setClinicEditable] = useState(false)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/portal/profile')
      .then(async (response) => ({ response, data: await response.json() }))
      .then(({ response, data }) => {
        if (response.ok) {
          setProfile(data.profile)
          setEditable(data.editable)
          setClinicEditable(data.clinicEditable)
        } else {
          setMessage(t(data.error))
        }
      })
      .catch(() => setMessage(t('Unable to load profile')))
  }, [])

  if (!profile) return <p className="text-text-muted">{message ?? t('Loading profile...')}</p>

  const change = (key: 'fullName' | 'email' | 'phone' | 'country' | 'city', value: string) => {
    setProfile((current) => current ? { ...current, [key]: value } : current)
  }

  const changeActorName = (value: string) => {
    setProfile((current) => current ? { ...current, actorName: value } : current)
  }

  const updateClinic = (index: number, key: 'name' | 'address', value: string) => {
    setProfile((current) => {
      if (!current) return current
      const clinics = current.clinics.map((clinic, clinicIndex) => clinicIndex === index ? { ...clinic, [key]: value } : clinic)
      return { ...current, clinics }
    })
  }

  const addClinic = () => setProfile((current) => current ? { ...current, clinics: [...current.clinics, { name: '', address: '' }] } : current)
  const removeClinic = (index: number) => setProfile((current) => current ? { ...current, clinics: current.clinics.filter((_, clinicIndex) => clinicIndex !== index) } : current)

  const save = async (event: React.FormEvent) => {
    event.preventDefault()
    const response = await fetch('/api/portal/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(profile),
    })
    const data = await response.json()
    if (response.ok) {
      setProfile(data.profile)
      setMessage(t('Profile saved. New orders will use these clinic details.'))
    } else {
      setMessage(t(data.error ?? t('Unable to save profile')))
    }
  }

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-1 text-xl font-semibold text-text">{t('My Profile')}</h1>
      <p className="mb-6 text-sm text-text-muted">{t('Contact details and saved clinic delivery addresses for new orders.')}</p>
      <form onSubmit={save} className="space-y-6 rounded-card border border-border bg-surface p-5">
        {!editable && (<label className="block max-w-sm text-sm font-medium">
            <span className="mb-1 block">{t('Actor Name')}</span>
            <input
              value={profile.actorName}
              maxLength={100}
              onChange={(event) => changeActorName(event.target.value)}
              className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm"
              required
            />
            <span className="mt-1 block text-xs font-normal text-text-muted">{t('Shown beside status and note history entries.')}</span>
          </label>)}
        <div className="grid gap-4 sm:grid-cols-2">
          {(['fullName', 'email', 'phone'] as const).map((key) => (
            <label key={key} className="block text-sm font-medium">
              <span className="mb-1 block">{t(PROFILE_LABELS[key])}</span>
              <input
                type={key === 'email' ? 'email' : 'text'}
                value={profile[key] ?? ''}
                onChange={(event) => change(key, event.target.value)}
                disabled={!editable}
                maxLength={key === 'fullName' ? 100 : undefined}
                required={editable && (key === 'fullName' || key === 'email')}
                className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm disabled:opacity-60"
              />
            </label>
          ))}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t('Country')}</span>
            <CountrySelect
              value={profile.country ?? ''}
              onChange={(value) => setProfile((current) => current ? { ...current, country: value, city: '' } : current)}
              disabled={!editable}
              className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm disabled:opacity-60"
            />
          </label>
          <label className="block text-sm font-medium">
            <span className="mb-1 block">{t('City')}</span>
            <CityInput
              value={profile.city ?? ''}
              country={profile.country ?? ''}
              onChange={(value) => change('city', value)}
              listId="doctor-profile-city-options"
              disabled={!editable}
              className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm disabled:opacity-60"
            />
          </label>
        </div>

        <div className="border-t border-border pt-5">
          <div className="mb-3 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-secondary">{t('Clinics & Delivery Addresses')}</h2>
              {!editable && <p className="mt-1 text-xs text-text-muted">{t('These clinics are shared with your linked doctor.')}</p>}
            </div>
            {clinicEditable && (<button type="button" onClick={addClinic} title={t('Add clinic')} className="inline-flex h-8 w-8 items-center justify-center rounded-card border border-border text-text hover:border-neutral-400">
                <MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />
              </button>)}
          </div>
          <div className="space-y-4">
            {profile.clinics.map((clinic, index) => (
              <div key={clinic.id ?? `new-${index}`} className="grid gap-3 border-b border-border pb-4 last:border-b-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)_auto] sm:items-end">
                <label className="block text-xs font-medium text-text">
                  <span className="mb-1 block">{t('Clinic')}</span>
                  <input value={clinic.name} onChange={(event) => updateClinic(index, 'name', event.target.value)} disabled={!clinicEditable} className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm disabled:opacity-60" />
                </label>
                <label className="block text-xs font-medium text-text">
                  <span className="mb-1 block">{t('Delivery address')}</span>
                  <input value={clinic.address} onChange={(event) => updateClinic(index, 'address', event.target.value)} disabled={!clinicEditable} className="w-full rounded-card border border-border bg-grey-input px-3 py-2 text-sm disabled:opacity-60" />
                </label>
                {clinicEditable && (<button type="button" onClick={() => removeClinic(index)} disabled={profile.clinics.length === 1} title={t('Remove clinic')} className="inline-flex h-9 w-9 items-center justify-center rounded-card border border-border text-text-muted hover:border-red-400 hover:text-red-600 disabled:cursor-not-allowed disabled:opacity-40">
                    <MorphIcon icon={Trash2} hoverIcon={CircleX} className="h-4 w-4" />
                  </button>)}
              </div>
            ))}
          </div>
        </div>

        {message && <p className="text-sm text-text">{message}</p>}
        {(editable || clinicEditable) && <button type="submit" className="rounded-card bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-[#e06d15]">{t('Save Profile')}</button>}
      </form>
    </div>
  )
}
