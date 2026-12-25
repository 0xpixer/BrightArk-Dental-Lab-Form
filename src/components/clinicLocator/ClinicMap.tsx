'use client'

import { useEffect, useRef } from 'react'
import 'leaflet/dist/leaflet.css'
import type { Map as LeafletMap, Marker } from 'leaflet'

export interface MapPoint { id: string; lat: number; lng: number; label: string; tone: 'published' | 'draft' | 'hidden' }

const TONE: Record<MapPoint['tone'], string> = { published: '#16a34a', draft: '#737373', hidden: '#dc2626' }

function pinHtml(color: string) {
  return `<span style="display:block;width:18px;height:18px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.4)"></span>`
}

/**
 * Staff-only map (Leaflet + OpenStreetMap tiles, no API key). With `points` it shows every listing;
 * with `pin` it shows one draggable pin for correcting a clinic's position.
 */
export function ClinicMap({ points, pin, onPinMove, onSelect, className = 'h-[420px]' }: {
  points?: MapPoint[]
  pin?: { lat: number; lng: number } | null
  onPinMove?: (position: { lat: number; lng: number }) => void
  onSelect?: (id: string) => void
  className?: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<LeafletMap | null>(null)
  const marker = useRef<Marker | null>(null)
  const layer = useRef<{ clearLayers: () => void } | null>(null)
  const leaflet = useRef<typeof import('leaflet') | null>(null)
  const moveRef = useRef(onPinMove)
  const selectRef = useRef(onSelect)
  const pinMode = useRef(pin !== undefined)
  moveRef.current = onPinMove
  selectRef.current = onSelect

  useEffect(() => {
    let cancelled = false
    void import('leaflet').then((L) => {
      if (cancelled || !container.current || map.current) return
      leaflet.current = L
      map.current = L.map(container.current, { scrollWheelZoom: false }).setView([5, 108], 4)
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap contributors' }).addTo(map.current)
      layer.current = L.layerGroup().addTo(map.current)
      // With no pin yet, a click places it.
      map.current.on('click', (event) => {
        if (pinMode.current && !marker.current && moveRef.current) moveRef.current({ lat: Number(event.latlng.lat.toFixed(6)), lng: Number(event.latlng.lng.toFixed(6)) })
      })
      draw()
    })
    return () => {
      cancelled = true
      map.current?.remove()
      map.current = null
      marker.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const draw = () => {
    const L = leaflet.current
    if (!L || !map.current) return
    if (points) {
      layer.current?.clearLayers()
      const bounds: [number, number][] = []
      for (const point of points) {
        const icon = L.divIcon({ html: pinHtml(TONE[point.tone]), className: '', iconSize: [18, 18], iconAnchor: [9, 18] })
        const item = L.marker([point.lat, point.lng], { icon, title: point.label, keyboard: true }).bindTooltip(point.label)
        item.on('click', () => selectRef.current?.(point.id))
        ;(layer.current as unknown as { addLayer: (value: unknown) => void }).addLayer(item)
        bounds.push([point.lat, point.lng])
      }
      if (bounds.length === 1) map.current.setView(bounds[0], 14)
      else if (bounds.length > 1) map.current.fitBounds(bounds, { padding: [30, 30], maxZoom: 14 })
    }
    if (pin !== undefined) {
      if (!pin) {
        marker.current?.remove()
        marker.current = null
        return
      }
      if (!marker.current) {
        const icon = L.divIcon({ html: pinHtml('#F47B20'), className: '', iconSize: [18, 18], iconAnchor: [9, 18] })
        marker.current = L.marker([pin.lat, pin.lng], { icon, draggable: Boolean(moveRef.current), title: 'Clinic position', keyboard: true }).addTo(map.current)
        marker.current.on('dragend', () => {
          const { lat, lng } = marker.current!.getLatLng()
          moveRef.current?.({ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) })
        })
        map.current.setView([pin.lat, pin.lng], 16)
      } else {
        const current = marker.current.getLatLng()
        if (current.lat !== pin.lat || current.lng !== pin.lng) {
          marker.current.setLatLng([pin.lat, pin.lng])
          map.current.setView([pin.lat, pin.lng], Math.max(map.current.getZoom(), 15))
        }
      }
    }
  }

  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(draw, [points, pin?.lat, pin?.lng])

  return <div ref={container} className={`z-0 w-full overflow-hidden rounded-card border border-border bg-bg ${className}`} role="application" aria-label={pin !== undefined ? 'Clinic position map. Drag the pin to correct it.' : 'Map of clinic listings'} />
}
