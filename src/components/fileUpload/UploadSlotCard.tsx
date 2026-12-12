'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, CircleCheck, Eye, RefreshCcw, RotateCcw, ScanEye, Trash2 } from 'lucide'
import type { FileSlotConfig } from './slotConfig'
import { SlotIcon } from './SlotIcon'
import { useFileDrop } from './useFileDrop'
import { MorphIcon } from '@/components/ui/MorphIcon'

export interface SlotFile {
  file: File
  previewUrl?: string
  progress: number
  blobUrl?: string
  status: 'uploading' | 'success' | 'error'
  error?: string
}

interface UploadSlotCardProps {
  slot: FileSlotConfig
  slotFile?: SlotFile
  hasError?: boolean
  onSelect: (file: File) => void
  onRemove: () => void
  onRetry: () => void
  /** Shown as a Preview action on an uploaded file when given. */
  onPreview?: () => void
  readOnly?: boolean
}

function formatSize(bytes?: number) {
  if (!bytes) return null
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/**
 * One upload slot. Empty: click to pick a file. Uploading: progress bar.
 * Uploaded: green ✓ badge and "Uploaded" line stay visible; Preview / Replace /
 * Remove appear in an overlay on hover or keyboard focus (always shown on touch).
 */
export function UploadSlotCard({
  slot,
  slotFile,
  hasError,
  onSelect,
  onRemove,
  onRetry,
  onPreview,
  readOnly = false,
}: UploadSlotCardProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  const isImage = slotFile?.file.type.startsWith('image/')
  const isUploading = slotFile?.status === 'uploading'
  const isSuccess = slotFile?.status === 'success'
  const isError = slotFile?.status === 'error'
  // An uploaded file is changed only through the overlay actions, so the card
  // itself is not a button then (no accidental re-picks, no nested buttons).
  const cardOpensPicker = !readOnly && !isUploading && !isSuccess

  const openPicker = useCallback(() => {
    if (readOnly || isUploading) return
    inputRef.current?.click()
  }, [readOnly, isUploading])

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      openPicker()
    }
  }

  const [rejectMessage, setRejectMessage] = useState<string | null>(null)
  useEffect(() => {
    if (!rejectMessage) return
    const timer = window.setTimeout(() => setRejectMessage(null), 4000)
    return () => window.clearTimeout(timer)
  }, [rejectMessage])
  // Dropping a file works in every editable state except mid-upload; on an
  // uploaded slot it replaces the file, like the Replace action.
  const { isDragging, dropProps } = useFileDrop({
    disabled: readOnly || isUploading,
    accept: slot.accept,
    onFiles: ([file]) => { setRejectMessage(null); onSelect(file) },
    onReject: ([file]) => setRejectMessage(`${file.name} is not a supported file for ${slot.label}`),
  })

  const extension = slotFile?.file.name.split('.').pop()?.toUpperCase()
  const size = formatSize(slotFile?.file.size)
  const hasActions = isSuccess && (Boolean(onPreview) || !readOnly)

  return (
    <div
      role={cardOpensPicker ? 'button' : undefined}
      tabIndex={cardOpensPicker ? 0 : undefined}
      onClick={cardOpensPicker ? openPicker : undefined}
      onKeyDown={cardOpensPicker ? handleKeyDown : undefined}
      aria-label={cardOpensPicker ? `Upload ${slot.label}${slot.required ? ', required' : ''}` : undefined}
      {...dropProps}
      className={`group relative flex flex-col items-center rounded-card border-2 bg-bg p-3 transition-all duration-brand ease-in-out focus:outline-none focus-visible:ring-2 focus-visible:ring-text/10 ${cardOpensPicker ? 'cursor-pointer hover:border-neutral-400' : ''} ${
        isDragging
          ? 'border-dashed border-primary bg-orange-50'
          : hasError || isError
          ? 'border-dashed border-red-400'
          : isSuccess
            ? 'border-solid border-green-400 bg-green-50/40'
            : slotFile
              ? 'border-dashed border-neutral-400'
              : 'border-dashed border-border'
      }`}
    >
      {slot.formatBadge && !slotFile && (
        <span className="absolute right-2 top-2 rounded bg-border px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
          {slot.formatBadge}
        </span>
      )}

      {isError && (
        <span className="absolute right-2 top-2 z-10 rounded bg-red-500 px-1.5 py-0.5 text-[10px] font-medium text-white">
          Failed
        </span>
      )}

      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        tabIndex={-1}
        accept={slot.accept}
        disabled={readOnly || isUploading}
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) onSelect(file)
          e.target.value = ''
        }}
      />

      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-card bg-orange-50/90 text-xs font-semibold text-primary">
          {slotFile ? `Drop to replace ${slot.label}` : `Drop to upload ${slot.label}`}
        </div>
      )}

      {slotFile ? (
        <div className="w-full">
          <div className="relative overflow-hidden rounded">
            {isImage && slotFile.previewUrl ? (
              <img src={slotFile.previewUrl} alt="" className="mx-auto h-20 w-full object-cover" />
            ) : isSuccess ? (
              <div className="flex h-20 flex-col items-center justify-center gap-1 bg-white text-green-600">
                <MorphIcon icon={CircleCheck} className="h-8 w-8" />
                <span className="text-[10px] font-semibold tracking-wide text-text-muted">{extension}</span>
              </div>
            ) : (
              <div className="flex h-20 items-center justify-center bg-white text-xs text-text-muted">{extension}</div>
            )}

            {isSuccess && (
              <span className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-green-500 text-white shadow-sm" aria-hidden>
                <MorphIcon icon={Check} className="h-3 w-3" />
              </span>
            )}

            {hasActions && (
              <div className="absolute inset-0 flex items-center justify-center gap-1.5 bg-black/55 opacity-0 transition-opacity duration-brand group-hover:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100 pointer-coarse:bg-black/35">
                {onPreview && <OverlayAction label={`Preview ${slot.label}`} onClick={onPreview}><MorphIcon icon={Eye} hoverIcon={ScanEye} className="h-4 w-4" /></OverlayAction>}
                {!readOnly && <OverlayAction label={`Replace ${slot.label}`} onClick={openPicker}><MorphIcon icon={RefreshCcw} className="h-4 w-4" /></OverlayAction>}
                {!readOnly && <OverlayAction label={`Remove ${slot.label}`} onClick={onRemove} danger><MorphIcon icon={Trash2} className="h-4 w-4" /></OverlayAction>}
              </div>
            )}
          </div>

          <p className="mt-2 truncate text-center text-xs font-medium text-text">{slot.label}</p>
          <p className="truncate text-center text-[10px] text-text-muted" title={slotFile.file.name}>{slotFile.file.name}</p>
          {isSuccess && (
            <p className="mt-0.5 flex items-center justify-center gap-1 text-[10px] font-medium text-green-700">
              <MorphIcon icon={Check} className="h-3 w-3" />
              Uploaded{size ? ` · ${size}` : ''}
            </p>
          )}
          {isUploading && (
            <>
              <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-border">
                <div className="h-full bg-primary transition-all duration-brand" style={{ width: `${slotFile.progress}%` }} />
              </div>
              <p className="mt-0.5 text-center text-[10px] text-text-muted">Uploading… {Math.round(slotFile.progress)}%</p>
            </>
          )}
          {!readOnly && isError && (
            <div className="mt-2 flex flex-col items-center gap-1">
              <p className="text-center text-[10px] text-red-600">{slotFile.error ?? 'Upload failed'}</p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onRetry()
                }}
                className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-0.5 text-[10px] font-medium text-red-600 transition-colors hover:bg-red-50"
              >
                <MorphIcon icon={RotateCcw} hoverIcon={RefreshCcw} className="h-3 w-3" />
                Retry
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          {slot.illustrationSrc ? (
            <img src={slot.illustrationSrc} alt="" className="h-24 w-full object-contain" />
          ) : (
            <SlotIcon type={slot.icon} />
          )}
          <p className="mt-2 text-center text-xs font-medium text-text">
            {slot.label}
            {slot.required && <span className="text-red-500"> *</span>}
          </p>
          {!readOnly && <p className="mt-0.5 text-center text-[10px] text-text-muted">Click or drag a file here</p>}
        </>
      )}
      {rejectMessage && <p role="alert" className="mt-1.5 text-center text-[10px] text-red-600">{rejectMessage}</p>}
    </div>
  )
}

function OverlayAction({ label, onClick, danger = false, children }: { label: string; onClick: () => void; danger?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      className={`grid h-8 w-8 place-items-center rounded-full bg-white/95 text-text shadow-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${danger ? 'hover:bg-red-50 hover:text-red-600' : 'hover:bg-white hover:text-primary'}`}
    >
      {children}
    </button>
  )
}
