'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'

export interface RowDrop { id: number; anchorId: number; place: 'before' | 'after' }

function scrollParent(element: HTMLElement | null): HTMLElement | null {
  for (let node = element?.parentElement ?? null; node; node = node.parentElement) {
    if (/(auto|scroll)/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) return node
  }
  return document.scrollingElement as HTMLElement | null
}

/**
 * Drag-to-sort by a handle, with pointer events so it works with a mouse and on touch screens.
 * Rows inside `container` carry data-crm-row="<id>". Arrow keys on the handle move the row by one.
 */
export function useRowDrag(container: RefObject<HTMLElement>, onDrop: (drop: RowDrop) => void, onStart: () => void) {
  const [dragging, setDragging] = useState<number | null>(null)
  const [target, setTarget] = useState<{ anchorId: number; place: 'before' | 'after' } | null>(null)
  const stop = useRef<(() => void) | null>(null)
  useEffect(() => () => stop.current?.(), [])

  const rows = () => [...(container.current?.querySelectorAll<HTMLElement>('[data-crm-row]') ?? [])]

  function start(event: React.PointerEvent<HTMLElement>, id: number) {
    if (event.button !== 0 || stop.current) return
    event.preventDefault()
    const pointerId = event.pointerId
    const scroller = scrollParent(container.current)
    let pointerY = event.clientY
    let moved = false
    let current: { anchorId: number; place: 'before' | 'after' } | null = null
    let frame = 0

    const locate = () => {
      let next: typeof current = null
      for (const row of rows()) {
        const rect = row.getBoundingClientRect()
        const rowId = Number(row.dataset.crmRow)
        if (pointerY < rect.top + rect.height / 2) { next = next ?? { anchorId: rowId, place: 'before' }; break }
        next = { anchorId: rowId, place: 'after' }
      }
      current = next && next.anchorId !== id ? next : null
      setTarget((previous) => previous?.anchorId === current?.anchorId && previous?.place === current?.place ? previous : current)
    }
    const tick = () => {
      // Scroll the page when the pointer is near its top or bottom edge.
      const bounds = scroller && scroller !== document.scrollingElement ? scroller.getBoundingClientRect() : { top: 0, bottom: window.innerHeight }
      const speed = pointerY < bounds.top + 60 ? -10 : pointerY > bounds.bottom - 60 ? 10 : 0
      if (speed && moved) { scroller?.scrollBy(0, speed); locate() }
      frame = requestAnimationFrame(tick)
    }
    const move = (moveEvent: PointerEvent) => {
      if (moveEvent.pointerId !== pointerId) return
      pointerY = moveEvent.clientY
      if (!moved) {
        if (Math.abs(pointerY - event.clientY) < 4) return
        moved = true
        setDragging(id)
        onStart()
      }
      locate()
    }
    const finish = (commit: boolean) => {
      stop.current?.()
      if (commit && moved && current) onDrop({ id, ...current })
    }
    const up = (upEvent: PointerEvent) => { if (upEvent.pointerId === pointerId) finish(true) }
    const cancel = (cancelEvent: PointerEvent) => { if (cancelEvent.pointerId === pointerId) finish(false) }
    const key = (keyEvent: KeyboardEvent) => { if (keyEvent.key === 'Escape') finish(false) }

    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', cancel)
    window.addEventListener('keydown', key)
    frame = requestAnimationFrame(tick)
    stop.current = () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', cancel)
      window.removeEventListener('keydown', key)
      stop.current = null
      setDragging(null)
      setTarget(null)
    }
  }

  function keyMove(event: React.KeyboardEvent<HTMLElement>, id: number) {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return
    event.preventDefault()
    const ids = rows().map((row) => Number(row.dataset.crmRow))
    const up = event.key === 'ArrowUp'
    const anchorId = ids[ids.indexOf(id) + (up ? -1 : 1)]
    if (anchorId !== undefined) onDrop({ id, anchorId, place: up ? 'before' : 'after' })
  }

  return { dragging, target, start, keyMove }
}
