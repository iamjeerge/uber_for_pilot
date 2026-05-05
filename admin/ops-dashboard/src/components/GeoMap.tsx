import { useEffect, useRef } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import type { PilotLocation, Mission } from '@/types'

// Fix default marker icons
delete (L.Icon.Default.prototype as unknown as Record<string, unknown>)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

interface Props {
  center?: [number, number]
  zoom?: number
  pilots?: PilotLocation[]
  missions?: Mission[]
  onMapClick?: (lat: number, lng: number) => void
  selectedPin?: [number, number]
  className?: string
}

export function GeoMap({
  center = [37.7749, -122.4194],
  zoom = 10,
  pilots = [],
  missions = [],
  onMapClick,
  selectedPin,
  className = 'h-80',
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const selectedMarkerRef = useRef<L.Marker | null>(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current).setView(center, zoom)
    mapRef.current = map

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(map)

    if (onMapClick) {
      map.on('click', (e: L.LeafletMouseEvent) => {
        onMapClick(e.latlng.lat, e.latlng.lng)
      })
    }

    return () => {
      map.remove()
      mapRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Pilot location dots
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const markers: L.CircleMarker[] = []
    for (const p of pilots) {
      const m = L.circleMarker([p.latitude, p.longitude], {
        radius: 8,
        fillColor: p.is_available ? '#22c55e' : '#94a3b8',
        color: '#fff',
        weight: 2,
        opacity: 1,
        fillOpacity: 0.9,
      })
        .addTo(map)
        .bindTooltip(`${p.pilot_name} — ${p.is_available ? 'Available' : 'Busy'}`)
      markers.push(m)
    }
    return () => { markers.forEach((m) => m.remove()) }
  }, [pilots])

  // Mission pins
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const markers: L.Marker[] = []
    for (const mission of missions) {
      const m = L.marker([mission.latitude, mission.longitude])
        .addTo(map)
        .bindPopup(`<strong>${mission.title}</strong><br/>Status: ${mission.status}`)
      markers.push(m)
    }
    return () => { markers.forEach((m) => m.remove()) }
  }, [missions])

  // Selected pin (mission planning)
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (selectedMarkerRef.current) {
      selectedMarkerRef.current.remove()
      selectedMarkerRef.current = null
    }
    if (selectedPin) {
      selectedMarkerRef.current = L.marker(selectedPin).addTo(map)
      map.setView(selectedPin, Math.max(map.getZoom(), 13))
    }
  }, [selectedPin])

  return <div ref={containerRef} className={`w-full ${className} rounded-lg z-0`} />
}
