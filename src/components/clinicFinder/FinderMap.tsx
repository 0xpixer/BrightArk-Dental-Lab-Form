'use client'

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'
import type { Map as LeafletMap, Marker } from 'leaflet'

export interface FinderPoint { id: string; lat: number; lng: number; label: string }

function pinHtml(selected: boolean) {
  const size = selected ? 26 : 20
  const color = selected ? '#171717' : '#F47B20'
  return `<span style="display:block;width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.35)"></span>`
}

/** Public clinic map (Leaflet + OpenStreetMap). The list works without it; the map only adds orientation. */
export function FinderMap({ points, selectedId, onSelect, visitor, className = 'h-[420px]' }: {
  points: FinderPoint[]
  selectedId?: string | null
  onSelect?: (id: string) => void
  /** The visitor's position, shown only in their browser and never sent anywhere. */
  visitor?: { lat: number; lng: number } | null
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const leaflet = useRef<typeof import('leaflet') | null>(null)
  const layer = useRef<{ clearLayers: () => void; addLayer: (value: unknown) => void } | null>(null)
  const markers = useRef(new Map<string, Marker>())
  const selectRef = useRef(onSelect)
  const fitted = useRef('')
  selectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    let observer: ResizeObserver | null = null
    // Start Leaflet only once the map is visible: a map created while hidden (mobile list view) keeps a broken view.
    const start = () => {
      if (cancelled || map.current || !container.current?.offsetWidth) return
      void import('leaflet').then((L) => {
        if (cancelled || !container.current || map.current) return
        leaflet.current = L
        map.current = L.map(container.current, { scrollWheelZoom: false }).setView([5, 108], 4)
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map.current)
        layer.current = L.layerGroup().addTo(map.current) as unknown as typeof layer.current
        draw()
      })
    }
    if (container.current) {
      observer = new ResizeObserver(() => {
        if (!container.current?.offsetWidth) return
        if (map.current) map.current.invalidateSize()
        else start()
      })
      observer.observe(container.current)
    }
    start()
    return () => {
      cancelled = true
      observer?.disconnect()
      map.current?.remove()
      map.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const draw = () => {
    const L = leaflet.current
    if (!L || !map.current || !layer.current) return
    layer.current.clearLayers()
    markers.current.clear()
    const bounds: [number, number][] = []
    for (const point of points) {
      const selected = point.id === selectedId
      const size = selected ? 26 : 20
      const icon = L.divIcon({ html: pinHtml(selected), className: '', iconSize: [size, size], iconAnchor: [size / 2, size] })
      const marker = L.marker([point.lat, point.lng], { icon, title: point.label, keyboard: true, zIndexOffset: selected ? 1000 : 0 }).bindTooltip(point.label)
      marker.on('click', () => selectRef.current?.(point.id))
      layer.current.addLayer(marker)
      markers.current.set(point.id, marker)
      bounds.push([point.lat, point.lng])
    }
    if (visitor) {
      const dot = L.circleMarker([visitor.lat, visitor.lng], { radius: 7, color: '#fff', weight: 2, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip('You')
      layer.current.addLayer(dot)
    }
    // Refit only when the set of clinics changes, not when one is selected.
    const key = points.map((point) => point.id).join(',') + (visitor ? `@${visitor.lat},${visitor.lng}` : '')
    if (key !== fitted.current) {
      fitted.current = key
      const all = visitor ? [...bounds, [visitor.lat, visitor.lng] as [number, number]] : bounds
      if (all.length === 1) map.current.setView(all[0], 15)
      else if (all.length > 1) map.current.fitBounds(all, { padding: [40, 40], maxZoom: 15 })
    }
    if (selectedId) {
      const marker = markers.current.get(selectedId)
      if (marker && !map.current.getBounds().contains(marker.getLatLng())) map.current.panTo(marker.getLatLng())
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(draw, [points, selectedId, visitor?.lat, visitor?.lng])

  return <div ref={container} className={`z-0 w-full overflow-hidden rounded-card border border-border bg-bg ${className}`} role="region" aria-label="Map of clinics" />
}
