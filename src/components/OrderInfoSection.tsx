import { useEffect, useState } from 'react'
import type { Control, FieldErrors, UseFormRegister, UseFormWatch, UseFormSetValue } from 'react-hook-form'
import type { OrderFormValues } from '../types/orderForm'
import { FormField, orderInputClassName } from './ui/FormField'
import { SectionCard } from './ui/SectionCard'
import { useT } from '@/lib/i18n/client'

export interface ClinicOption {
  id: number
  name: string
  address: string
}

export interface DoctorOption {
  id: number
  fullName: string | null
  email: string | null
  clinicName: string | null
  address: string | null
  clinics: ClinicOption[]
}

interface Props {
  register: UseFormRegister<OrderFormValues>
  control: Control<OrderFormValues>
  errors: FieldErrors<OrderFormValues>
  watch: UseFormWatch<OrderFormValues>
  setValue: UseFormSetValue<OrderFormValues>
  onTitleClick?: () => void
  embedded?: boolean
  clinics?: ClinicOption[]
  doctors?: DoctorOption[]
  isAdminSubmitting?: boolean
}

export function OrderInfoSection({ register, errors, watch, setValue, onTitleClick, embedded, clinics = [], doctors = [], isAdminSubmitting = false }: Props) {
  const t = useT()
  const deliveryAddress = watch('address') ?? ''
  const billAddressSameAsDelivery = watch('billAddressSameAsDelivery')
  const [selectedDoctorClinics, setSelectedDoctorClinics] = useState<ClinicOption[]>([])
  const activeClinics = isAdminSubmitting ? selectedDoctorClinics : clinics

  useEffect(() => {
    if (!isAdminSubmitting) setSelectedDoctorClinics([])
  }, [isAdminSubmitting])

  const selectClinic = (clinicName: string) => {
    const selectedClinic = activeClinics.find((clinic) => clinic.name === clinicName)
    if (!selectedClinic) return

    setValue('address', selectedClinic.address, { shouldDirty: true })
    if (billAddressSameAsDelivery) {
      setValue('billAddress', selectedClinic.address, { shouldDirty: true })
    }
  }

  const selectDoctor = (doctorName: string) => {
    if (!isAdminSubmitting) return
    const doctor = doctors.find((option) => (option.fullName ?? option.email) === doctorName)
    if (!doctor) {
      setValue('submittedForDoctorId', '', { shouldDirty: true })
      setSelectedDoctorClinics([])
      return
    }

    const doctorClinics = doctor.clinics.length > 0
      ? doctor.clinics
      : doctor.clinicName && doctor.address
        ? [{ id: doctor.id, name: doctor.clinicName, address: doctor.address }]
        : []
    const primaryClinic = doctorClinics[0]
    setSelectedDoctorClinics(doctorClinics)
    setValue('submittedForDoctorId', String(doctor.id), { shouldDirty: true })
    setValue('dentist', doctor.fullName ?? doctor.email ?? '', { shouldDirty: true })
    setValue('email', doctor.email ?? '', { shouldDirty: true })
    setValue('clinic', primaryClinic?.name ?? doctor.clinicName ?? '', { shouldDirty: true })
    setValue('address', primaryClinic?.address ?? doctor.address ?? '', { shouldDirty: true })
    if (billAddressSameAsDelivery) {
      setValue('billAddress', primaryClinic?.address ?? doctor.address ?? '', { shouldDirty: true })
    }
  }

  return (
    <SectionCard title={t('Order Information')} id="order-info" onTitleClick={onTitleClick} embedded={embedded}>
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <FormField label={t('Dentist')} htmlFor="dentist" error={errors.dentist?.message}>
            <>
              <input id="dentist" list={isAdminSubmitting ? 'doctor-options' : undefined} {...register('dentist', { onChange: (event) => selectDoctor(event.target.value) })} className={orderInputClassName(!!errors.dentist)} />
              {isAdminSubmitting && <datalist id="doctor-options">{doctors.map((doctor) => <option key={doctor.id} value={doctor.fullName ?? doctor.email ?? ''}>{doctor.email ?? ''}</option>)}</datalist>}
            </>
          </FormField>
          <FormField label={t('Clinic')} htmlFor="clinic" error={errors.clinic?.message}>
            {activeClinics.length > 0 ? (<select
                id="clinic"
                {...register('clinic', { onChange: (event) => selectClinic(event.target.value) })}
                className={orderInputClassName(!!errors.clinic)}
              >
                <option value="">{t('Select clinic')}</option>
                {activeClinics.map((clinic) => (
                  <option key={clinic.id} value={clinic.name}>{clinic.name}</option>
                ))}
              </select>) : (<input id="clinic" {...register('clinic')} className={orderInputClassName(!!errors.clinic)} />)}
          </FormField>
          <FormField label={t('Email')} htmlFor="email" error={errors.email?.message}>
            <input type="email" id="email" {...register('email')} className={orderInputClassName(!!errors.email)} />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:items-end">
          <FormField label={t('Delivery address')} htmlFor="address" error={errors.address?.message}>
            <input
              id="address"
              {...register('address', {
                onChange: (event) => {
                  if (billAddressSameAsDelivery) {
                    setValue('billAddress', event.target.value, { shouldDirty: true })
                  }
                },
              })}
              className={orderInputClassName(!!errors.address)}
            />
          </FormField>
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-text lg:mb-2">
            <input
              type="checkbox"
              checked={billAddressSameAsDelivery}
              onChange={(event) => {
                setValue('billAddressSameAsDelivery', event.target.checked, { shouldDirty: true })
                if (event.target.checked) {
                  setValue('billAddress', deliveryAddress, { shouldDirty: true })
                }
              }}
              className="h-4 w-4 accent-secondary"
            />
            {t('Same as delivery address')}
          </label>
          <FormField label={t('Bill address')} htmlFor="billAddress" error={errors.billAddress?.message}>
            <input
              id="billAddress"
              {...register('billAddress')}
              disabled={billAddressSameAsDelivery}
              className={orderInputClassName(!!errors.billAddress)}
            />
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12 lg:items-end">
          <FormField label={t('Patient Name')} htmlFor="patient" error={errors.patient?.message} className="lg:col-span-5">
            <input id="patient" {...register('patient')} className={orderInputClassName(!!errors.patient)} />
          </FormField>
          <FormField label={t('Patient Age')} htmlFor="patientAge" error={errors.patientAge?.message} className="lg:col-span-4">
            <input
              id="patientAge"
              {...register('patientAge')}
              inputMode="numeric"
              placeholder={t('Optional')}
              className={orderInputClassName(!!errors.patientAge)}
            />
          </FormField>
          <fieldset className="lg:col-span-3">
            <legend className="mb-1 text-xs font-medium text-text">{t('Sex')}</legend>
            <div className="flex gap-4">
              {(['male', 'female'] as const).map((s) => (
                <label key={s} className="flex cursor-pointer items-center gap-1.5 text-sm">
                  <input type="radio" value={s} {...register('sex')} className="accent-secondary" />
                  {t(s === 'male' ? 'Male' : 'Female')}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </div>
    </SectionCard>
  )
}
