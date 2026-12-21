'use client'

import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import { upload } from '@vercel/blob/client'
import { CirclePlus, CircleX, Download, File, FileArchive, FileCheck, Plus, RefreshCcw, RotateCcw, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import { UploadSlotCard, type SlotFile } from '@/components/fileUpload/UploadSlotCard'
import type { FileSlotConfig } from '@/components/fileUpload/slotConfig'
import { useFileDrop } from '@/components/fileUpload/useFileDrop'
import { FilePreviewModal, type PreviewFile } from '@/components/orderDetails/FilePreviewModal'
import { getFilePreviewKind } from '@/lib/filePreview'
import { IDESIGN_REQUIRED_FILE_SLOTS, type IDesignFileSlot } from '@/lib/idesign/cases'
import { useT } from '@/lib/i18n/client'

export interface IDesignUploadFile extends SlotFile {
  id: string
  storedSize?: number
  storedType?: string
}

export type IDesignUploadState = Partial<Record<IDesignFileSlot, IDesignUploadFile[]>>

const CBCT_ACCEPT = '.dcm,.zip,.rar,.7z,application/dicom,application/zip,application/octet-stream'

const GROUPS: Array<{ heading: string; note?: string; slots: Array<FileSlotConfig & { id: IDesignFileSlot }> }> = [
  {
    heading: 'Oral scans',
    note: 'STL or PLY files',
    slots: [
      { id: 'upper-model', label: 'Upper Model', accept: '.stl,.ply,model/stl,model/ply,application/ply,application/octet-stream', icon: 'scan', illustrationSrc: '/idesign-upper-model.png', formatBadge: 'STL / PLY' },
      { id: 'lower-model', label: 'Lower Model', accept: '.stl,.ply,model/stl,model/ply,application/ply,application/octet-stream', icon: 'scan', illustrationSrc: '/idesign-lower-model.png', formatBadge: 'STL / PLY' },
      { id: 'occlusion', label: 'Occlusion', accept: '.stl,.ply,model/stl,model/ply,application/ply,application/octet-stream', icon: 'scan', illustrationSrc: '/idesign-occlusion.png', formatBadge: 'STL / PLY' },
    ],
  },
  {
    heading: 'X-ray',
    note: 'Optional',
    slots: [
      { id: 'panoramic-xray', label: 'Panoramic X-ray', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'photo', illustrationSrc: '/idesign-panoramic-xray.png' },
      { id: 'lateral-ceph', label: 'Lateral Ceph', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'photo', illustrationSrc: '/idesign-lateral-ceph.png' },
    ],
  },
  {
    heading: 'Facial photos',
    slots: [
      { id: 'frontal-view', label: 'Frontal View', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'photo', illustrationSrc: '/idesign-frontal-view.png' },
      { id: 'frontal-smile', label: 'Frontal Smile', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'photo', illustrationSrc: '/idesign-frontal-smile.png' },
      { id: 'profile-view', label: 'Profile View', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'photo', illustrationSrc: '/idesign-profile-view.png' },
    ],
  },
  {
    heading: 'Intraoral photos',
    note: 'Optional',
    slots: [
      { id: 'upper-arch', label: 'Upper Arch', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-upper-arch.png' },
      { id: '45-central', label: '45° Central', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-45-central.png' },
      { id: 'right-occlusal', label: 'Right (Occlusal)', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-right-occlusal.png' },
      { id: 'central-occlusal', label: 'Central (Occlusal)', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-central-occlusal.png' },
      { id: 'left-occlusal', label: 'Left (Occlusal)', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-left-occlusal.png' },
      { id: 'lower-arch', label: 'Lower Arch', accept: 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp', icon: 'intraoral', illustrationSrc: '/idesign-lower-arch.png' },
    ],
  },
]

export function IDesignCaseUploads({ uploadId, value, onChange, errors = {}, enforceRequired = true, requiredSlots = IDESIGN_REQUIRED_FILE_SLOTS, readOnly = false, downloadUrl }: { requiredSlots?: readonly IDesignFileSlot[]; uploadId: string; value: IDesignUploadState; onChange: Dispatch<SetStateAction<IDesignUploadState>>; errors?: Partial<Record<string, string>>; enforceRequired?: boolean; readOnly?: boolean; downloadUrl?: string }) {
  const t = useT()
  const [preview, setPreview] = useState<PreviewFile | null>(null)
  const cbctInput = useRef<HTMLInputElement>(null)
  const filesRef = useRef(value)
  filesRef.current = value

  const updateSlot = useCallback((slot: IDesignFileSlot, updater: (files: IDesignUploadFile[]) => IDesignUploadFile[]) => {
    onChange((current) => ({ ...current, [slot]: updater(current[slot] ?? []) }))
  }, [onChange])

  const uploadFile = useCallback(async (slot: IDesignFileSlot, file: File, existingId?: string) => {
    const id = existingId ?? crypto.randomUUID()
    const previousPreview = existingId ? filesRef.current[slot]?.find((item) => item.id === existingId)?.previewUrl : undefined
    if (previousPreview) URL.revokeObjectURL(previousPreview)
    const previewUrl = file.type.startsWith('image/') || /\.(?:stl|ply)$/i.test(file.name) ? URL.createObjectURL(file) : undefined
    const entry: IDesignUploadFile = { id, file, previewUrl, progress: 0, status: 'uploading' }
    updateSlot(slot, (files) => existingId ? files.map((item) => item.id === existingId ? entry : item) : [...files, entry])
    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
    try {
      const blob = await upload(`idesign/${uploadId}/${slot}/${id}-${safeName}`, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        onUploadProgress: ({ percentage }) => updateSlot(slot, (files) => files.map((item) => item.id === id ? { ...item, progress: percentage } : item)),
      })
      updateSlot(slot, (files) => files.map((item) => item.id === id ? { ...item, blobUrl: blob.url, progress: 100, status: 'success', error: undefined } : item))
    } catch (error) {
      updateSlot(slot, (files) => files.map((item) => item.id === id ? { ...item, progress: 0, status: 'error', error: error instanceof Error ? error.message : 'Upload failed' } : item))
    }
  }, [updateSlot, uploadId])

  const remove = (slot: IDesignFileSlot, id: string) => {
    const item = value[slot]?.find((file) => file.id === id)
    if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl)
    updateSlot(slot, (files) => files.filter((file) => file.id !== id))
  }

  useEffect(() => () => {
    Object.values(filesRef.current).flat().forEach((file) => file?.previewUrl && URL.revokeObjectURL(file.previewUrl))
  }, [])

  const openPreview = (item: IDesignUploadFile) => {
    const url = item.previewUrl || item.blobUrl
    if (!url) return
    const kind = getFilePreviewKind(item.blobUrl || item.file.name)
    if (kind) setPreview({ url, filename: item.file.name, kind })
  }

  const [cbctReject, setCbctReject] = useState<string | null>(null)
  const cbctDrop = useFileDrop({
    disabled: readOnly,
    accept: CBCT_ACCEPT,
    multiple: true,
    onFiles: (files) => { setCbctReject(null); files.forEach((file) => uploadFile('cbct', file)) },
    onReject: (files) => setCbctReject(`Not uploaded (unsupported type): ${files.map((file) => file.name).join(', ')}`),
  })

  const hasFiles = Object.values(value).some((items) => (items?.length ?? 0) > 0)

  return <div className="space-y-6">
    {downloadUrl && hasFiles && <div className="flex justify-end"><a href={downloadUrl} className="inline-flex h-9 items-center gap-2 rounded-card border border-border bg-surface px-3 text-xs font-semibold text-text hover:border-neutral-400 hover:bg-bg"><MorphIcon icon={Download} hoverIcon={FileArchive} className="h-4 w-4" />{t('Download All Files')}</a></div>}
    {GROUPS.map((group) => <section key={group.heading}>
      <div className="mb-3 flex items-baseline gap-2"><h3 className="text-sm font-semibold text-text">{t(group.heading)}{enforceRequired && group.slots.some((slot) => requiredSlots.includes(slot.id)) && <span className="text-red-500"> *</span>}</h3>{group.note && !group.slots.some((slot) => requiredSlots.includes(slot.id)) && <span className="text-xs text-text-muted">{t(group.note)}</span>}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {group.slots.map((slot) => {
          const item = value[slot.id]?.[0]
          return <div key={slot.id} className="space-y-1.5">
            <UploadSlotCard slot={{ ...slot, required: enforceRequired && requiredSlots.includes(slot.id) }} slotFile={item} hasError={Boolean(errors[slot.id])} readOnly={readOnly} onSelect={(file) => uploadFile(slot.id, file, item?.id)} onRemove={() => item && remove(slot.id, item.id)} onRetry={() => item && uploadFile(slot.id, item.file, item.id)} onPreview={item?.status === 'success' && getFilePreviewKind(item.blobUrl || item.file.name) ? () => openPreview(item) : undefined} />
            {errors[slot.id] && <p role="alert" className="text-xs text-red-600">{t(errors[slot.id])}</p>}
          </div>
        })}
      </div>
    </section>)}

    <section>
      <div className="mb-3 flex items-baseline gap-2"><h3 className="text-sm font-semibold text-text">{t('CBCT')}</h3><span className="text-xs text-text-muted">{t('Optional, multiple files allowed')}</span></div>
      {!readOnly && <><input ref={cbctInput} type="file" multiple className="sr-only" accept={CBCT_ACCEPT} onChange={(event) => { Array.from(event.target.files ?? []).forEach((file) => uploadFile('cbct', file)); event.target.value = '' }} /><div {...cbctDrop.dropProps} onClick={() => cbctInput.current?.click()} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); cbctInput.current?.click() } }} aria-label={t('Add CBCT files')} className={`flex cursor-pointer flex-col items-center justify-center gap-1 rounded-card border-2 border-dashed px-4 py-5 text-center transition-colors ${cbctDrop.isDragging ? 'border-primary bg-orange-50' : 'border-border bg-bg hover:border-neutral-400'}`}><span className="inline-flex items-center gap-2 text-sm font-medium text-text"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />{cbctDrop.isDragging ? t('Drop to add CBCT files') : t('Add CBCT files')}</span><span className="text-xs text-text-muted">{t('Click or drag files here · DICOM (.dcm) or ZIP / RAR / 7z')}</span></div>{cbctReject && <p role="alert" className="mt-2 text-xs text-red-600">{cbctReject}</p>}</>}
      {(value.cbct?.length ?? 0) > 0 && <div className={`${readOnly ? '' : 'mt-3'} divide-y divide-border overflow-hidden rounded-card border border-border`}>{value.cbct!.map((item) => <div key={item.id} className="flex items-center gap-3 px-3 py-2.5"><MorphIcon icon={File} hoverIcon={FileCheck} className="h-4 w-4 shrink-0 text-text-muted" /><div className="min-w-0 flex-1"><p className="truncate text-xs font-medium text-text">{item.file.name}</p>{item.status === 'uploading' && <div className="mt-1 h-1 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary" style={{ width: `${item.progress}%` }} /></div>}{item.status === 'error' && <p className="mt-1 text-xs text-red-600">{t(item.error)}</p>}</div>{!readOnly && item.status === 'error' && <button type="button" title={t('Retry')} onClick={() => uploadFile('cbct', item.file, item.id)} className="p-2 text-text-muted hover:text-text"><MorphIcon icon={RotateCcw} hoverIcon={RefreshCcw} className="h-4 w-4" /></button>}{!readOnly && <button type="button" title={t('Remove')} onClick={() => remove('cbct', item.id)} className="p-2 text-text-muted hover:text-red-600"><MorphIcon icon={X} hoverIcon={CircleX} className="h-4 w-4" /></button>}</div>)}</div>}
      {errors.cbct && <p role="alert" className="mt-2 text-xs text-red-600">{errors.cbct}</p>}
      {readOnly && (value.cbct?.length ?? 0) === 0 && <p className="text-sm text-text-muted">{t('No CBCT files uploaded.')}</p>}
    </section>
    {preview && <FilePreviewModal file={preview} onClose={() => setPreview(null)} />}
  </div>
}
