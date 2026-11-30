import 'leaflet/dist/leaflet.css'
import { useEffect } from 'react'
import { CircleMarker, MapContainer, Popup, TileLayer, useMap } from 'react-leaflet'
import { Link } from 'react-router'
import { coursePar } from '../data/courses'
import type { Course } from '../types'

interface Props {
  courses: Course[]
  center: { lat: number; lng: number }
  showUser?: boolean
  selectedId?: string | null
  onSelect?: (id: string) => void
  className?: string
}

function FitBounds({ points }: { points: [number, number][] }) {
  const map = useMap()
  const key = points.map((p) => p.join(',')).join('|')
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 13)
    else if (points.length > 1) map.fitBounds(points, { padding: [36, 36], maxZoom: 13 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, map])
  return null
}

function FlyTo({ target }: { target: [number, number] | null }) {
  const map = useMap()
  useEffect(() => {
    if (target) map.flyTo(target, Math.max(map.getZoom(), 12), { duration: 0.6 })
  }, [target?.[0], target?.[1], map])
  return null
}

export function CourseMap({ courses, center, showUser = true, selectedId, onSelect, className = 'h-[360px]' }: Props) {
  const points: [number, number][] = [
    ...(showUser ? [[center.lat, center.lng] as [number, number]] : []),
    ...courses.map((c) => [c.lat, c.lng] as [number, number]),
  ]
  const selected = courses.find((c) => c.id === selectedId)

  return (
    <div className={`relative isolate overflow-hidden rounded-md border border-line ${className}`}>
      <MapContainer center={[center.lat, center.lng]} zoom={11} scrollWheelZoom={false} className="size-full">
        {/* CARTO's CDN tiles (OpenStreetMap data): smaller and faster than tile.openstreetmap.org,
            which asks apps not to rely on it. Four subdomains load tiles in parallel. */}
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png"
          subdomains="abcd"
          maxZoom={20}
        />
        <FitBounds points={points} />
        <FlyTo target={selected ? [selected.lat, selected.lng] : null} />
        {showUser && (
          <>
            <CircleMarker
              center={[center.lat, center.lng]}
              radius={16}
              pathOptions={{ stroke: false, fillColor: '#2563eb', fillOpacity: 0.15 }}
            />
            <CircleMarker
              center={[center.lat, center.lng]}
              radius={7}
              pathOptions={{ color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }}
            />
          </>
        )}
        {courses.map((c) => {
          const active = c.id === selectedId
          return (
            <CircleMarker
              key={c.id}
              center={[c.lat, c.lng]}
              radius={active ? 11 : 8}
              pathOptions={{ color: '#fff', weight: 3, fillColor: active ? '#c8262c' : '#0f3a2a', fillOpacity: 1 }}
              eventHandlers={{ click: () => onSelect?.(c.id) }}
            >
              <Popup>
                <div className="min-w-44 font-sans">
                  <p className="text-[15px] font-bold text-ink-900">{c.name}</p>
                  <p className="text-[13px] text-ink-500">
                    {c.city}, {c.state} · Par {coursePar(c)}
                  </p>
                  <Link
                    to={`/play/${c.id}`}
                    className="mt-2 font-board inline-flex rounded-md bg-pine-900 px-3.5 py-1.5 text-[14px] font-extrabold tracking-[0.06em] uppercase !text-cream"
                  >
                    Start round
                  </Link>
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>
    </div>
  )
}
