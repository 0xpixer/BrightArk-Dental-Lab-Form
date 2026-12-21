'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { upload } from '@vercel/blob/client'
import { Check, CirclePlus, CircleX, CloudUpload, ExternalLink, File, FileCheck, Link2, Plus, RefreshCcw, RotateCcw, UploadCloud, X } from 'lucide'
import { MorphIcon } from '@/components/ui/MorphIcon'
import type { FieldError, UseFormRegister, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import { type FileSlotId, type OrderFormValues } from '@/types/orderForm'
import { SectionCard } from './ui/SectionCard'
import { inputClassName } from './ui/FormField'
import type { SlotFile } from './fileUpload/UploadSlotCard'
import { CASE_FILE_ACCEPT, CASE_FILE_FORMAT_DESCRIPTION, isSupportedCaseFile } from './fileUpload/fileTypes'
import type { Dispatch, SetStateAction } from 'react'
import { useT } from '@/lib/i18n/client'

export type FilesState = Partial<Record<FileSlotId, SlotFile>>

interface FileUploadSectionProps {
  orderNo: string
  files: FilesState
  reservedSlotIds?: string[]
  onFilesChange: Dispatch<SetStateAction<FilesState>>
  register: UseFormRegister<OrderFormValues>
  watch: UseFormWatch<OrderFormValues>
  setValue: UseFormSetValue<OrderFormValues>
  error?: FieldError['message']
  onTitleClick?: () => void
  onRequireSignIn?: () => void
  canUpload?: boolean
}

export function FileUploadSection({ orderNo, files, reservedSlotIds = [], onFilesChange, register, watch, setValue, error, onTitleClick, onRequireSignIn, canUpload = true }: FileUploadSectionProps) {
  const t = useT()
  const [activeTab, setActiveTab] = useState<'files' | 'links'>('files')
  const [isDragging, setIsDragging] = useState(false)
  const [bulkUploadError, setBulkUploadError] = useState<string | null>(null)
  const bulkInputRef = useRef<HTMLInputElement>(null)
  const pendingFiles = useRef<File[]>([])
  const cloudLinks = watch('cloudDriveLinks') ?? ['']

  const uploadFile = useCallback(async (slotId: FileSlotId, file: File) => {
    const existing = files[slotId]
    if (existing?.previewUrl) URL.revokeObjectURL(existing.previewUrl)

    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined
    const safeName = file.name.replace(/[^a-zA-Z0-9.\-_]/g, '_')
    const pathname = `orders/${orderNo}/${slotId}/${safeName}`

    onFilesChange((previous) => ({ ...previous, [slotId]: { file, previewUrl, progress: 0, status: 'uploading' } }))

    try {
      const blob = await upload(pathname, file, {
        access: 'public',
        handleUploadUrl: '/api/upload',
        onUploadProgress: ({ percentage }) => onFilesChange((previous) => {
          const current = previous[slotId]
          return current ? { ...previous, [slotId]: { ...current, progress: percentage } } : previous
        }),
      })

      onFilesChange((previous) => {
        const current = previous[slotId]
        return current ? { ...previous, [slotId]: { ...current, progress: 100, blobUrl: blob.url, status: 'success', error: undefined } } : previous
      })
    } catch (uploadError) {
      console.error('Upload error for slot', slotId, uploadError)
      onFilesChange((previous) => {
        const current = previous[slotId]
        return current ? { ...previous, [slotId]: { ...current, progress: 0, status: 'error', error: uploadError instanceof Error ? uploadError.message : 'Upload failed' } } : previous
      })
    }
  }, [files, onFilesChange, orderNo])

  const removeFile = useCallback((slotId: FileSlotId) => {
    const existing = files[slotId]
    if (existing?.previewUrl) URL.revokeObjectURL(existing.previewUrl)
    const next = { ...files }
    delete next[slotId]
    onFilesChange(next)
  }, [files, onFilesChange])

  useEffect(() => () => {
    Object.values(files).forEach((file) => {
      if (file?.previewUrl) URL.revokeObjectURL(file.previewUrl)
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const updateCloudLink = (index: number, value: string) => {
    const next = [...cloudLinks]
    next[index] = value
    setValue('cloudDriveLinks', next, { shouldDirty: true, shouldValidate: true })
  }

  const addBulkFiles = (selectedFiles: File[]) => {
    if (!canUpload) {
      pendingFiles.current = [...pendingFiles.current, ...selectedFiles]
      onRequireSignIn?.()
      return
    }
    const supportedFiles = selectedFiles.filter(isSupportedCaseFile)
    const rejectedCount = selectedFiles.length - supportedFiles.length
    setBulkUploadError(rejectedCount > 0
      ? t('{rejectedCount} unsupported file{plural} skipped. Upload an image, PDF, dental scan, or compressed package.', { rejectedCount, plural: rejectedCount === 1 ? '' : 's' })
      : null)

    const occupiedSlots = new Set([...reservedSlotIds, ...Object.keys(files)])
    let nextIndex = 1
    supportedFiles.forEach((file) => {
      while (occupiedSlots.has(`bulk-file-${nextIndex}`)) nextIndex += 1
      const slotId = `bulk-file-${nextIndex}` as FileSlotId
      occupiedSlots.add(slotId)
      nextIndex += 1
      uploadFile(slotId, file)
    })
  }

  useEffect(() => {
    if (!canUpload || !pendingFiles.current.length) return
    const queued = pendingFiles.current
    pendingFiles.current = []
    addBulkFiles(queued)
  // Upload the queued drop only when sign-in completes.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canUpload])

  const uploadedFiles = Object.entries(files)
    .filter(([, slotFile]) => Boolean(slotFile)) as Array<[FileSlotId, SlotFile]>
  const completedFiles = uploadedFiles.filter(([, slotFile]) => slotFile.status === 'success').length

  return (
    <SectionCard title={t('Upload Files')} id="file-upload" onTitleClick={onTitleClick}>
      <div className="space-y-5">
        <div className="grid grid-cols-2 border-b border-border" role="tablist" aria-label={t('File upload options')}>
          {[
            { id: 'files', label: 'Files', icon: File, hoverIcon: FileCheck },
            { id: 'links', label: 'Cloud Links', icon: Link2, hoverIcon: ExternalLink },
          ].map((tab) => {
            const selected = activeTab === tab.id
            return <button key={tab.id} type="button" role="tab" aria-selected={selected} onClick={() => setActiveTab(tab.id as typeof activeTab)} className={`flex items-center justify-center gap-1.5 border-b-2 px-2 py-2.5 text-xs font-semibold ${selected ? 'border-text text-text' : 'border-transparent text-text-muted hover:text-text'}`}><MorphIcon icon={tab.icon} hoverIcon={tab.hoverIcon} className="h-3.5 w-3.5" />{t(tab.label)}</button>
          })}
        </div>

        {activeTab === 'files' && <div className="space-y-4">
          <input
            ref={bulkInputRef}
            type="file"
            multiple
            accept={CASE_FILE_ACCEPT}
            className="sr-only"
            onChange={(event) => {
              addBulkFiles(Array.from(event.target.files ?? []))
              event.target.value = ''
            }}
          />
          <div
            role="button"
            tabIndex={0}
            onClick={() => canUpload ? bulkInputRef.current?.click() : onRequireSignIn?.()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                if (canUpload) bulkInputRef.current?.click()
                else onRequireSignIn?.()
              }
            }}
            onDragEnter={(event) => { event.preventDefault(); setIsDragging(true) }}
            onDragOver={(event) => { event.preventDefault(); setIsDragging(true) }}
            onDragLeave={(event) => {
              event.preventDefault()
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsDragging(false)
            }}
            onDrop={(event) => {
              event.preventDefault()
              setIsDragging(false)
              addBulkFiles(Array.from(event.dataTransfer.files))
            }}
            aria-label={t('Upload case files')}
            className={`flex min-h-44 cursor-pointer flex-col items-center justify-center rounded-card border-2 border-dashed px-5 py-8 text-center transition-colors focus:outline-none focus:ring-2 focus:ring-text/10 ${isDragging ? 'border-text bg-neutral-100' : 'border-border bg-bg hover:border-neutral-400 hover:bg-neutral-50'}`}
          >
            <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-neutral-200 text-text"><MorphIcon icon={UploadCloud} hoverIcon={CloudUpload} className="h-6 w-6" /></span>
            <p className="text-sm font-semibold text-text">{t('Drop all case files here')}</p>
            <p className="mt-1 text-xs text-text-muted">{t('or click to select multiple files at once')}</p>
            <p className="mt-3 max-w-lg text-[11px] text-text-muted">{t(CASE_FILE_FORMAT_DESCRIPTION)}</p>
          </div>

          {bulkUploadError && <p role="alert" className="text-xs text-red-600">{bulkUploadError}</p>}

          {uploadedFiles.length > 0 && <div className="overflow-hidden rounded-card border border-border">
            <div className="flex items-center justify-between border-b border-border bg-bg px-3 py-2">
              <p className="text-xs font-semibold text-secondary">{t('{uploadedFiles} file{plural}', { uploadedFiles: uploadedFiles.length, plural: uploadedFiles.length === 1 ? '' : 's' })}</p>
              <p className="text-[11px] text-text-muted">{t('{completedFiles} uploaded', { completedFiles })}</p>
            </div>
            <div className="divide-y divide-border">
              {uploadedFiles.map(([slotId, slotFile]) => {
                const isUploading = slotFile.status === 'uploading'
                const isSuccess = slotFile.status === 'success'
                return <div key={slotId} className="flex min-w-0 items-center gap-3 px-3 py-2.5">
                  {slotFile.previewUrl ? <img src={slotFile.previewUrl} alt="" className="h-10 w-10 shrink-0 rounded object-cover" /> : <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-bg text-text-muted"><MorphIcon icon={File} className="h-4 w-4" /></span>}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2"><p className="truncate text-xs font-medium text-text">{slotFile.file.name}</p>{isSuccess && <MorphIcon icon={Check} className="h-3.5 w-3.5 shrink-0 text-green-600" label={t('Uploaded')} />}</div>
                    {isUploading && <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-border"><div className="h-full bg-primary transition-all" style={{ width: `${slotFile.progress}%` }} /></div>}
                    {slotFile.status === 'error' && <p className="mt-1 truncate text-[10px] text-red-600">{t(slotFile.error) ?? t('Upload failed')}</p>}
                  </div>
                  {slotFile.status === 'error' && <button type="button" onClick={() => uploadFile(slotId, slotFile.file)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-card text-text hover:bg-bg" title={t('Retry upload')}><MorphIcon icon={RotateCcw} hoverIcon={RefreshCcw} className="h-3.5 w-3.5" /><span className="sr-only">{t('Retry {name}', { name: slotFile.file.name })}</span></button>}
                  {!isUploading && <button type="button" onClick={() => removeFile(slotId)} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-card text-text-muted hover:bg-red-50 hover:text-red-600" title={t('Remove file')}><MorphIcon icon={X} hoverIcon={CircleX} className="h-3.5 w-3.5" /><span className="sr-only">{t('Remove {name}', { name: slotFile.file.name })}</span></button>}
                </div>
              })}
            </div>
          </div>}
        </div>}

        {activeTab === 'links' && <div className="space-y-3">
          <p className="text-sm text-text-muted">{t('Add shared download links from Google Drive, Dropbox, OneDrive, WeTransfer, or another cloud service.')}</p>
          {cloudLinks.map((link, index) => <div key={index} className="flex gap-2"><input type="url" placeholder="https://..." value={link} {...register(`cloudDriveLinks.${index}`)} onChange={(event) => updateCloudLink(index, event.target.value)} className={inputClassName(Boolean(error))} />{cloudLinks.length > 1 && <button type="button" onClick={() => setValue('cloudDriveLinks', cloudLinks.filter((_, linkIndex) => linkIndex !== index), { shouldDirty: true, shouldValidate: true })} className="flex h-10 w-10 shrink-0 items-center justify-center rounded-card border border-border text-text-muted hover:border-red-300 hover:text-red-600" title={t('Remove link')}><MorphIcon icon={X} hoverIcon={CircleX} className="h-4 w-4" /></button>}</div>)}
          {error && <p role="alert" className="text-xs text-red-600">{t(error)}</p>}
          <button type="button" onClick={() => setValue('cloudDriveLinks', [...cloudLinks, ''], { shouldDirty: true })} className="inline-flex items-center gap-1.5 text-sm font-semibold text-text hover:text-text-muted"><MorphIcon icon={Plus} hoverIcon={CirclePlus} className="h-4 w-4" />{t('Add another link')}</button>
        </div>}
      </div>
    </SectionCard>
  )
}
