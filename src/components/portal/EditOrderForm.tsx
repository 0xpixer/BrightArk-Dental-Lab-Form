'use client'

import { useCallback, useEffect, useState } from 'react'
import OrderForm from '@/components/OrderForm'
import { defaultFormValues, type OrderFormValues } from '@/types/orderForm'
import { useT } from '@/lib/i18n/client'

const categoryByLabel: Record<string, OrderFormValues['treatmentCategory']> = { Orthodontics: 'orthodontics', Implant: 'implant', 'Fixed Restoration': 'fixed', 'Lab Services': 'additional', 'Removable Restoration': 'removable' }

export function EditOrderForm({ orderId, embedded = false }: { orderId: string; embedded?: boolean }) {
  const t = useT()
  const [data, setData] = useState<{ values: OrderFormValues; files: Record<string, string> } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(async () => { const response = await fetch(`/api/portal/orders/${orderId}`); const payload = await response.json(); if (!response.ok) { setError(t(payload.error ?? t('Unable to load order'))); return }; const order = payload.order; const deliveryAddress = order.address ?? ''; const billAddress = order.billingAddress ?? deliveryAddress; const cloudDriveLinks = order.cloudDriveLinks ?? (order.cloudDriveLink ? [order.cloudDriveLink] : ['']); setData({ values: { ...defaultFormValues, dentist: order.dentist, clinic: order.clinic, email: order.email, address: deliveryAddress, billAddress, billAddressSameAsDelivery: billAddress === deliveryAddress, patient: order.patientName, patientAge: order.patientAge ?? '', sex: order.sex?.toLowerCase() === 'female' ? 'female' : order.sex?.toLowerCase() === 'male' ? 'male' : '', treatmentCategory: categoryByLabel[order.treatmentType] ?? 'fixed', ...(order.treatmentData ?? {}), ...(order.toothSelection ?? {}), instructions: order.instructions ?? '', cloudDriveLink: order.cloudDriveLink ?? '', cloudDriveLinks }, files: order.fileUrls ?? {} }) }, [orderId])
  useEffect(() => { load() }, [load])
  if (!data) return <p className="p-6 text-text-muted">{error ?? t('Loading order...')}</p>
  return <OrderForm orderId={orderId} initialValues={data.values} initialFileUrls={data.files} embedded={embedded} />
}
