'use client'

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

type Bar = { left: number; width: number; scrollWidth: number }

/**
 * Horizontal scroller for wide tables. Its own scrollbar sits at the bottom of the table, which is
 * off-screen on long lists, so while the table overflows and its bottom edge is below the viewport
 * a mirrored scrollbar is pinned to the bottom of the screen and kept in sync with it.
 */
export default function HScroll({ className = '', children }: { className?: string; children: ReactNode }) {
  const scrollerRef = useRef<HTMLDivElement>(null)
  const barRef = useRef<HTMLDivElement>(null)
  const [bar, setBar] = useState<Bar | null>(null)

  const update = useCallback(() => {
    const el = scrollerRef.current
    if (!el || el.scrollWidth <= el.clientWidth + 1) return setBar(null)
    const rect = el.getBoundingClientRect()
    const viewportHeight = window.innerHeight
    // Show only while the table is on screen but its native scrollbar is not.
    if (rect.top >= viewportHeight - 40 || rect.bottom <= viewportHeight) return setBar(null)
    setBar((prev) => (prev && prev.left === rect.left && prev.width === rect.width && prev.scrollWidth === el.scrollWidth ? prev : { left: rect.left, width: rect.width, scrollWidth: el.scrollWidth }))
  }, [])

  useEffect(() => {
    const el = scrollerRef.current
    if (!el) return
    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    if (el.firstElementChild) observer.observe(el.firstElementChild)
    // Content above the table (filters, data loading in) moves it without resizing it.
    observer.observe(document.body)
    // Capture phase catches scrolling of the layout's <main>, not just the window.
    window.addEventListener('scroll', update, true)
    window.addEventListener('resize', update)
    return () => {
      observer.disconnect()
      window.removeEventListener('scroll', update, true)
      window.removeEventListener('resize', update)
    }
  }, [update])

  useEffect(() => {
    if (bar && barRef.current && scrollerRef.current) barRef.current.scrollLeft = scrollerRef.current.scrollLeft
  }, [bar])

  const mirror = (from: HTMLDivElement | null, to: HTMLDivElement | null) => {
    // The echo scroll event finds both already equal, so no loop.
    if (from && to && Math.abs(to.scrollLeft - from.scrollLeft) >= 1) to.scrollLeft = from.scrollLeft
  }

  return (
    <>
      <div ref={scrollerRef} onScroll={() => mirror(scrollerRef.current, barRef.current)} className={`table-scroll overflow-x-auto ${className}`}>
        {children}
      </div>
      {bar && typeof document !== 'undefined' && createPortal(
        <div
          ref={barRef}
          aria-hidden
          onScroll={() => mirror(barRef.current, scrollerRef.current)}
          className="table-scroll fixed bottom-0 z-30 overflow-x-auto overflow-y-hidden border-t border-border bg-surface/95 backdrop-blur"
          style={{ left: bar.left, width: bar.width }}
        >
          <div style={{ width: bar.scrollWidth, height: 1 }} />
        </div>,
        document.body,
      )}
    </>
  )
}
