'use client'

import { useRef, useState, type DragEvent } from 'react'

/** True when `file` matches an <input accept> string such as ".stl,image/png,image/*". */
export function matchesAccept(file: File, accept?: string) {
  if (!accept) return true
  const name = file.name.toLowerCase()
  const type = (file.type || '').toLowerCase()
  return accept.split(',').map((item) => item.trim().toLowerCase()).filter(Boolean).some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule)
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1))
    // Browsers report many 3D/archive files as application/octet-stream or "";
    // such a generic MIME rule alone should not admit any file by type.
    if (rule === 'application/octet-stream') return false
    return type === rule
  })
}

/**
 * Drag-and-drop for a drop zone. Spread `dropProps` on the zone element; `isDragging`
 * is true while files are dragged over it. Dropped files that do not match `accept`
 * are passed to `onReject` instead of `onFiles`.
 */
export function useFileDrop({ disabled = false, accept, multiple = false, onFiles, onReject }: {
  disabled?: boolean
  accept?: string
  multiple?: boolean
  onFiles: (files: File[]) => void
  onReject?: (files: File[]) => void
}) {
  const [isDragging, setIsDragging] = useState(false)
  // dragenter/dragleave also fire for child elements; count them to know when the pointer really left.
  const depth = useRef(0)
  const hasFiles = (event: DragEvent) => Array.from(event.dataTransfer?.types ?? []).includes('Files')

  const dropProps = disabled ? {} : {
    onDragEnter: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      depth.current += 1
      setIsDragging(true)
    },
    onDragOver: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: (event: DragEvent) => {
      if (!hasFiles(event)) return
      depth.current = Math.max(0, depth.current - 1)
      if (depth.current === 0) setIsDragging(false)
    },
    onDrop: (event: DragEvent) => {
      if (!hasFiles(event)) return
      event.preventDefault()
      event.stopPropagation()
      depth.current = 0
      setIsDragging(false)
      const dropped = Array.from(event.dataTransfer.files)
      const accepted = dropped.filter((file) => matchesAccept(file, accept))
      const rejected = dropped.filter((file) => !matchesAccept(file, accept))
      const files = multiple ? accepted : accepted.slice(0, 1)
      if (files.length) onFiles(files)
      if (rejected.length) onReject?.(rejected)
    },
  }

  return { isDragging: !disabled && isDragging, dropProps }
}
